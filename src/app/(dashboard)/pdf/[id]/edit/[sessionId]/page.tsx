"use client";

/**
 * PDF editor page.
 *
 * Data flow
 *   1. On mount, fetch the session + the current page's blocks + the source
 *      PDF blob (used as the canvas backdrop).
 *   2. Local `blocks` state mirrors the server; every Fabric.js edit updates
 *      it optimistically and:
 *        - enqueues a bulk-update patch (debounced, flushed after 600 ms),
 *        - records an undo entry.
 *   3. Toolbar / properties panel dispatch the same `handleBlockChange`, so
 *      *every* mutation path funnels through one code path.
 *   4. "Rerender" triggers /render then polls the session (the hook does
 *      this automatically). When status flips to READY we enable Download.
 */
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Loader2,
  RefreshCcw,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EditorToolbar, FLAG_BOLD, FLAG_ITALIC } from "@/components/pdf-editor/EditorToolbar";
import { EditorPropertiesPanel } from "@/components/pdf-editor/EditorPropertiesPanel";
import type {
  BlockPatch,
  EditorCanvasHandle,
  PageMetrics,
} from "@/components/pdf-editor/EditorCanvas";
import { diffSnapshot, useBlockHistory } from "@/components/pdf-editor/useBlockHistory";
import { getAccess, pdfApi, pdfEditApi } from "@/lib/api";
import type {
  PdfEditedBlock,
  PdfEditedBlockBulkItem,
  PdfEditedBlockCreate,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  usePdfEditSession,
  usePdfEditedBlocks,
  usePdfJob,
} from "@/hooks/use-data";

// Fabric.js reaches for `document` on import, so the entire canvas must
// live inside a client-only chunk that Next never renders on the server.
const EditorCanvas = dynamic(
  () =>
    import("@/components/pdf-editor/EditorCanvas").then((m) => m.EditorCanvas),
  { ssr: false, loading: () => <CanvasLoading /> },
);

const AUTOSAVE_DELAY_MS = 600;

