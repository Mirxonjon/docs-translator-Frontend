"use client";

import { BookOpen, Loader2 } from "lucide-react";
import { BookUploader } from "@/components/book/BookUploader";
import { BookJobCard } from "@/components/book/BookJobCard";
import { useBookJobs } from "@/hooks/use-data";

export default function BookPage() {
  const { data, isLoading } = useBookJobs(1, 50);

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500/20 to-sky-500/20 flex items-center justify-center">
            <BookOpen className="h-5 w-5 text-indigo-500" />
          </span>
          Book translator
        </h1>
        <p className="text-muted-foreground mt-2">
          Katta PDF kitoblarni (100–1000+ bet) tarjima qiling. Matn qayta oqadi,
          ust-ma-ust tushmaydi; rasmlar, diagrammalar va jadvallar o'z o'rnida saqlanadi.
          Natija — tahrirlash mumkin bo'lgan{" "}
          <code className="text-xs bg-muted px-1.5 py-0.5 rounded">.docx</code>; xohlasangiz
          PDF, TXT yoki Markdown ko'rinishida ham yuklab olasiz.
        </p>
      </div>

      <BookUploader />

      <div>
        <h2 className="text-lg font-semibold mb-4">Your book translations</h2>
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !data?.data.length ? (
          <div className="rounded-2xl border border-dashed py-16 text-center">
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-indigo-500/15 to-sky-500/15 flex items-center justify-center mx-auto mb-4">
              <BookOpen className="h-6 w-6 text-indigo-500" />
            </div>
            <p className="font-medium">No book translations yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Drop a PDF book above to start your first translation.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.data.map((j) => (
              <BookJobCard key={j.id} job={j} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
