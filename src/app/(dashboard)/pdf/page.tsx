"use client";

import { FileText, Loader2 } from "lucide-react";
import { PdfUploader } from "@/components/pdf/PdfUploader";
import { PdfJobCard } from "@/components/pdf/PdfJobCard";
import { usePdfJobs } from "@/hooks/use-data";

export default function PdfPage() {
  const { data, isLoading } = usePdfJobs(1, 50);

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-gradient-to-br from-rose-500/20 to-orange-500/20 flex items-center justify-center">
            <FileText className="h-5 w-5 text-rose-500" />
          </span>
          PDF translator
        </h1>
        <p className="text-muted-foreground mt-2">
          Translate PDFs while keeping the original layout, fonts, images, and tables
          intact. The output is a real{" "}
          <code className="text-xs bg-muted px-1.5 py-0.5 rounded">.pdf</code> you can open,
          print, or share.
        </p>
      </div>

      <PdfUploader />

      <div>
        <h2 className="text-lg font-semibold mb-4">Your PDF translations</h2>
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !data?.data.length ? (
          <div className="rounded-2xl border border-dashed py-16 text-center">
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-rose-500/15 to-orange-500/15 flex items-center justify-center mx-auto mb-4">
              <FileText className="h-6 w-6 text-rose-500" />
            </div>
            <p className="font-medium">No PDF translations yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Drop a PDF above to start your first layout-preserving translation.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.data.map((j) => (
              <PdfJobCard key={j.id} job={j} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
