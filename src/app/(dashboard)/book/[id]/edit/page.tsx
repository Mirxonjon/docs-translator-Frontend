"use client";

/**
 * Full-document, Word-like editor for a completed Book translation job.
 *
 * Loads ALL elements for the job in one call, then hands them to a TipTap
 * editor that renders each source page as a styled A4-style "card" inside a
 * single ProseMirror instance. A floating toolbar above the editor exposes
 * Bold/Italic/Strike, headings 1–3, lists, blockquote, undo/redo — and
 * every paragraph keeps its DB id via `data-element-id` so Save All can do
 * a single bulk PATCH containing only the changed paragraphs.
 *
 * Server-stale awareness is built in: when there are unsaved edits the
 * Download button refuses (asks the user to Save first); when there are no
 * unsaved edits but the cached DOCX is older than the latest save, a
 * "Rebuild now" button appears and the next download path on the API
 * auto-rebuilds anyway.
 */
import dynamic from "next/dynamic";
import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronDown,
  Download,
  FileCog,
  Hammer,
  Loader2,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import type { Editor } from "@tiptap/react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EditorToolbar } from "@/components/book/editor/Toolbar";
import { PageSetupDialog } from "@/components/book/editor/PageSetupDialog";
import { bookApi } from "@/lib/api";
import type {
  BookBulkUpdate,
  BookDownloadFormat,
  BookFullDocument,
  BookPageSetup,
} from "@/lib/types";
import type { BookTipTapEditorHandle } from "@/components/book/editor/BookTipTapEditor";

// TipTap is a client-only library (touches document on mount). Loading it
// dynamically keeps it out of the SSR bundle and gives us a clean spinner
// while the chunk and the document data both arrive.
const BookTipTapEditor = dynamic(
  () =>
    import("@/components/book/editor/BookTipTapEditor").then(
      (m) => m.BookTipTapEditor,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center py-24 text-muted-foreground gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        Editor yuklanmoqda…
      </div>
    ),
  },
);

const FORMATS: { fmt: BookDownloadFormat; label: string }[] = [
  { fmt: "docx", label: "Word (.docx)" },
  { fmt: "pdf", label: "PDF (.pdf)" },
  { fmt: "txt", label: "Matn (.txt)" },
  { fmt: "md", label: "Markdown (.md)" },
];

