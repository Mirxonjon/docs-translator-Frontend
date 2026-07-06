/**
 * Word-like editor for a completed book translation.
 *
 * One TipTap editor renders the entire document; per-source-page <div>
 * "page cards" inside it give the user the stacked-paper look without forcing
 * us to instantiate hundreds of editor instances (which would be slow at this
 * scale — 600+ pages, 1300+ paragraphs).
 *
 * Identity flows through `data-element-id` attributes on every paragraph,
 * heading and image. The parent supplies the original target_text per id; on
 * Save we diff DOM vs original and emit just the changed paragraphs.
 *
 * Image rendering needs an authenticated GET, so we pre-fetch every image
 * referenced in the elements to blob URLs before initialising the editor.
 * Until those blobs are ready the editor stays mounted with a spinner so the
 * user doesn't lose focus mid-load.
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Superscript from "@tiptap/extension-superscript";
import Subscript from "@tiptap/extension-subscript";
import Link from "@tiptap/extension-link";
import { Loader2 } from "lucide-react";
import {
  HeadingWithId,
  ImageWithId,
  PageCard,
  ParagraphWithId,
} from "./extensions";
import { useAuthImages } from "./useAuthImages";
import { buildInitialHtml, extractEdits } from "./serialize";
import type {
  BookBulkUpdate,
  BookElement,
  BookPageSetup,
} from "@/lib/types";

export interface BookTipTapEditorHandle {
  /** Diff DOM vs original snapshot, return only the changed paragraphs. */
  collectEdits: () => BookBulkUpdate[];
  /** Reset the in-memory "original" snapshot to the editor's current state. */
  commitSnapshot: (updates: BookBulkUpdate[]) => void;
}

interface Props {
  jobId: string;
  elements: BookElement[];
  /** Page setup (mm). Drives the visual page-card dimensions via CSS vars. */
  pageSetup?: BookPageSetup;
  /** Called whenever the editor's content changes (debounced internally). */
  onDirtyChange?: (dirtyCount: number) => void;
  /** Called once on mount with the editor instance so parents can wire toolbar. */
  onEditorReady?: (handle: BookTipTapEditorHandle, editor: ReturnType<typeof useEditor>) => void;
  /** Fires when the user scrolls and a different source-page becomes most-visible. */
  onCurrentPageChange?: (page: number) => void;
}

// mm → px at 96 DPI (CSS standard reference). 1 inch = 25.4 mm = 96 px.
const MM_TO_PX = 96 / 25.4;

