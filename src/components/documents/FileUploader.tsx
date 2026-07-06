"use client";

import { useState } from "react";
import { useDropzone } from "react-dropzone";
import { CloudUpload, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { documentsApi } from "@/lib/api";
import { cn, formatBytes } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";

const ACCEPT = {
  "application/pdf": [".pdf"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "text/plain": [".txt"],
  "text/markdown": [".md"],
};

export function FileUploader({ onUploaded }: { onUploaded?: () => void }) {
  const qc = useQueryClient();
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [fileName, setFileName] = useState<string | null>(null);

  const upload = async (file: File) => {
    setUploading(true);
    setProgress(0);
    setFileName(file.name);
    try {
      await documentsApi.upload(file, setProgress);
      toast.success(`${file.name} uploaded`);
      qc.invalidateQueries({ queryKey: ["documents"] });
      onUploaded?.();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? "Upload failed";
      toast.error(msg);
    } finally {
      setUploading(false);
      setTimeout(() => {
        setProgress(0);
        setFileName(null);
      }, 1500);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: ACCEPT,
    maxSize: 50 * 1024 * 1024,
    multiple: false,
    disabled: uploading,
    onDrop: (files) => files[0] && upload(files[0]),
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "relative rounded-2xl border-2 border-dashed transition-all cursor-pointer p-10 text-center",
        isDragActive
          ? "border-violet-500 bg-violet-500/5"
          : "border-border hover:border-violet-500/50 hover:bg-accent/20",
        uploading && "pointer-events-none opacity-90",
      )}
    >
      <input {...getInputProps()} />

      <div className="flex flex-col items-center gap-3">
        <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 flex items-center justify-center">
          {uploading ? (
            <Loader2 className="h-6 w-6 text-violet-500 animate-spin" />
          ) : (
            <CloudUpload className="h-6 w-6 text-violet-500" />
          )}
        </div>
        <div className="space-y-1">
          <p className="text-base font-medium">
            {uploading
              ? `Uploading ${fileName}…`
              : isDragActive
                ? "Drop the file here"
                : "Drag and drop a document"}
          </p>
          <p className="text-xs text-muted-foreground">
            PDF, DOCX, TXT or Markdown · max {formatBytes(50 * 1024 * 1024, 0)}
          </p>
        </div>
        {uploading && (
          <div className="w-full max-w-xs mt-2">
            <Progress value={progress} />
            <p className="text-xs text-muted-foreground mt-1.5">{progress}%</p>
          </div>
        )}
      </div>
    </div>
  );
}
