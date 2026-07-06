"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, ImageIcon, Layers } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BookStatusBadge } from "./BookStatusBadge";
import { labelOf } from "@/lib/languages";
import { relativeTime } from "@/lib/utils";
import type { BookJob } from "@/lib/types";

const ACTIVE = new Set(["QUEUED", "ANALYZING", "TRANSLATING", "BUILDING"]);

export function BookJobCard({ job }: { job: BookJob }) {
  const isActive = ACTIVE.has(job.status);
  return (
    <Link href={`/book/${job.id}`}>
      <Card className="hover:shadow-md hover:-translate-y-0.5 transition-all group">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-indigo-500/20 to-sky-500/20 flex items-center justify-center shrink-0">
                <BookOpen className="h-4 w-4 text-indigo-500" />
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
                  {job.image_count > 0 && (
                    <>
                      <span>·</span>
                      <ImageIcon className="h-3 w-3" />
                      <span>{job.image_count}</span>
                    </>
                  )}
                </p>
              </div>
            </div>
            <BookStatusBadge status={job.status} />
          </div>

          {isActive && (
            <div>
              <Progress value={job.progress} />
              <p className="text-xs text-muted-foreground mt-1.5">
                {job.done_text + job.cached_text + job.skipped_text}/{job.total_text}{" "}
                text · {job.progress}%
              </p>
            </div>
          )}

          {job.status === "COMPLETED" && (
            <p className="text-xs text-muted-foreground">
              {job.done_text} translated · {job.cached_text} cached ·{" "}
              {job.image_count} images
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
