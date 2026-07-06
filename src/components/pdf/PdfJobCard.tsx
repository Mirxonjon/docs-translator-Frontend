"use client";

import Link from "next/link";
import { ArrowRight, FileText, Layers } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PdfStatusBadge } from "./PdfStatusBadge";
import { labelOf } from "@/lib/languages";
import { relativeTime } from "@/lib/utils";
import type { PdfJob } from "@/lib/types";

const ACTIVE = new Set(["QUEUED", "ANALYZING", "TRANSLATING", "RENDERING"]);

export function PdfJobCard({ job }: { job: PdfJob }) {
  const isActive = ACTIVE.has(job.status);
  return (
    <Link href={`/pdf/${job.id}`}>
      <Card className="hover:shadow-md hover:-translate-y-0.5 transition-all group">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-rose-500/20 to-orange-500/20 flex items-center justify-center shrink-0">
                <FileText className="h-4 w-4 text-rose-500" />
              </div>
              <div className="min-w-0">
                <p className="font-medium text-sm flex items-center gap-1.5">
                  <span>{labelOf(job.source_lang)}</span>
                  <ArrowRight className="h-3 w-3 text-muted-foreground" />
                  <span>{labelOf(job.target_lang)}</span>
                </p>
                <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5">
                  <span>{relativeTime(job.created_at)}</span>
                  <span>·</span>
                  <Layers className="h-3 w-3" />
                  <span>{job.total_pages} pages</span>
                </p>
              </div>
            </div>
            <PdfStatusBadge status={job.status} />
          </div>

          {isActive && (
            <div>
              <Progress value={job.progress} />
              <p className="text-xs text-muted-foreground mt-1.5">
                {job.done_blocks + job.cached_blocks + job.skipped_blocks}/
                {job.total_blocks} blocks · {job.progress}%
              </p>
            </div>
          )}

          {job.status === "COMPLETED" && (
            <p className="text-xs text-muted-foreground">
              {job.done_blocks} translated · {job.cached_blocks} cached ·{" "}
              {job.skipped_blocks} skipped
            </p>
          )}

          {job.status === "FAILED" && job.error_message && (
            <p className="text-xs text-destructive truncate" title={job.error_message}>
              {job.error_message}
            </p>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
