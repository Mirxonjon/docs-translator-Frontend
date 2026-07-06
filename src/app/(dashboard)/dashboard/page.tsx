"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/translation/StatusBadge";
import { useDocuments, useHealth, useJobs } from "@/hooks/use-data";
import { useAuth } from "@/hooks/use-auth";
import { labelOf } from "@/lib/languages";
import { relativeTime } from "@/lib/utils";

export default function DashboardPage() {
  const { user } = useAuth();
  const docs = useDocuments(1, 100);
  const jobs = useJobs(1, 100);
  const health = useHealth();

  const totalDocs = docs.data?.meta.total ?? 0;
  const totalJobs = jobs.data?.meta.total ?? 0;
  const completed = jobs.data?.data.filter((j) => j.status === "COMPLETED").length ?? 0;
  const failed = jobs.data?.data.filter((j) => j.status === "FAILED").length ?? 0;
  const recentJobs = jobs.data?.data.slice(0, 5) ?? [];

  const stats = [
    {
      label: "Documents",
      value: totalDocs,
      icon: FileText,
      tint: "from-violet-500/20 to-violet-500/5 text-violet-500",
    },
    {
      label: "Translations",
      value: totalJobs,
      icon: Sparkles,
      tint: "from-fuchsia-500/20 to-fuchsia-500/5 text-fuchsia-500",
    },
    {
      label: "Completed",
      value: completed,
      icon: CheckCircle2,
      tint: "from-emerald-500/20 to-emerald-500/5 text-emerald-500",
    },
    {
      label: "Failed",
      value: failed,
      icon: XCircle,
      tint: "from-rose-500/20 to-rose-500/5 text-rose-500",
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-fade-in">
      {/* Welcome */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Welcome back, <span className="gradient-text">{user?.full_name || user?.email.split("@")[0]}</span>
          </h1>
          <p className="text-muted-foreground mt-1">
            Here&apos;s an overview of your translation activity.
          </p>
        </div>
        <Button variant="gradient" asChild size="lg">
          <Link href="/documents">
            <FileText className="h-4 w-4" />
            Upload document
          </Link>
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(({ label, value, icon: Icon, tint }) => (
          <Card key={label} className="overflow-hidden">
            <CardContent className="p-5">
              <div
                className={`h-10 w-10 rounded-lg bg-gradient-to-br ${tint} flex items-center justify-center mb-3`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="text-3xl font-bold">{value}</div>
              <div className="text-sm text-muted-foreground">{label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent jobs + system status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent translations</CardTitle>
              <CardDescription>Your last 5 translation jobs</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/jobs">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-0">
            {jobs.isLoading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : recentJobs.length === 0 ? (
              <div className="text-center py-10 text-sm text-muted-foreground">
                No translations yet.{" "}
                <Link href="/documents" className="text-primary hover:underline">
                  Upload a document
                </Link>{" "}
                to get started.
              </div>
            ) : (
              <div className="divide-y">
                {recentJobs.map((j) => (
                  <Link
                    key={j.id}
                    href={`/jobs/${j.id}`}
                    className="flex items-center justify-between gap-4 py-3 hover:bg-accent/30 -mx-2 px-2 rounded-md transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-md bg-gradient-to-br from-violet-500/15 to-fuchsia-500/15 flex items-center justify-center shrink-0">
                        <Sparkles className="h-4 w-4 text-violet-500" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {labelOf(j.source_lang)} → {labelOf(j.target_lang)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {relativeTime(j.created_at)}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={j.status} />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>System status</CardTitle>
            <CardDescription>Backend health</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <StatusRow name="API" value={health.data?.app} />
            <StatusRow name="PostgreSQL" value={health.data?.postgres} />
            <StatusRow name="Redis" value={health.data?.redis} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatusRow({ name, value }: { name: string; value?: string }) {
  const ok = value === "ok";
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">{name}</span>
      <span
        className={`inline-flex items-center gap-1.5 ${
          ok ? "text-emerald-500" : "text-rose-500"
        }`}
      >
        <span
          className={`h-2 w-2 rounded-full ${ok ? "bg-emerald-500 animate-pulse" : "bg-rose-500"}`}
        />
        {value ?? "unknown"}
      </span>
    </div>
  );
}
