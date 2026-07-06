"use client";

import { useState } from "react";
import { FileText, Loader2 } from "lucide-react";
import { FileUploader } from "@/components/documents/FileUploader";
import { DocumentCard } from "@/components/documents/DocumentCard";
import { NewJobDialog } from "@/components/translation/NewJobDialog";
import { useDocuments } from "@/hooks/use-data";
import type { DocumentItem } from "@/lib/types";

export default function DocumentsPage() {
  const { data, isLoading } = useDocuments(1, 50);
  const [selected, setSelected] = useState<DocumentItem | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const onTranslate = (doc: DocumentItem) => {
    setSelected(doc);
    setDialogOpen(true);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Documents</h1>
        <p className="text-muted-foreground mt-1">
          Upload documents and translate them into any language.
        </p>
      </div>

      <FileUploader />

      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Your documents</h2>
          {data && <span className="text-sm text-muted-foreground">{data.meta.total} total</span>}
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !data?.data.length ? (
          <div className="rounded-2xl border border-dashed py-16 text-center">
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-violet-500/15 to-fuchsia-500/15 flex items-center justify-center mx-auto mb-4">
              <FileText className="h-6 w-6 text-violet-500" />
            </div>
            <p className="font-medium">No documents yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Drag a file above to get started.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.data.map((d) => (
              <DocumentCard key={d.id} doc={d} onTranslate={onTranslate} />
            ))}
          </div>
        )}
      </div>

      <NewJobDialog open={dialogOpen} onOpenChange={setDialogOpen} document={selected} />
    </div>
  );
}
