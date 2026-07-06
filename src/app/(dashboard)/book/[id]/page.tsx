"use client";

import { use, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  BookOpen,
  Check,
  ChevronDown,
  Database,
  Download,
  FileEdit,
  Hammer,
  ImageIcon,
  Layers,
  Loader2,
  Pencil,
  RefreshCcw,
  SkipForward,
  Sparkles,
  TriangleAlert,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BookStatusBadge } from "@/components/book/BookStatusBadge";
import { bookApi } from "@/lib/api";
import { labelOf } from "@/lib/languages";
import { cn, formatBytes, formatDate } from "@/lib/utils";
import { useBookElements, useBookJob } from "@/hooks/use-data";
import type { BookDownloadFormat, BookElement } from "@/lib/types";

const ACTIVE = new Set(["QUEUED", "ANALYZING", "TRANSLATING", "BUILDING"]);

const FORMATS: { fmt: BookDownloadFormat; label: string; hint: string }[] = [
  { fmt: "docx", label: "Word (.docx)", hint: "Tahrirlanadigan asosiy natija" },
  { fmt: "pdf", label: "PDF (.pdf)", hint: "DOCX'dan konvertatsiya" },
  { fmt: "txt", label: "Matn (.txt)", hint: "Faqat matn" },
  { fmt: "md", label: "Markdown (.md)", hint: "Sarlavhalar bilan" },
];

