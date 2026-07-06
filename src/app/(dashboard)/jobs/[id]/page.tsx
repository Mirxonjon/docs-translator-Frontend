"use client";

import { use, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  ChevronDown,
  Copy,
  Download,
  FileCode,
  FileText,
  FileType,
  Loader2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/translation/StatusBadge";
import { jobsApi } from "@/lib/api";
import { labelOf } from "@/lib/languages";
import { formatDate } from "@/lib/utils";
import { useJob, useJobResult } from "@/hooks/use-data";

type DownloadFmt = "txt" | "md" | "docx";

export default function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const qc = useQueryClient();
  const { data: job, isLoading } = useJob(id);
  const { data: result } = useJobResult(id, job?.status === "COMPLETED");
  const [cancelling, setCancelling] = useState(false);
  const [downloadingFmt, setDownloadingFmt] = useState<DownloadFmt | null>(null);

  const cancel = async () => {
    if (!confirm("Cancel this translation?")) return;
    setCancelling(true);
    try {
      await jobsApi.cancel(id);
      toast.success("Translation cancelled");
      qc.invalidateQueries({ queryKey: ["job", id] });
    } catch {
      toast.error("Failed to cancel");
    } finally {
      setCancelling(false);
    }
  };

  const copyText = () => {
    if (!result?.text) return;
    navigator.clipboard.writeText(result.text);
    toast.success("Copied to clipboard");
  };

  const download = async (fmt: DownloadFmt) => {
    setDownloadingFmt(fmt);
    try {
      const res = await jobsApi.downloadBlob(id, fmt);
      const blob = res.data as Blob;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `translation-${id}.${fmt}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(`Failed to download ${fmt.toUpperCase()}`);
    } finally {
      setDownloadingFmt(null);
    }
  };

  const FORMATS: Array<{
    key: DownloadFmt;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: "docx", label: "Word (.docx)", desc: "Microsoft Word document", icon: FileType },
    { key: "txt", label: "Plain text (.txt)", desc: "UTF-8 plain text", icon: FileText },
    { key: "md", label: "Markdown (.md)", desc: "Markdown formatted", icon: FileCode },
  ];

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
        <p className="text-muted-foreground">Job not found.</p>
        <Button variant="ghost" asChild className="mt-4">
          <Link href="/jobs">
            <ArrowLeft className="h-4 w-4" /> Back to jobs
          </Link>
        </Button>
      </div>
    );
  }

  const isActive = job.status === "QUEUED" || job.status === "RUNNING";

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in">
      {/* Back */}
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> All translations
      </Link>

      {/* Header */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 flex items-center justify-center shrink-0">
                <Sparkles className="h-5 w-5 text-violet-500" />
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
              <StatusBadge status={job.status} />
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
            </div>
          </div>

          {/* Progress */}
          {(isActive || job.status === "COMPLETED") && (
            <>
              <Separator className="my-5" />
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    {job.done_chunks} of {job.total_chunks} chunks
                  </span>
                  <span className="font-medium">{job.progress}%</span>
                </div>
                <Progress value={job.progress} />
              </div>
            </>
          )}

          {/* Error */}
          {job.status === "FAILED" && job.error_message && (
            <>
              <Separator className="my-5" />
              <div className="rounded-lg bg-destructive/10 text-destructive p-4 text-sm">
                <p className="font-medium mb-1">Translation failed</p>
                <p className="font-mono text-xs whitespace-pre-wrap">{job.error_message}</p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Result */}
      {job.status === "COMPLETED" && result && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Translation result</CardTitle>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={copyText}>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="gradient" size="sm" disabled={!!downloadingFmt}>
                    {downloadingFmt ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    Download
                    <ChevronDown className="h-3 w-3 opacity-70" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  {FORMATS.map(({ key, label, desc, icon: Icon }) => (
                    <DropdownMenuItem
                      key={key}
                      onClick={() => download(key)}
                      disabled={!!downloadingFmt}
                      className="flex items-start gap-3 py-2.5"
                    >
                      <Icon className="h-4 w-4 mt-0.5 text-violet-500" />
                      <div className="flex-1">
                        <div className="text-sm font-medium">{label}</div>
                        <div className="text-xs text-muted-foreground">{desc}</div>
                      </div>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg bg-muted/30 p-5 max-h-[600px] overflow-y-auto">
              <pre className="text-sm whitespace-pre-wrap font-sans leading-relaxed">
                {result.text}
              </pre>
            </div>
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
            <Meta label="Document ID" value={<code className="text-xs">{job.document_id}</code>} />
            <Meta label="Started" value={formatDate(job.started_at)} />
            <Meta label="Finished" value={formatDate(job.finished_at)} />
            <Meta label="Total chunks" value={String(job.total_chunks)} />
            <Meta label="Cost" value={job.cost_usd ? `$${job.cost_usd}` : "Free (local Claude)"} />
          </dl>
        </CardContent>
      </Card>
    </div>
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
