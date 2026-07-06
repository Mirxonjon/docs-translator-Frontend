"use client";

import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { StatusBadge } from "./StatusBadge";
import { labelOf } from "@/lib/languages";
import { relativeTime } from "@/lib/utils";
import type { TranslationJob } from "@/lib/types";

export function JobCard({ job }: { job: TranslationJob }) {
  return (
    <Link href={`/jobs/${job.id}`}>
      <Card className="hover:shadow-md hover:-translate-y-0.5 transition-all group">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 flex items-center justify-center shrink-0">
                <Sparkles className="h-4 w-4 text-violet-500" />
              </div>
              <div className="min-w-0">
                <p className="font-medium text-sm flex items-center gap-1.5">
                  <span>{labelOf(job.source_lang)}</span>
                  <ArrowRight className="h-3 w-3 text-muted-foreground" />
                  <span>{labelOf(job.target_lang)}</span>
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {relativeTime(job.created_at)} · model: {job.model}
                </p>
              </div>
            </div>
            <StatusBadge status={job.status} />
          </div>

          {(job.status === "RUNNING" || job.status === "QUEUED") && (
            <div>
              <Progress value={job.progress} />
              <p className="text-xs text-muted-foreground mt-1.5">
                {job.done_chunks}/{job.total_chunks} chunks · {job.progress}%
              </p>
            </div>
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
