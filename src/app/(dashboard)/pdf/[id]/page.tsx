"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Database,
  Download,
  FileText,
  Layers,
  Loader2,
  Pencil,
  RefreshCcw,
  SkipForward,
  Sparkles,
  TriangleAlert,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { PdfStatusBadge } from "@/components/pdf/PdfStatusBadge";
import { pdfApi, pdfEditApi } from "@/lib/api";
import { labelOf } from "@/lib/languages";
import { cn, formatBytes, formatDate } from "@/lib/utils";
import { usePdfBlocks, usePdfJob } from "@/hooks/use-data";

const ACTIVE = new Set(["QUEUED", "ANALYZING", "TRANSLATING", "RENDERING"]);

export default function PdfJobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const qc = useQueryClient();
  const router = useRouter();
  const { data: job, isLoading } = usePdfJob(id);
  const [previewPage, setPreviewPage] = useState(1);
  const [cancelling, setCancelling] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [openingEditor, setOpeningEditor] = useState(false);

  const blocksEnabled =
    !!job &&
    (job.status === "COMPLETED" ||
      job.status === "TRANSLATING" ||
      job.status === "RENDERING");
  const { data: blocksData, isFetching: blocksLoading } = usePdfBlocks(
    id,
    previewPage,
    blocksEnabled,
  );

  const cancel = async () => {
    if (!confirm("Cancel this PDF translation?")) return;
    setCancelling(true);
    try {
      await pdfApi.cancel(id);
      toast.success("Translation cancelled");
      qc.invalidateQueries({ queryKey: ["pdf-job", id] });
    } catch {
      toast.error("Failed to cancel");
    } finally {
      setCancelling(false);
    }
  };

  const openEditor = async () => {
    setOpeningEditor(true);
    try {
      const res = await pdfEditApi.createSession(id);
      const session = res.data;
      qc.invalidateQueries({ queryKey: ["pdf-edit-sessions", id] });
      router.push(`/pdf/${id}/edit/${session.id}`);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail ?? "Failed to open editor";
      toast.error(String(msg));
      setOpeningEditor(false);
    }
  };

  const download = async () => {
    setDownloading(true);
    try {
      const res = await pdfApi.downloadBlob(id);
      const blob = res.data as Blob;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `translation-${id}.${job?.target_lang ?? "out"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to download PDF");
    } finally {
      setDownloading(false);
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
        <p className="text-muted-foreground">PDF job not found.</p>
        <Button variant="ghost" asChild className="mt-4">
          <Link href="/pdf">
            <ArrowLeft className="h-4 w-4" /> Back to PDF translator
          </Link>
        </Button>
      </div>
    );
  }

  const isActive = ACTIVE.has(job.status);
  const processed =
    job.done_blocks + job.cached_blocks + job.skipped_blocks + job.failed_blocks;

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in">
      <Link
        href="/pdf"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> PDF translator
      </Link>

      {/* Header */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-rose-500/20 to-orange-500/20 flex items-center justify-center shrink-0">
                <FileText className="h-5 w-5 text-rose-500" />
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
              <PdfStatusBadge status={job.status} />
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
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={openEditor}
                    disabled={openingEditor}
                  >
                    {openingEditor ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Pencil className="h-3.5 w-3.5" />
                    )}
                    Open editor
                  </Button>
                  <Button
                    variant="gradient"
                    size="sm"
                    onClick={download}
                    disabled={downloading}
                  >
                    {downloading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    Download PDF
                  </Button>
                </>
              )}
            </div>
          </div>

          {(isActive || job.status === "COMPLETED") && (
            <>
              <Separator className="my-5" />
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    {processed} of {job.total_blocks} blocks · {job.total_pages} pages
                  </span>
                  <span className="font-medium">{job.progress}%</span>
                </div>
                <Progress value={job.progress} />
                <div className="flex flex-wrap gap-3 pt-2 text-xs text-muted-foreground">
                  <Stat
                    icon={Sparkles}
                    color="text-violet-500"
                    label="Translated"
                    value={job.done_blocks}
                  />
                  <Stat
                    icon={Database}
                    color="text-emerald-500"
                    label="Cached"
                    value={job.cached_blocks}
                  />
                  <Stat
                    icon={SkipForward}
                    color="text-blue-500"
                    label="Skipped"
                    value={job.skipped_blocks}
                  />
                  {job.failed_blocks > 0 && (
                    <Stat
                      icon={XCircle}
                      color="text-destructive"
                      label="Failed"
                      value={job.failed_blocks}
                    />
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
                <p className="font-mono text-xs whitespace-pre-wrap">
                  {job.error_message}
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Blocks preview */}
      {blocksEnabled && (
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
                  qc.invalidateQueries({
                    queryKey: ["pdf-blocks", id, previewPage],
                  })
                }
                aria-label="Refresh"
              >
                <RefreshCcw
                  className={cn("h-3.5 w-3.5", blocksLoading && "animate-spin")}
                />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {!blocksData || blocksData.blocks.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                {blocksLoading ? "Loading…" : "No blocks on this page yet."}
              </p>
            ) : (
              <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2">
                {blocksData.blocks.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-lg border p-3 grid grid-cols-1 md:grid-cols-2 gap-3"
                  >
                    <div>
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
                        Source
                      </div>
                      <p className="text-sm whitespace-pre-wrap break-words">
                        {b.source_text}
                      </p>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1 flex items-center gap-1.5">
                        <span>Translation</span>
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded text-[10px]",
                            b.status === "DONE" && "bg-emerald-500/15 text-emerald-600",
                            b.status === "CACHED" && "bg-blue-500/15 text-blue-600",
                            b.status === "SKIPPED" && "bg-muted text-muted-foreground",
                            b.status === "FAILED" && "bg-destructive/15 text-destructive",
                            b.status === "PENDING" && "bg-amber-500/15 text-amber-600",
                          )}
                        >
                          {b.status}
                        </span>
                      </div>
                      <p className="text-sm whitespace-pre-wrap break-words">
                        {b.target_text || (
                          <span className="text-muted-foreground italic">—</span>
                        )}
                      </p>
                      {b.skip_reason && (
                        <p className="text-[11px] text-muted-foreground mt-1">
                          {b.skip_reason}
                        </p>
                      )}
                      {b.error_message && (
                        <p className="text-[11px] text-destructive mt-1">
                          {b.error_message}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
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
              label="Total pages / blocks"
              value={`${job.total_pages} pages · ${job.total_blocks} blocks`}
            />
            <Meta
              label="Output size"
              value={
                job.output_size_bytes ? formatBytes(job.output_size_bytes) : "—"
              }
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