export function BookTipTapEditor({
  jobId,
  elements,
  pageSetup,
  onDirtyChange,
  onEditorReady,
  onCurrentPageChange,
}: Props) {
  // List of image names referenced by the document — driven from props so the
  // hook re-runs only when the actual set of images changes.
  const imageNames = useMemo(
    () => elements.filter((e) => e.kind === "IMAGE").map((e) => e.image_name ?? ""),
    [elements],
  );
  const { ready: imagesReady, urlOf } = useAuthImages(jobId, imageNames);

  // Snapshot of the original *rendered HTML* per element id. We deliberately
  // capture from the editor's own DOM after first render (rather than from the
  // raw target_text strings) so the baseline is normalised exactly the way the
  // diff will see it — element attributes, whitespace and tag casing all
  // round-trip through ProseMirror first. Without this, every paragraph would
  // look "dirty" on first edit because string vs DOM HTML differs in trivia.
  const originalsRef = useRef<Map<string, string>>(new Map());

  const initialHtml = useMemo(
    () => (imagesReady ? buildInitialHtml(elements, urlOf) : ""),
    // urlOf is stable per useAuthImages render
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [elements, imagesReady],
  );

  const editor = useEditor(
    {
      // SSR: Next.js renders this on the client only (page.tsx imports it
      // dynamically) — but TipTap warns unless we explicitly disable.
      immediatelyRender: false,
      extensions: [
        // StarterKit ships Paragraph/Heading/Image/etc; we replace the three
        // we need to extend so the override wins.
        StarterKit.configure({
          paragraph: false,
          heading: false,
        }),
        ParagraphWithId,
        HeadingWithId.configure({ levels: [1, 2, 3] }),
        ImageWithId.configure({ inline: false, allowBase64: false }),
        PageCard,
        Underline,
        Superscript,
        Subscript,
        Highlight.configure({ multicolor: false }),
        TextAlign.configure({
          types: ["heading", "paragraph"],
          alignments: ["left", "center", "right", "justify"],
        }),
        Link.configure({
          openOnClick: false,
          autolink: true,
          HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
        }),
        Placeholder.configure({
          placeholder: "Tahrir qilish uchun yozing…",
        }),
      ],
      content: initialHtml,
      editorProps: {
        attributes: {
          class: "book-tiptap-prose focus:outline-none",
        },
      },
      onUpdate: ({ editor }) => {
        if (!onDirtyChange) return;
        const dom = editor.view.dom as HTMLElement;
        const edits = extractEdits(dom, originalsRef.current);
        onDirtyChange(edits.length);
      },
    },
    // We deliberately do NOT include `initialHtml` in deps — re-initialising
    // the editor on every prop change would destroy cursor state. Instead,
    // when images load (or elements change), we replace content via the
    // imperative API below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // When content becomes available (images loaded), seed the editor once
  // and capture the post-render outerHTML per element id as the diff baseline.
  useEffect(() => {
    if (!editor || !imagesReady || !initialHtml) return;
    if (editor.isEmpty || editor.getHTML().length < 50) {
      editor.commands.setContent(initialHtml, { emitUpdate: false });
    }
    // ProseMirror finishes the DOM mutation synchronously after setContent,
    // so we can read outerHTML on the next microtask.
    queueMicrotask(() => {
      const dom = editor.view.dom as HTMLElement;
      const m = new Map<string, string>();
      dom
        .querySelectorAll<HTMLElement>(
          "p[data-element-id], h1[data-element-id], h2[data-element-id], h3[data-element-id], h4[data-element-id]",
        )
        .forEach((n) => {
          const id = n.getAttribute("data-element-id");
          if (id) m.set(id, n.outerHTML);
        });
      originalsRef.current = m;
    });
  }, [editor, imagesReady, initialHtml]);

  // Track which source-page is currently most-visible in the viewport and
  // notify the parent so the toolbar can render "Sahifa N / Total". Using
  // IntersectionObserver (not scroll math) lets the browser do the heavy
  // lifting and avoids per-frame layout reads on a 1000-page document.
  useEffect(() => {
    if (!editor || !imagesReady || !onCurrentPageChange) return;
    const dom = editor.view.dom as HTMLElement;
    // Wait one frame for ProseMirror to commit the initial content render.
    let observer: IntersectionObserver | null = null;
    const visible = new Map<number, number>(); // page → intersection ratio
    const recompute = () => {
      let bestPage = 1;
      let bestRatio = -1;
      visible.forEach((ratio, page) => {
        if (ratio > bestRatio) {
          bestRatio = ratio;
          bestPage = page;
        }
      });
      onCurrentPageChange(bestPage);
    };
    const attach = () => {
      const cards = dom.querySelectorAll<HTMLElement>(".tiptap-page-card[data-page]");
      if (cards.length === 0) return false;
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const page = Number(
              (entry.target as HTMLElement).getAttribute("data-page") ?? "1",
            );
            if (entry.isIntersecting) visible.set(page, entry.intersectionRatio);
            else visible.delete(page);
          }
          recompute();
        },
        {
          // Several thresholds so the "current" page updates smoothly as the
          // user scrolls a card in and out, rather than only flipping at
          // exact 0% / 100% boundaries.
          threshold: [0, 0.25, 0.5, 0.75, 1],
          rootMargin: "-120px 0px -40% 0px",
        },
      );
      cards.forEach((c) => observer!.observe(c));
      return true;
    };
    // The cards might be added a tick after setContent — retry briefly.
    if (!attach()) {
      const t = setTimeout(attach, 80);
      return () => clearTimeout(t);
    }
    return () => observer?.disconnect();
  }, [editor, imagesReady, onCurrentPageChange]);

  // Expose the diff/snapshot API + the editor instance to the parent so it
  // can drive the toolbar and Save All button.
  useEffect(() => {
    if (!editor || !onEditorReady) return;
    const handle: BookTipTapEditorHandle = {
      collectEdits: () =>
        extractEdits(editor.view.dom as HTMLElement, originalsRef.current),
      commitSnapshot: (updates) => {
        // After a successful save, the user's new text becomes the new
        // baseline so dirty-count goes back to zero.
        for (const u of updates) originalsRef.current.set(u.id, u.target_text);
        onDirtyChange?.(0);
      },
    };
    onEditorReady(handle, editor);
  }, [editor, onEditorReady, onDirtyChange]);

  if (!imagesReady) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span className="text-sm">Rasmlar yuklanmoqda…</span>
      </div>
    );
  }

  // CSS variables drive the page-card dimensions in globals.css. Falling
  // back to A4 + 1-inch margins matches the backend defaults.
  const styleVars = {
    "--book-page-w":
      `${((pageSetup?.page_width_mm ?? 210) * MM_TO_PX).toFixed(1)}px`,
    "--book-page-h":
      `${((pageSetup?.page_height_mm ?? 297) * MM_TO_PX).toFixed(1)}px`,
    "--book-margin-t":
      `${((pageSetup?.margin_top_mm ?? 25.4) * MM_TO_PX).toFixed(1)}px`,
    "--book-margin-r":
      `${((pageSetup?.margin_right_mm ?? 25.4) * MM_TO_PX).toFixed(1)}px`,
    "--book-margin-b":
      `${((pageSetup?.margin_bottom_mm ?? 25.4) * MM_TO_PX).toFixed(1)}px`,
    "--book-margin-l":
      `${((pageSetup?.margin_left_mm ?? 25.4) * MM_TO_PX).toFixed(1)}px`,
  } as React.CSSProperties;

  return (
    <div style={styleVars}>
      <EditorContent editor={editor} />
    </div>
  );
}