export default function BookFullEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [doc, setDoc] = useState<BookFullDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);
  const [downloading, setDownloading] = useState<BookDownloadFormat | null>(null);
  const [dirtyCount, setDirtyCount] = useState(0);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [pageSetupOpen, setPageSetupOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const handleRef = useRef<BookTipTapEditorHandle | null>(null);

  // --- One-time document fetch ---
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await bookApi.document(id);
        if (!cancelled) setDoc(res.data);
      } catch {
        if (!cancelled) toast.error("Hujjatni yuklab bo'lmadi");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // --- Warn on leaving with unsaved edits ---
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirtyCount > 0) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirtyCount]);

  const saveAll = async () => {
    const handle = handleRef.current;
    if (!handle) return;
    const updates: BookBulkUpdate[] = handle.collectEdits();
    if (updates.length === 0) return;
    setSaving(true);
    try {
      const res = await bookApi.bulkUpdate(id, updates);
      toast.success(`${res.data.updated} paragraf saqlandi`);
      handle.commitSnapshot(updates);
      // Reflect freshly-stale DOCX in the UI badge.
      setDoc((prev) =>
        prev ? { ...prev, job: { ...prev.job, output_stale: true } } : prev,
      );
    } catch {
      toast.error("Saqlab bo'lmadi");
    } finally {
      setSaving(false);
    }
  };

  const rebuildNow = async () => {
    setRebuilding(true);
    try {
      await bookApi.rebuild(id);
      toast.success("DOCX qayta tuzildi");
      setDoc((prev) =>
        prev ? { ...prev, job: { ...prev.job, output_stale: false } } : prev,
      );
    } catch {
      toast.error("Rebuild xato bilan tugadi");
    } finally {
      setRebuilding(false);
    }
  };

  const savePageSetup = async (setup: BookPageSetup) => {
    try {
      const res = await bookApi.updatePageSetup(id, setup);
      toast.success("Sahifa sozlamalari saqlandi");
      // Backend marks output_stale=true; reflect the new dimensions + flag.
      setDoc((prev) =>
        prev ? { ...prev, job: res.data } : prev,
      );
    } catch {
      toast.error("Sozlamalarni saqlab bo'lmadi");
    }
  };

  const download = async (fmt: BookDownloadFormat) => {
    if (dirtyCount > 0) {
      toast.error("Avval o'zgarishlarni saqlang");
      return;
    }
    setDownloading(fmt);
    if (doc?.job.output_stale && (fmt === "docx" || fmt === "pdf")) {
      toast.info("Tahrirlar bilan qayta tuzilmoqda…");
    } else if (fmt === "pdf") {
      toast.info("PDF konvertatsiya jarayonda…");
    }
    try {
      const res = await bookApi.downloadBlob(id, fmt);
      const blob = res.data as Blob;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `book-${id}.${doc?.job.target_lang ?? "out"}.${fmt}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setDoc((prev) =>
        prev ? { ...prev, job: { ...prev.job, output_stale: false } } : prev,
      );
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      toast.error(detail ? String(detail) : `Failed to download ${fmt.toUpperCase()}`);
    } finally {
      setDownloading(null);
    }
  };

  // Document stats — shown in the toolbar in place of the opaque "element"
  // count. We strip any saved HTML tags so a paragraph that's been bolded
  // doesn't double-count `<strong>` markers as content.
  //
  // IMPORTANT: this useMemo must run on EVERY render (Rules of Hooks), so
  // it sits before the loading / not-found / not-completed early returns.
  // When `doc` is still null we just compute over an empty array.
  const { totalWords, totalChars } = useMemo(() => {
    let w = 0;
    let c = 0;
    const els = doc?.elements ?? [];
    for (const el of els) {
      if (el.kind !== "TEXT") continue;
      const raw = el.target_text ?? el.source_text ?? "";
      const plain = raw.replace(/<[^>]+>/g, "").trim();
      if (!plain) continue;
      c += plain.length;
      w += plain.split(/\s+/).filter(Boolean).length;
    }
    return { totalWords: w, totalChars: c };
  }, [doc]);

  const fmt = (n: number) =>
    n >= 1000 ? n.toLocaleString("ru-RU").replace(/,/g, " ") : String(n);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!doc) {
    return (
      <div className="max-w-3xl mx-auto text-center py-20">
        <p className="text-muted-foreground">Hujjat topilmadi.</p>
        <Button variant="ghost" asChild className="mt-4">
          <Link href={`/book/${id}`}>
            <ArrowLeft className="h-4 w-4" /> Detail sahifasiga qaytish
          </Link>
        </Button>
      </div>
    );
  }

  const { job, elements } = doc;

  if (job.status !== "COMPLETED") {
    return (
      <div className="max-w-3xl mx-auto text-center py-20 space-y-4">
        <p className="text-muted-foreground">
          To'liq tahrir faqat tarjima tugagandan keyin mavjud. Joriy holat:{" "}
          <span className="font-medium">{job.status}</span>.
        </p>
        <Button variant="ghost" asChild>
          <Link href={`/book/${id}`}>
            <ArrowLeft className="h-4 w-4" /> Detail sahifasiga qaytish
          </Link>
        </Button>
      </div>
    );
  }

  return (
    // We use position:fixed for the toolbar rather than sticky. The dashboard
    // layout's <main> has overflow-x-hidden which creates a scroll-container
    // constraint that some browsers honour for sticky-Y too, leaving the bar
    // unable to stick. Fixed is positioned against the viewport directly so
    // it works regardless of ancestor overflow. The dashboard's Topbar is
    // h-16 z-30, and the desktop sidebar is w-64; the toolbar sits at top:64
    // px, left: sidebar width (on lg) and z-20 (below Topbar). A spacer div
    // below it keeps content from sliding under the fixed bar.
    <div>
      {/* Fixed toolbar */}
      <div className="fixed top-16 left-0 right-0 lg:left-64 z-20 px-4 sm:px-6 lg:px-8 py-2.5 bg-background/85 backdrop-blur border-b">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/book/${id}`}>
                <ArrowLeft className="h-3.5 w-3.5" /> Detail
              </Link>
            </Button>
            <span className="hidden md:inline-flex items-center gap-2 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">
                Sahifa {currentPage} / {job.total_pages}
              </span>
              <span className="text-muted-foreground/60">·</span>
              <span>{fmt(totalWords)} so'z</span>
              <span className="hidden lg:inline text-muted-foreground/60">·</span>
              <span className="hidden lg:inline">{fmt(totalChars)} belgi</span>
            </span>
            {dirtyCount > 0 && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 font-medium">
                {dirtyCount} saqlanmagan
              </span>
            )}
            {job.output_stale && dirtyCount === 0 && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-600 font-medium">
                Yangi DOCX kerak
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <EditorToolbar editor={editor} />
            <span className="mx-1 h-5 w-px bg-border hidden md:inline-block" aria-hidden="true" />
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setPageSetupOpen(true)}
              title="Sahifa sozlamalari"
            >
              <FileCog className="h-3.5 w-3.5" />
            </Button>
            <span className="mx-1 h-5 w-px bg-border hidden md:inline-block" aria-hidden="true" />
            {job.output_stale && dirtyCount === 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={rebuildNow}
                disabled={rebuilding}
              >
                {rebuilding ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Hammer className="h-3.5 w-3.5" />
                )}
                Qayta tuzish
              </Button>
            )}
            <Button
              variant="gradient"
              size="sm"
              onClick={saveAll}
              disabled={saving || dirtyCount === 0}
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save All
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={!!downloading}>
                  {downloading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Download
                  <ChevronDown className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Format</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {FORMATS.map((f) => (
                  <DropdownMenuItem key={f.fmt} onClick={() => download(f.fmt)}>
                    {f.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {/* Spacer to reserve the height occupied by the fixed toolbar — without
          this, the first page card would slide under the bar. ~52px matches
          the toolbar's py-2.5 + button h-8 + border-b. */}
      <div className="h-[52px]" aria-hidden="true" />

      {/* Editor — one TipTap, page cards inside */}
      <div className="-mx-4 sm:-mx-6 lg:-mx-8">
        <BookTipTapEditor
          jobId={id}
          elements={elements}
          pageSetup={{
            page_width_mm: job.page_width_mm,
            page_height_mm: job.page_height_mm,
            margin_top_mm: job.margin_top_mm,
            margin_right_mm: job.margin_right_mm,
            margin_bottom_mm: job.margin_bottom_mm,
            margin_left_mm: job.margin_left_mm,
          }}
          onDirtyChange={setDirtyCount}
          onCurrentPageChange={setCurrentPage}
          onEditorReady={(h, ed) => {
            handleRef.current = h;
            setEditor(ed);
          }}
        />
      </div>

      <PageSetupDialog
        open={pageSetupOpen}
        initial={{
          page_width_mm: job.page_width_mm,
          page_height_mm: job.page_height_mm,
          margin_top_mm: job.margin_top_mm,
          margin_right_mm: job.margin_right_mm,
          margin_bottom_mm: job.margin_bottom_mm,
          margin_left_mm: job.margin_left_mm,
        }}
        onClose={() => setPageSetupOpen(false)}
        onSave={savePageSetup}
      />
    </div>
  );
}