export default function BookJobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const qc = useQueryClient();
  const { data: job, isLoading } = useBookJob(id);
  const [previewPage, setPreviewPage] = useState(1);
  const [cancelling, setCancelling] = useState(false);
  const [downloading, setDownloading] = useState<BookDownloadFormat | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [rebuilding, setRebuilding] = useState(false);

  const previewEnabled =
    !!job && (job.status === "COMPLETED" || job.status === "TRANSLATING");
  const { data: pageData, isFetching: pageLoading } = useBookElements(
    id,
    previewPage,
    previewEnabled,
  );

  const cancel = async () => {
    if (!confirm("Cancel this book translation?")) return;
    setCancelling(true);
    try {
      await bookApi.cancel(id);
      toast.success("Translation cancelled");
      qc.invalidateQueries({ queryKey: ["book-job", id] });
    } catch {
      toast.error("Failed to cancel");
    } finally {
      setCancelling(false);
    }
  };

  const download = async (fmt: BookDownloadFormat) => {
    setDownloading(fmt);
    // The backend auto-rebuilds when output_stale, so a fresh DOCX/PDF
    // always reflects whatever edits the user has saved. We just need to
    // wait longer + tell the user what's happening.
    if (job?.output_stale && (fmt === "docx" || fmt === "pdf")) {
      toast.info("Tahrirlar bilan qayta tuzilmoqda…");
    } else if (fmt === "pdf") {
      toast.info("Converting DOCX to PDF — bu biroz vaqt olishi mumkin…");
    }
    try {
      const res = await bookApi.downloadBlob(id, fmt);
      const blob = res.data as Blob;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `book-${id}.${job?.target_lang ?? "out"}.${fmt}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      // The rebuild path on the server toggled output_stale=false; refresh
      // the job so the UI loses the "Edits not yet applied" hint.
      qc.invalidateQueries({ queryKey: ["book-job", id] });
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      toast.error(detail ? String(detail) : `Failed to download ${fmt.toUpperCase()}`);
    } finally {
      setDownloading(null);
    }
  };

  const beginEdit = (el: BookElement) => {
    setEditingId(el.id);
    setEditDraft(el.target_text ?? el.source_text ?? "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDraft("");
  };

  const saveEdit = async (elId: string) => {
    setSavingId(elId);
    try {
      await bookApi.updateElement(elId, editDraft);
      toast.success("Tarjima yangilandi");
      qc.invalidateQueries({ queryKey: ["book-elements", id, previewPage] });
      qc.invalidateQueries({ queryKey: ["book-job", id] });
      setEditingId(null);
      setEditDraft("");
    } catch {
      toast.error("Saqlab bo'lmadi");
    } finally {
      setSavingId(null);
    }
  };

  const rebuildNow = async () => {
    setRebuilding(true);
    try {
      await bookApi.rebuild(id);
      toast.success("DOCX qayta tuzildi — endi yuklab olishingiz mumkin");
      qc.invalidateQueries({ queryKey: ["book-job", id] });
    } catch {
      toast.error("Rebuild xato bilan tugadi");
    } finally {
      setRebuilding(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="max-w-3xl mx-auto text-center py-20">
        <p className="text-muted-foreground">Book job not found.</p>
        <Button variant="ghost" asChild className="mt-4">
          <Link href="/book">
            <ArrowLeft className="h-4 w-4" /> Back to Book translator
          </Link>
        </Button>
      </div>
    );
  }

  const isActive = ACTIVE.has(job.status);
  const processed =
    job.done_text + job.cached_text + job.skipped_text + job.failed_text;

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in">
      <Link
        href="/book"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Book translator
      </Link>

      {/* Header */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-indigo-500/20 to-sky-500/20 flex items-center justify-center shrink-0">
                <BookOpen className="h-5 w-5 text-indigo-500" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight flex flex-wrap items-center gap-2">
                  <span>{labelOf(job.source_lang)}</span>
                  <ArrowRight className="h-5 w-5 text-muted-foreground" />
                  <span>{labelOf(job.target_lang)}</span>
                </h1>
                <p className="text-sm text-muted-foreground mt-1">
                  Created {formatDate(job.created_at)} · Model {job.model}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <BookStatusBadge status={job.status} />
              {isActive && (
                <Button variant="outline" size="sm" onClick={cancel} disabled={cancelling}>
                  {cancelling ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Ban className="h-3.5 w-3.5" />
                  )}
                  Cancel
                </Button>
              )}
              {job.status === "COMPLETED" && (
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/book/${id}/edit`}>
                    <FileEdit className="h-3.5 w-3.5" /> To'liq tahrir
                  </Link>
                </Button>
              )}
              {job.status === "COMPLETED" && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="gradient" size="sm" disabled={!!downloading}>
                      {downloading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      Download
                      <ChevronDown className="h-3.5 w-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel>Format tanlang</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {FORMATS.map((f) => (
                      <DropdownMenuItem
                        key={f.fmt}
                        onClick={() => download(f.fmt)}
                        className="flex-col items-start gap-0.5"
                      >
                        <span className="font-medium">{f.label}</span>
                        <span className="text-xs text-muted-foreground">{f.hint}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>

          {(isActive || job.status === "COMPLETED") && (
            <>
              <Separator className="my-5" />
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    {processed} of {job.total_text} text · {job.total_pages} pages ·{" "}
                    {job.image_count} images
                  </span>
                  <span className="font-medium">{job.progress}%</span>
                </div>
                <Progress value={job.progress} />
                <div className="flex flex-wrap gap-3 pt-2 text-xs text-muted-foreground">
                  <Stat icon={Sparkles} color="text-violet-500" label="Translated" value={job.done_text} />
                  <Stat icon={Database} color="text-emerald-500" label="Cached" value={job.cached_text} />
                  <Stat icon={SkipForward} color="text-blue-500" label="Skipped" value={job.skipped_text} />
                  <Stat icon={ImageIcon} color="text-indigo-500" label="Images" value={job.image_count} />
                  {job.failed_text > 0 && (
                    <Stat icon={XCircle} color="text-destructive" label="Failed" value={job.failed_text} />
                  )}
                </div>
              </div>
            </>
          )}

          {job.status === "FAILED" && job.error_message && (
            <>
              <Separator className="my-5" />
              <div className="rounded-lg bg-destructive/10 text-destructive p-4 text-sm">
                <p className="font-medium mb-1 flex items-center gap-2">
                  <TriangleAlert className="h-4 w-4" />
                  Translation failed
                </p>
                <p className="font-mono text-xs whitespace-pre-wrap">{job.error_message}</p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Edits-pending banner: shown after a Save when the cached DOCX no
          longer matches the DB. Downloads will rebuild automatically; this
          button just lets the user warm the cache first if they want. */}
      {job.status === "COMPLETED" && job.output_stale && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm">
            <Hammer className="h-4 w-4 text-amber-500 shrink-0" />
            <span>
              Tahrirlangan tarjimalar bor. Keyingi yuklab olish avtomatik yangi DOCX
              tuzadi.
            </span>
          </div>
          <Button variant="outline" size="sm" onClick={rebuildNow} disabled={rebuilding}>
            {rebuilding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Hammer className="h-3.5 w-3.5" />
            )}
            Hozir qayta tuzish
          </Button>
        </div>
      )}

      {/* Page preview */}
      {previewEnabled && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Layers className="h-4 w-4" />
              Page preview
            </CardTitle>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                disabled={previewPage <= 1}
                onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </Button>
              <span className="text-sm w-20 text-center">
                {previewPage} / {job.total_pages || "—"}
              </span>
              <Button
                variant="outline"
                size="icon"
                disabled={previewPage >= (job.total_pages || 1)}
                onClick={() =>
                  setPreviewPage((p) =>
                    job.total_pages ? Math.min(job.total_pages, p + 1) : p,
                  )
                }
                aria-label="Next page"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() =>
                  qc.invalidateQueries({ queryKey: ["book-elements", id, previewPage] })
                }
                aria-label="Refresh"
              >
                <RefreshCcw className={cn("h-3.5 w-3.5", pageLoading && "animate-spin")} />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {!pageData || pageData.elements.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                {pageLoading ? "Loading…" : "No elements on this page yet."}
              </p>
            ) : (
              <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2">
                {pageData.elements.map((el) =>
                  el.kind === "IMAGE" ? (
                    <div
                      key={el.id}
                      className="rounded-lg border border-dashed bg-muted/30 p-4 flex items-center gap-3 text-sm text-muted-foreground"
                    >
                      <ImageIcon className="h-4 w-4 text-indigo-500 shrink-0" />
                      <span>
                        Image / diagram
                        {el.img_width && el.img_height
                          ? ` · ${Math.round(el.img_width)}×${Math.round(el.img_height)} pt`
                          : ""}
                      </span>
                    </div>
                  ) : (
                    <div
                      key={el.id}
                      className={cn(
                        "rounded-lg border p-3 grid grid-cols-1 md:grid-cols-2 gap-3",
                        el.is_footnote && "bg-muted/30",
                      )}
                    >
                      <div>
                        <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
                          Source
                          {el.is_heading ? ` · Heading ${el.heading_level ?? ""}` : ""}
                          {el.is_footnote ? " · Footnote" : ""}
                        </div>
                        <p
                          className={cn(
                            "text-sm whitespace-pre-wrap break-words",
                            el.is_heading && "font-semibold",
                            el.is_footnote && "text-xs italic",
                          )}
                        >
                          {el.source_text}
                        </p>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1 flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <span>Translation</span>
                            <span
                              className={cn(
                                "px-1.5 py-0.5 rounded text-[10px]",
                                el.status === "DONE" && "bg-emerald-500/15 text-emerald-600",
                                el.status === "CACHED" && "bg-blue-500/15 text-blue-600",
                                el.status === "SKIPPED" && "bg-muted text-muted-foreground",
                                el.status === "FAILED" && "bg-destructive/15 text-destructive",
                                el.status === "PENDING" && "bg-amber-500/15 text-amber-600",
                              )}
                            >
                              {el.status}
                            </span>
                          </div>
                          {job.status === "COMPLETED" && editingId !== el.id && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={() => beginEdit(el)}
                              aria-label="Edit translation"
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                        {editingId === el.id ? (
                          <div className="space-y-2">
                            <textarea
                              value={editDraft}
                              onChange={(e) => setEditDraft(e.target.value)}
                              autoFocus
                              rows={Math.min(12, Math.max(3, editDraft.split("\n").length + 1))}
                              className={cn(
                                "w-full rounded-md border bg-background px-3 py-2 text-sm",
                                "focus:outline-none focus:ring-2 focus:ring-ring",
                                "resize-y min-h-[80px]",
                                el.is_heading && "font-semibold",
                                el.is_footnote && "text-xs italic",
                              )}
                            />
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={cancelEdit}
                                disabled={savingId === el.id}
                              >
                                <X className="h-3.5 w-3.5" />
                                Cancel
                              </Button>
                              <Button
                                variant="gradient"
                                size="sm"
                                onClick={() => saveEdit(el.id)}
                                disabled={
                                  savingId === el.id ||
                                  editDraft === (el.target_text ?? el.source_text ?? "")
                                }
                              >
                                {savingId === el.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Check className="h-3.5 w-3.5" />
                                )}
                                Save
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <p
                            className={cn(
                              "text-sm whitespace-pre-wrap break-words",
                              el.is_heading && "font-semibold",
                              el.is_footnote && "text-xs italic",
                            )}
                          >
                            {el.target_text || (
                              <span className="text-muted-foreground italic">—</span>
                            )}
                          </p>
                        )}
                        {el.skip_reason && (
                          <p className="text-[11px] text-muted-foreground mt-1">
                            {el.skip_reason}
                          </p>
                        )}
                      </div>
                    </div>
                  ),
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Meta */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Job details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <Meta label="Job ID" value={<code className="text-xs">{job.id}</code>} />
            <Meta
              label="Document ID"
              value={<code className="text-xs">{job.document_id}</code>}
            />
            <Meta label="Started" value={formatDate(job.started_at)} />
            <Meta label="Finished" value={formatDate(job.finished_at)} />
            <Meta
              label="Pages / text / images"
              value={`${job.total_pages} pages · ${job.total_text} text · ${job.image_count} images`}
            />
            <Meta
              label="DOCX size"
              value={job.output_docx_size ? formatBytes(job.output_docx_size) : "—"}
            />
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className={cn("h-3 w-3", color)} />
      <span className="font-medium text-foreground">{value}</span>
      <span>{label}</span>
    </span>
  );
}

function Meta({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground uppercase tracking-wide">{label}</dt>
      <dd className="mt-1 font-medium">{value}</dd>
    </div>
  );
}
