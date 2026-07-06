"use client";

import { useState } from "react";
import { Loader2, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { documentsApi } from "@/lib/api";
import type { DocumentItem } from "@/lib/types";
import { formatBytes, relativeTime } from "@/lib/utils";
import { FileTypeIcon } from "./FileTypeIcon";

interface Props {
  doc: DocumentItem;
  onTranslate: (doc: DocumentItem) => void;
}

export function DocumentCard({ doc, onTranslate }: Props) {
  const qc = useQueryClient();
  const [deleting, setDeleting] = useState(false);

  const remove = async () => {
    if (!confirm(`Delete "${doc.original_name}"?`)) return;
    setDeleting(true);
    try {
      await documentsApi.delete(doc.id);
      qc.invalidateQueries({ queryKey: ["documents"] });
      toast.success("Document deleted");
    } catch {
      toast.error("Failed to delete");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card className="group hover:shadow-md transition-all hover:-translate-y-0.5">
      <CardContent className="p-5">
        <div className="flex items-start gap-3 mb-4">
          <FileTypeIcon type={doc.file_type} />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-sm truncate" title={doc.original_name}>
              {doc.original_name}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {formatBytes(doc.size_bytes)} · {relativeTime(doc.created_at)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <Badge variant="outline">{doc.file_type}</Badge>
          {doc.status === "PARSED" && doc.char_count != null && (
            <Badge variant="secondary">{doc.char_count.toLocaleString()} chars</Badge>
          )}
          {doc.page_count != null && (
            <Badge variant="secondary">{doc.page_count} pages</Badge>
          )}
          {doc.status === "FAILED" && <Badge variant="destructive">Parse failed</Badge>}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="gradient"
            size="sm"
            className="flex-1"
            disabled={doc.status === "FAILED"}
            onClick={() => onTranslate(doc)}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Translate
          </Button>
          <Button variant="ghost" size="icon" onClick={remove} disabled={deleting}>
            {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