export default function PdfEditorPage({
  params,
}: {
  params: Promise<{ id: string; sessionId: string }>;
}) {
  const { id: jobId, sessionId } = use(params);
  const qc = useQueryClient();
  const { data: job } = usePdfJob(jobId);
  const { data: session } = usePdfEditSession(sessionId);
  const [currentPage, setCurrentPage] = useState(1);
  // Local mirror of the session name so the input reflects unsaved edits
  // between keystrokes. We only PATCH on blur so we don't hammer the API.
  const [nameDraft, setNameDraft] = useState<string>("");
  useEffect(() => {
    if (session?.name != null) setNameDraft(session.name);
  }, [session?.name]);

  const saveName = async () => {
    const trimmed = nameDraft.trim();
    const next = trimmed || null;
    if ((session?.name ?? null) === next) return;
    try {
      await pdfEditApi.renameSession(sessionId, next);
      qc.invalidateQueries({ queryKey: ["pdf-edit-session", sessionId] });
    } catch {
      toast.error("Failed to rename session");
    }
  };
  const { data: blocksPage, isFetching: blocksLoading } = usePdfEditedBlocks(
    sessionId,
    currentPage,
    true,
  );

  // Local, optimistic mirror of the server's blocks for this page.
  const [blocks, setBlocks] = useState<PdfEditedBlock[]>([]);
  const blocksRef = useRef<PdfEditedBlock[]>([]);
  useEffect(() => {
    blocksRef.current = blocks;
  }, [blocks]);

  useEffect(() => {
    if (blocksPage) {
      setBlocks(blocksPage.blocks);
      history.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocksPage]);

  // Selection state (kept in the parent so both toolbar and panel can read).
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const canvasRef = useRef<EditorCanvasHandle | null>(null);
  const pageMetricsRef = useRef<PageMetrics | null>(null);

  const selectedBlocks = useMemo(() => {
    const set = new Set(selectedIds);
    return blocks.filter((b) => set.has(b.id));
  }, [blocks, selectedIds]);

  // Source PDF blob for the PDF.js backdrop. Fetched once per job.
  const [sourceBlob, setSourceBlob] = useState<Blob | null>(null);
  useEffect(() => {
    if (!job) return;
    let cancelled = false;
    (async () => {
      try {
        const token = getAccess();
        const res = await fetch(
          `${
            process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/v1"
          }/pdf/jobs/${jobId}/source`,
          { headers: token ? { Authorization: `Bearer ${token}` } : {} },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        if (!cancelled) setSourceBlob(blob);
      } catch (err) {
        if (!cancelled) {
          console.error("source PDF fetch failed", err);
          toast.error("Failed to load source PDF");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [job, jobId]);

  // --- Autosave orchestrator ------------------------------------------ //
  const pendingRef = useRef<Map<string, PdfEditedBlockBulkItem>>(new Map());
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [saving, setSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  const flush = useCallback(async () => {
    if (pendingRef.current.size === 0) return;
    const updates = Array.from(pendingRef.current.values());
    pendingRef.current = new Map();
    setSaving(true);
    try {
      await pdfEditApi.bulkUpdateBlocks(sessionId, updates);
      setLastSavedAt(new Date());
      qc.invalidateQueries({ queryKey: ["pdf-edit-session", sessionId] });
    } catch (err) {
      console.error("autosave failed", err);
      toast.error("Autosave failed");
      for (const u of updates) {
        if (!pendingRef.current.has(u.id)) pendingRef.current.set(u.id, u);
      }
    } finally {
      setSaving(false);
    }
  }, [qc, sessionId]);

  const scheduleFlush = useCallback(() => {
    if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    flushTimerRef.current = setTimeout(() => {
      flushTimerRef.current = null;
      flush();
    }, AUTOSAVE_DELAY_MS);
  }, [flush]);

  const enqueuePatch = useCallback(
    (blockId: string, patch: BlockPatch) => {
      const prev = pendingRef.current.get(blockId) ?? { id: blockId };
      pendingRef.current.set(blockId, { ...prev, ...patch });
      scheduleFlush();
    },
    [scheduleFlush],
  );

  // Apply-without-history (used by undo/redo so we don't record their own
  // effects back onto the stack).
  const applyPatchNoHistory = useCallback(
    (blockId: string, patch: BlockPatch) => {
      setBlocks((cur) =>
        cur.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
      );
      enqueuePatch(blockId, patch);
    },
    [enqueuePatch],
  );

  const history = useBlockHistory({ apply: applyPatchNoHistory });

  // The one and only user-driven mutation entry point.
  const handleBlockChange = useCallback(
    (blockId: string, patch: BlockPatch) => {
      const block = blocksRef.current.find((b) => b.id === blockId);
      if (!block) return;
      const { before, after } = diffSnapshot(block, patch);
      if (Object.keys(after).length === 0) return;
      history.record(blockId, before, after);
      setBlocks((cur) =>
        cur.map((b) => (b.id === blockId ? { ...b, ...after } : b)),
      );
      enqueuePatch(blockId, after);
    },
    [enqueuePatch, history],
  );

  const handleBlockDelete = useCallback(
    async (blockId: string) => {
      setBlocks((cur) => cur.filter((b) => b.id !== blockId));
      setSelectedIds((cur) => cur.filter((id) => id !== blockId));
      try {
        await pdfEditApi.deleteBlock(sessionId, blockId);
        qc.invalidateQueries({ queryKey: ["pdf-edit-session", sessionId] });
      } catch (err) {
        console.error(err);
        toast.error("Failed to delete block");
      }
    },
    [qc, sessionId],
  );

  // Flush on unmount so the last edit isn't lost.
  useEffect(() => {
    return () => {
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y keybinds.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      // Ignore when typing in a text input (native undo takes over).
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable)
        return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        if (history.undo()) e.preventDefault();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        if (history.redo()) e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [history]);

  // --- Toolbar commands ---------------------------------------------- //
  const applyToSelection = (patch: BlockPatch) => {
    for (const id of selectedIds) handleBlockChange(id, patch);
  };

  const toggleFlag = (flag: number) => {
    for (const b of selectedBlocks) {
      const next = (b.flags & flag) !== 0 ? b.flags & ~flag : b.flags | flag;
      handleBlockChange(b.id, { flags: next });
    }
  };

  const addBlock = async () => {
    const metrics = pageMetricsRef.current;
    if (!metrics) {
      toast.error("Page not ready yet");
      return;
    }
    // Center a small default box on the page.
    const width = 200;
    const height = 24;
    const cx = metrics.widthPt / 2;
    const cy = metrics.heightPt / 2;
    const body: PdfEditedBlockCreate = {
      page: currentPage,
      bbox_x0: cx - width / 2,
      bbox_y0: cy - height / 2,
      bbox_x1: cx + width / 2,
      bbox_y1: cy + height / 2,
      text: "Yangi matn",
      font: "Helvetica",
      font_size: 12,
      color_hex: "#000000",
      flags: 0,
      rotation_deg: 0,
    };
    try {
      const res = await pdfEditApi.createBlock(sessionId, body);
      setBlocks((cur) => [...cur, res.data]);
      qc.invalidateQueries({ queryKey: ["pdf-edit-session", sessionId] });
    } catch (err) {
      console.error(err);
      toast.error("Failed to add block");
    }
  };

  // --- Render + download --------------------------------------------- //
  const [rendering, setRendering] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const rerender = async () => {
    if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    await flush();
    setRendering(true);
    try {
      await pdfEditApi.render(sessionId);
      qc.invalidateQueries({ queryKey: ["pdf-edit-session", sessionId] });
      toast.success("Rendering…");
    } catch (err) {
      console.error(err);
      toast.error("Failed to trigger render");
    } finally {
      setRendering(false);
    }
  };

  const download = async () => {
    setDownloading(true);
    try {
      const res = await pdfEditApi.downloadBlob(sessionId);
      const blob = res.data as Blob;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const label = (session?.name || "edited").replace(/\s+/g, "_");
      a.download = `${label || "edited"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      toast.error("Failed to download");
    } finally {
      setDownloading(false);
    }
  };

  const totalPages = job?.total_pages ?? 1;
  const isRenderingServerSide = session?.status === "RENDERING";
  const canDownload = session?.status === "READY";
  const hasError = session?.status === "FAILED";

  const savedLabel = useMemo(() => {
    if (saving) return "Saving…";
    if (!lastSavedAt) return "No changes yet";
    return `Saved ${formatRelative(lastSavedAt)}`;
  }, [saving, lastSavedAt]);

  // Derive toolbar state from selection.
  const toolbarState = useMemo(() => {
    const first = selectedBlocks[0];
    const shared = <K extends keyof PdfEditedBlock>(key: K) => {
      if (!first) return null;
      const v = first[key];
      for (const b of selectedBlocks) {
        if (b[key] !== v) return null;
      }
      return v;
    };
    return {
      hasSelection: selectedBlocks.length > 0,
      isMulti: selectedBlocks.length >= 2,
      font: (shared("font") as string | null) ?? null,
      fontSize: (shared("font_size") as number | null) ?? null,
      color: (shared("color_hex") as string | null) ?? null,
      bold: !!first && selectedBlocks.every((b) => (b.flags & FLAG_BOLD) !== 0),
      italic:
        !!first && selectedBlocks.every((b) => (b.flags & FLAG_ITALIC) !== 0),
      canUndo: history.canUndo,
      canRedo: history.canRedo,
    };
  }, [selectedBlocks, history.canUndo, history.canRedo]);

  return (
    <div className="flex flex-col gap-3 h-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <Link
            href={`/pdf/${jobId}`}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors shrink-0"
          >
            <ArrowLeft className="h-4 w-4" /> Back to job
          </Link>
          <Input
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            }}
            placeholder="Session name"
            className="h-8 text-sm max-w-xs"
          />
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className={cn(saving && "text-amber-500")}>{savedLabel}</span>
          {isRenderingServerSide && (
            <span className="flex items-center gap-1 text-blue-500">
              <Loader2 className="h-3 w-3 animate-spin" /> Rendering
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={rerender}
            disabled={rendering || isRenderingServerSide}
          >
            {rendering || isRenderingServerSide ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCcw className="h-3.5 w-3.5" />
            )}
            Rerender
          </Button>
          <Button
            variant="gradient"
            size="sm"
            onClick={download}
            disabled={!canDownload || downloading}
          >
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            Download
          </Button>
        </div>
      </div>

      {/* Toolbar */}
      <EditorToolbar
        state={toolbarState}
        onFontChange={(font) => applyToSelection({ font })}
        onFontSizeChange={(size) => applyToSelection({ font_size: size })}
        onColorChange={(hex) => applyToSelection({ color_hex: hex })}
        onToggleBold={() => toggleFlag(FLAG_BOLD)}
        onToggleItalic={() => toggleFlag(FLAG_ITALIC)}
        onAlign={(mode) => canvasRef.current?.alignSelection(mode)}
        onDistribute={(axis) => canvasRef.current?.distributeSelection(axis)}
        onAddBlock={addBlock}
        onUndo={() => history.undo()}
        onRedo={() => history.redo()}
      />

      {/* Page nav */}
      <div className="flex items-center justify-center gap-2">
        <Button
          variant="outline"
          size="icon"
          disabled={currentPage <= 1}
          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
          aria-label="Previous page"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </Button>
        <span className="text-sm w-24 text-center">
          Page {currentPage} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="icon"
          disabled={currentPage >= totalPages}
          onClick={() =>
            setCurrentPage((p) => Math.min(totalPages, p + 1))
          }
          aria-label="Next page"
        >
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Body: canvas + right sidebar */}
      <div className="flex-1 min-h-[600px] flex gap-3">
        <div className="flex-1 min-w-0 overflow-auto rounded-lg border bg-neutral-50 dark:bg-neutral-950 p-4">
          {blocksLoading && !blocksPage ? (
            <CanvasLoading />
          ) : (
            <EditorCanvas
              ref={canvasRef}
              sourcePdfBlob={sourceBlob}
              page={currentPage}
              blocks={blocks}
              onBlockChange={handleBlockChange}
              onBlockDelete={handleBlockDelete}
              onSelectionChange={setSelectedIds}
              onPageMetrics={(m) => {
                pageMetricsRef.current = m;
              }}
            />
          )}
        </div>
        <EditorPropertiesPanel
          selectedBlocks={selectedBlocks}
          onChange={handleBlockChange}
          onDelete={handleBlockDelete}
        />
      </div>

      {hasError && session?.error_message && (
        <Card>
          <CardContent className="p-4 flex items-start gap-2 text-sm text-destructive">
            <TriangleAlert className="h-4 w-4 mt-0.5" />
            <div>
              <div className="font-medium">Render failed</div>
              <div className="font-mono text-xs whitespace-pre-wrap">
                {session.error_message}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function CanvasLoading() {
  return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
}

function formatRelative(d: Date) {
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
  if (seconds < 5) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  return d.toLocaleTimeString();
}
