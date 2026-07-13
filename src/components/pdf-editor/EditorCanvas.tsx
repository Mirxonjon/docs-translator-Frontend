"use client";

/**
 * Editor canvas — PDF.js renders the current page of the SOURCE PDF as a
 * background raster, and Fabric.js layers the user's edited blocks on top
 * as draggable / resizable / editable text boxes.
 *
 * Coordinate systems:
 *   - PDF points: what the backend uses (bbox_x0..y1 on PdfEditedBlock).
 *   - Canvas pixels: what Fabric.js and PDF.js see, obtained by scaling the
 *     PDF page's default viewport by `scale`. We convert both ways.
 *
 * The parent owns the block list; this canvas is a projection. It emits:
 *   - onBlockChange(id, patch): geometry / text delta
 *   - onBlockDelete(id): user pressed Delete on a selected block
 *   - onSelectionChange(ids): selection changed (0, 1, or many)
 *   - onPageMetrics(metrics): current page dimensions
 *
 * The parent can drive the canvas imperatively (font size, color, align,
 * distribute, add block) via the `handle` ref.
 */
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as fabric from "fabric";

import type { PdfEditedBlock } from "@/lib/types";
import { pdfjs } from "./pdfjsSetup";

// A partial patch we can send back to the server. Every field optional so
// the parent can decide when to flush.
export type BlockPatch = Partial<
  Pick<
    PdfEditedBlock,
    | "bbox_x0"
    | "bbox_y0"
    | "bbox_x1"
    | "bbox_y1"
    | "rotation_deg"
    | "text"
    | "font"
    | "font_size"
    | "color_hex"
    | "flags"
    | "z_order"
  >
>;

export interface PageMetrics {
  widthPt: number;
  heightPt: number;
  widthPx: number;
  heightPx: number;
}

export type AlignMode =
  | "left"
  | "center-h"
  | "right"
  | "top"
  | "center-v"
  | "bottom";

export type DistributeAxis = "horizontal" | "vertical";

/**
 * Handle exposed to the parent so the toolbar / properties panel can
 * command the canvas without going through React re-renders.
 */
export interface EditorCanvasHandle {
  /** Return the DB ids of every currently selected block. */
  getSelectedIds(): string[];
  /** Force-select a specific block id (used when clicking in a list). */
  selectBlock(id: string): void;
  /** Clear selection. */
  clearSelection(): void;
  /** Snap selection to a shared edge / axis (aligns using bboxes). */
  alignSelection(mode: AlignMode): void;
  /** Even-spacing across the selection along the given axis (needs >= 3). */
  distributeSelection(axis: DistributeAxis): void;
}

interface EditorCanvasProps {
  /** Source PDF as a Blob (already fetched with auth on the parent). */
  sourcePdfBlob: Blob | null;
  page: number;
  blocks: PdfEditedBlock[];
  scale?: number;
  onBlockChange?: (blockId: string, patch: BlockPatch) => void;
  onBlockDelete?: (blockId: string) => void;
  onSelectionChange?: (blockIds: string[]) => void;
  onPageMetrics?: (metrics: PageMetrics) => void;
}

// Store enough on each Fabric object to (a) reverse-lookup its DB id and
// (b) recover the current bbox in PDF points from Fabric's transformed state.
interface BlockUserData {
  blockId: string;
  initialFontSize: number;
}

const isTextbox = (obj: fabric.Object): obj is fabric.Textbox =>
  obj.type === "textbox";

