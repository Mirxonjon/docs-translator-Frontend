"use client";

import Link from "next/link";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { JobCard } from "@/components/translation/JobCard";
import { useJobs } from "@/hooks/use-data";

export default function JobsPage() {
  const { data, isLoading } = useJobs(1, 50);

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Translations</h1>
          <p className="text-muted-foreground mt-1">
            All your translation jobs with live progress updates.
          </p>
        </div>
        <Button variant="gradient" asChild>
          <Link href="/documents">
            <Sparkles className="h-4 w-4" />
            New translation
          </Link>
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !data?.data.length ? (
        <div className="rounded-2xl border border-dashed py-16 text-center">
          <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-violet-500/15 to-fuchsia-500/15 flex items-center justify-center mx-auto mb-4">
            <Sparkles className="h-6 w-6 text-violet-500" />
          </div>
          <p className="font-medium">No translations yet</p>
          <p className="text-sm text-muted-foreground mt-1">
            <Link href="/documents" className="text-primary hover:underline">
              Upload a document
            </Link>{" "}
            and start your first translation.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.data.map((j) => (
            <JobCard key={j.id} job={j} />
          ))}
        </div>
      )}
    </div>
  );
}