export const EditorCanvas = forwardRef<EditorCanvasHandle, EditorCanvasProps>(
  function EditorCanvas(
    {
      sourcePdfBlob,
      page,
      blocks,
      scale = 1.5,
      onBlockChange,
      onBlockDelete,
      onSelectionChange,
      onPageMetrics,
    },
    ref,
  ) {
    const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const fabricElRef = useRef<HTMLCanvasElement | null>(null);
    const fabricRef = useRef<fabric.Canvas | null>(null);
    // fabricReady flips true after `new fabric.Canvas(...)` succeeds. Page
    // render waits for this so we never try to `fc.setDimensions()` on a
    // null fabric instance — which happened on first mount because
    // useLayoutEffect (page render) runs BEFORE useEffect (fabric init),
    // leaving the fabric layer at its 300×150 default until the user
    // navigated to a new page.
    const [fabricReady, setFabricReady] = useState(false);
    // `metrics` in state (not ref) because the outer <div> reads
    // widthPx/heightPx to size itself. If it stays in a ref, the setter
    // doesn't re-render and the div collapses to 0×0 — canvases with
    // `absolute inset-0` then paint into a zero-sized viewport and appear
    // blank until the user navigates a page (which re-renders naturally).
    const [metrics, setMetrics] = useState<PageMetrics | null>(null);
    const metricsRef = useRef<PageMetrics | null>(null);
    metricsRef.current = metrics;
    // pdfDoc in state for the same reason — the page-render effect must
    // re-run once the doc is parsed.
    type PdfDoc = Awaited<ReturnType<typeof pdfjs.getDocument>["promise"]>;
    const [pdfDoc, setPdfDoc] = useState<PdfDoc | null>(null);
    const pdfBlobIdRef = useRef<string | null>(null);

    // Latest callback refs so listeners always see fresh handlers.
    const onChangeRef = useRef(onBlockChange);
    const onDeleteRef = useRef(onBlockDelete);
    const onSelectRef = useRef(onSelectionChange);
    const onMetricsRef = useRef(onPageMetrics);
    useEffect(() => {
      onChangeRef.current = onBlockChange;
      onDeleteRef.current = onBlockDelete;
      onSelectRef.current = onSelectionChange;
      onMetricsRef.current = onPageMetrics;
    });

    // Only re-parse the pdf blob when it actually changes.
    const blobIdentity = useMemo(() => {
      if (!sourcePdfBlob) return null;
      return `${sourcePdfBlob.size}-${sourcePdfBlob.type}`;
    }, [sourcePdfBlob]);

    // -------- 1. Load the PDF document once per blob ------------------- //
    //
    // We also pre-measure page 1's dimensions before flipping pdfDoc so the
    // outer container has a real size from the moment it becomes non-null.
    // Otherwise there's a brief window where pdfDoc is set (canvas mounted)
    // but metrics is still null, so the container has 0×0 CSS size and the
    // canvas raster paints into an invisible box.
    useEffect(() => {
      if (!sourcePdfBlob) return;
      if (pdfBlobIdRef.current === blobIdentity && pdfDoc) return;

      let cancelled = false;
      (async () => {
        try {
          const buf = await sourcePdfBlob.arrayBuffer();
          const task = pdfjs.getDocument({ data: new Uint8Array(buf) });
          const doc = await task.promise;
          if (cancelled) {
            doc.destroy();
            return;
          }

          // Pre-measure page 1 so the container is sized BEFORE the page
          // render effect runs. Assumes all pages have the same dimensions
          // (true for most PDFs; if not, subsequent page renders correct it).
          try {
            const firstPage = await doc.getPage(1);
            if (cancelled) {
              doc.destroy();
              return;
            }
            const scaledVp = firstPage.getViewport({ scale });
            const pointVp = firstPage.getViewport({ scale: 1 });
            const preMetrics: PageMetrics = {
              widthPt: pointVp.width,
              heightPt: pointVp.height,
              widthPx: Math.floor(scaledVp.width),
              heightPx: Math.floor(scaledVp.height),
            };
            setMetrics(preMetrics);
            onMetricsRef.current?.(preMetrics);
          } catch (err) {
            console.error("[EditorCanvas] pre-measure failed", err);
          }

          pdfBlobIdRef.current = blobIdentity;
          setPdfDoc((prev) => {
            if (prev && prev !== doc) prev.destroy();
            return doc;
          });
        } catch (err) {
          console.error("[EditorCanvas] doc load failed", err);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [sourcePdfBlob, blobIdentity, pdfDoc, scale]);

    // -------- 2. Init Fabric canvas once (BEFORE page-render effect) --- //
    // Declared before the page-render effect so React runs it first — this
    // guarantees fabricRef.current is populated (and fabricReady flipped)
    // by the time the page-render effect checks its gate. Previously this
    // was declared AFTER the page render, which meant the first mount
    // rendered the PDF into bg while the fabric layer sat at its 300×150
    // default, hiding the result until the user navigated pages.
    useLayoutEffect(() => {
      if (!fabricElRef.current) return;
      if (fabricRef.current) return;
      const canvas = new fabric.Canvas(fabricElRef.current, {
        preserveObjectStacking: true,
        selection: true,
        backgroundColor: "rgba(0,0,0,0)",
      });
      fabricRef.current = canvas;
      setFabricReady(true);

      const handleModified = (e: { target?: fabric.Object }) => {
        const target = e.target;
        if (!target) return;
        const metrics = metricsRef.current;
        if (!metrics) return;
        // If target is an ActiveSelection (multi-select group), Fabric emits
        // one event with the group as target — but the underlying objects
        // already have their absolute positions written back at that point
        // (Fabric >=6 does this on transformend). Iterate over the group.
        if (target.type === "activeselection") {
          const sel = target as fabric.ActiveSelection;
          const objs = sel.getObjects();
          for (const obj of objs) {
            const data = obj.get("data") as BlockUserData | undefined;
            if (!data) continue;
            const patch = toPdfBboxPatch(obj, metrics);
            onChangeRef.current?.(data.blockId, patch);
          }
          return;
        }
        const data = target.get("data") as BlockUserData | undefined;
        if (!data) return;
        const patch = toPdfBboxPatch(target, metrics);
        onChangeRef.current?.(data.blockId, patch);
      };

      const handleEditingExit = (e: { target?: fabric.Object }) => {
        const target = e.target;
        if (!target || !isTextbox(target)) return;
        const data = target.get("data") as BlockUserData | undefined;
        if (!data) return;
        onChangeRef.current?.(data.blockId, { text: target.text ?? "" });
      };

      const handleSelection = (e: { selected?: fabric.Object[] }) => {
        const ids: string[] = [];
        for (const obj of e.selected ?? []) {
          const data = obj.get("data") as BlockUserData | undefined;
          if (data) ids.push(data.blockId);
        }
        onSelectRef.current?.(ids);
      };

      const handleCleared = () => onSelectRef.current?.([]);

      canvas.on("object:modified", handleModified);
      canvas.on("text:editing:exited", handleEditingExit);
      canvas.on("selection:created", handleSelection);
      canvas.on("selection:updated", handleSelection);
      canvas.on("selection:cleared", handleCleared);

      return () => {
        canvas.off("object:modified", handleModified);
        canvas.off("text:editing:exited", handleEditingExit);
        canvas.off("selection:created", handleSelection);
        canvas.off("selection:updated", handleSelection);
        canvas.off("selection:cleared", handleCleared);
        canvas.dispose();
        fabricRef.current = null;
      };
    }, []);

    // -------- 3. Render current page to bg canvas + measure metrics --- //
    //
    // Declared AFTER the fabric-init layout effect so React runs fabric
    // init first on every commit. By the time this fires with pdfDoc set,
    // fabricRef.current is populated so `fc.setDimensions(...)` succeeds.
    useLayoutEffect(() => {
      const bg = bgCanvasRef.current;
      if (!pdfDoc || !bg || !fabricReady || !fabricRef.current) return;
      let cancelled = false;
      const doc = pdfDoc;
      (async () => {
        try {
          const target = Math.min(Math.max(page, 1), doc.numPages);
          const pdfPage = await doc.getPage(target);
          if (cancelled) return;

          const viewport = pdfPage.getViewport({ scale });
          bg.width = Math.floor(viewport.width);
          bg.height = Math.floor(viewport.height);
          const ctx = bg.getContext("2d");
          if (!ctx) return;
          ctx.clearRect(0, 0, bg.width, bg.height);
          await pdfPage.render({ canvasContext: ctx, viewport }).promise;
          if (cancelled) return;

          const pointViewport = pdfPage.getViewport({ scale: 1 });
          const nextMetrics: PageMetrics = {
            widthPt: pointViewport.width,
            heightPt: pointViewport.height,
            widthPx: bg.width,
            heightPx: bg.height,
          };
          setMetrics(nextMetrics);
          onMetricsRef.current?.(nextMetrics);

          const fc = fabricRef.current;
          if (fc) {
            fc.setDimensions({ width: bg.width, height: bg.height });
            fc.renderAll();
          }
        } catch (err) {
          console.error("[EditorCanvas] page render failed", err);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [pdfDoc, page, scale, fabricReady]);

    // -------- 4. Sync blocks -> Fabric objects on every change --------- //
    //
    // Deps include `metrics` and `fabricReady` because on first mount the
    // blocks arrive from the API BEFORE the PDF blob finishes loading — if
    // this effect only depended on [blocks], it would run once with metrics
    // still null, bail out, and never rerun (blocks don't change again until
    // the user navigates pages), leaving the canvas blank white on first view.
    useEffect(() => {
      const canvas = fabricRef.current;
      if (!canvas || !metrics || !fabricReady) return;

      // Remember which ids are selected so we can restore selection after
      // the wipe-and-rebuild — otherwise every autosave would drop focus.
      const prevSelectedIds = new Set<string>();
      for (const obj of canvas.getActiveObjects()) {
        const data = obj.get("data") as BlockUserData | undefined;
        if (data) prevSelectedIds.add(data.blockId);
      }

      canvas.discardActiveObject();
      canvas.clear();
      canvas.backgroundColor = "rgba(0,0,0,0)";

      const scaleX = metrics.widthPx / metrics.widthPt;
      const scaleY = metrics.heightPx / metrics.heightPt;
      const restore: fabric.Object[] = [];

      for (const b of blocks) {
        if (b.is_deleted) continue;
        const left = b.bbox_x0 * scaleX;
        const top = b.bbox_y0 * scaleY;
        const width = Math.max(4, (b.bbox_x1 - b.bbox_x0) * scaleX);
        const height = Math.max(4, (b.bbox_y1 - b.bbox_y0) * scaleY);

        const tb = new fabric.Textbox(b.text || " ", {
          left,
          top,
          width,
          height,
          fontSize: b.font_size * scaleY,
          fill: b.color_hex,
          fontFamily: guessFontFamily(b.font),
          fontWeight: (b.flags & 16) !== 0 ? "bold" : "normal",
          fontStyle: (b.flags & 2) !== 0 ? "italic" : "normal",
          angle: b.rotation_deg,
          editable: true,
          splitByGrapheme: false,
          // No backgroundColor — the /source endpoint already returns a
          // backdrop with all original text redacted to white, so anything
          // we'd paint under the overlay would just hide legitimate
          // diagrams / vector shapes that live in that area.
          padding: 2,
          data: {
            blockId: b.id,
            initialFontSize: b.font_size,
          } satisfies BlockUserData,
        });
        canvas.add(tb);
        if (prevSelectedIds.has(b.id)) restore.push(tb);
      }

      // Restore selection.
      if (restore.length === 1) {
        canvas.setActiveObject(restore[0]);
      } else if (restore.length > 1) {
        const sel = new fabric.ActiveSelection(restore, { canvas });
        canvas.setActiveObject(sel);
      }
      canvas.requestRenderAll();
    }, [blocks, metrics, fabricReady]);

    // -------- 5. Keyboard: Delete removes selected blocks -------------- //
    useEffect(() => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      const onKey = (e: KeyboardEvent) => {
        if (e.key !== "Delete" && e.key !== "Backspace") return;
        const active = canvas.getActiveObjects();
        if (active.length === 0) return;
        // Don't intercept when we're actively editing text.
        const first = active[0];
        if (isTextbox(first) && (first as fabric.IText).isEditing) return;
        for (const obj of active) {
          const data = obj.get("data") as BlockUserData | undefined;
          if (!data) continue;
          canvas.remove(obj);
          onDeleteRef.current?.(data.blockId);
        }
        canvas.discardActiveObject();
        e.preventDefault();
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }, []);

    // -------- 6. Imperative handle ------------------------------------- //
    useImperativeHandle(ref, () => ({
      getSelectedIds() {
        const canvas = fabricRef.current;
        if (!canvas) return [];
        const ids: string[] = [];
        for (const obj of canvas.getActiveObjects()) {
          const data = obj.get("data") as BlockUserData | undefined;
          if (data) ids.push(data.blockId);
        }
        return ids;
      },
      selectBlock(id: string) {
        const canvas = fabricRef.current;
        if (!canvas) return;
        for (const obj of canvas.getObjects()) {
          const data = obj.get("data") as BlockUserData | undefined;
          if (data?.blockId === id) {
            canvas.setActiveObject(obj);
            canvas.requestRenderAll();
            return;
          }
        }
      },
      clearSelection() {
        const canvas = fabricRef.current;
        if (!canvas) return;
        canvas.discardActiveObject();
        canvas.requestRenderAll();
      },
      alignSelection(mode: AlignMode) {
        const canvas = fabricRef.current;
        const metrics = metricsRef.current;
        if (!canvas || !metrics) return;
        const objs = canvas.getActiveObjects();
        if (objs.length < 2) return;

        // Compute reference edge from the extremum of the selection.
        const bboxes = objs.map((o) => bboxOf(o));
        let ref = 0;
        if (mode === "left") ref = Math.min(...bboxes.map((b) => b.x));
        else if (mode === "right") ref = Math.max(...bboxes.map((b) => b.x + b.w));
        else if (mode === "top") ref = Math.min(...bboxes.map((b) => b.y));
        else if (mode === "bottom")
          ref = Math.max(...bboxes.map((b) => b.y + b.h));
        else if (mode === "center-h") {
          // Average of centers.
          ref =
            bboxes.reduce((s, b) => s + b.x + b.w / 2, 0) / bboxes.length;
        } else if (mode === "center-v") {
          ref =
            bboxes.reduce((s, b) => s + b.y + b.h / 2, 0) / bboxes.length;
        }

        for (let i = 0; i < objs.length; i++) {
          const obj = objs[i];
          const b = bboxes[i];
          if (mode === "left") obj.set({ left: ref });
          else if (mode === "right") obj.set({ left: ref - b.w });
          else if (mode === "center-h") obj.set({ left: ref - b.w / 2 });
          else if (mode === "top") obj.set({ top: ref });
          else if (mode === "bottom") obj.set({ top: ref - b.h });
          else if (mode === "center-v") obj.set({ top: ref - b.h / 2 });
          obj.setCoords();
          const data = obj.get("data") as BlockUserData | undefined;
          if (data) {
            const patch = toPdfBboxPatch(obj, metrics);
            onChangeRef.current?.(data.blockId, patch);
          }
        }
        canvas.requestRenderAll();
      },
      distributeSelection(axis: DistributeAxis) {
        const canvas = fabricRef.current;
        const metrics = metricsRef.current;
        if (!canvas || !metrics) return;
        const objs = canvas.getActiveObjects();
        if (objs.length < 3) return;

        const sorted = [...objs].sort((a, b) => {
          const ba = bboxOf(a);
          const bb = bboxOf(b);
          return axis === "horizontal" ? ba.x - bb.x : ba.y - bb.y;
        });
        const first = bboxOf(sorted[0]);
        const last = bboxOf(sorted[sorted.length - 1]);
        // Distribute LEFT/TOP edges evenly between first and last.
        const start = axis === "horizontal" ? first.x : first.y;
        const end = axis === "horizontal" ? last.x : last.y;
        const step = (end - start) / (sorted.length - 1);

        for (let i = 1; i < sorted.length - 1; i++) {
          const obj = sorted[i];
          const target = start + step * i;
          if (axis === "horizontal") obj.set({ left: target });
          else obj.set({ top: target });
          obj.setCoords();
          const data = obj.get("data") as BlockUserData | undefined;
          if (data) {
            const patch = toPdfBboxPatch(obj, metrics);
            onChangeRef.current?.(data.blockId, patch);
          }
        }
        canvas.requestRenderAll();
      },
    }));

    return (
      <div
        className="relative bg-neutral-100 dark:bg-neutral-900 mx-auto shadow-md"
        style={{
          width: metrics?.widthPx ?? undefined,
          height: metrics?.heightPx ?? undefined,
        }}
      >
        <canvas
          ref={bgCanvasRef}
          className="absolute top-0 left-0"
          style={{
            pointerEvents: "none",
            width: metrics?.widthPx,
            height: metrics?.heightPx,
          }}
        />
        <canvas
          ref={fabricElRef}
          className="absolute top-0 left-0"
          style={{ width: metrics?.widthPx, height: metrics?.heightPx }}
        />
      </div>
    );
  },
);

// --------------------------------------------------------------------- //
// Helpers
// --------------------------------------------------------------------- //

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function bboxOf(obj: fabric.Object): Box {
  return {
    x: obj.left ?? 0,
    y: obj.top ?? 0,
    w: (obj.width ?? 0) * (obj.scaleX ?? 1),
    h: (obj.height ?? 0) * (obj.scaleY ?? 1),
  };
}

function toPdfBboxPatch(
  obj: fabric.Object,
  metrics: PageMetrics,
): BlockPatch {
  const scaleXpx2pt = metrics.widthPt / metrics.widthPx;
  const scaleYpx2pt = metrics.heightPt / metrics.heightPx;
  const left = obj.left ?? 0;
  const top = obj.top ?? 0;
  const width = (obj.width ?? 0) * (obj.scaleX ?? 1);
  const height = (obj.height ?? 0) * (obj.scaleY ?? 1);
  const rotation = obj.angle ?? 0;

  const patch: BlockPatch = {
    bbox_x0: left * scaleXpx2pt,
    bbox_y0: top * scaleYpx2pt,
    bbox_x1: (left + width) * scaleXpx2pt,
    bbox_y1: (top + height) * scaleYpx2pt,
    rotation_deg: rotation,
  };

  if (isTextbox(obj)) {
    const data = obj.get("data") as BlockUserData | undefined;
    if (data && (obj.scaleY ?? 1) !== 1) {
      patch.font_size = Math.max(4, data.initialFontSize * (obj.scaleY ?? 1));
    }
  }
  return patch;
}

// Curated set of fonts the browser almost certainly has.
// Backend does its own Noto mapping at render time — this is purely for the
// editor preview.
const FONT_MAP: Record<string, string> = {
  helvetica: "'Helvetica Neue', Helvetica, Arial, sans-serif",
  arial: "Arial, sans-serif",
  times: "'Times New Roman', Times, serif",
  courier: "'Courier New', Courier, monospace",
  georgia: "Georgia, serif",
  verdana: "Verdana, sans-serif",
};

function guessFontFamily(sourceFont: string): string {
  const lower = (sourceFont || "").toLowerCase();
  for (const key of Object.keys(FONT_MAP)) {
    if (lower.includes(key)) return FONT_MAP[key];
  }
  if (lower.includes("serif") && !lower.includes("sans")) return "serif";
  if (lower.includes("mono")) return "monospace";
  return "'Inter', system-ui, sans-serif";
}
