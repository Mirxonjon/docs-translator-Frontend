"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useDropzone } from "react-dropzone";
import { CloudUpload, FileText, Loader2, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { pdfApi } from "@/lib/api";
import type { PdfRenderMode } from "@/lib/types";
import { cn, formatBytes } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LANGUAGES, TARGET_LANGUAGES } from "@/lib/languages";

const ACCEPT = { "application/pdf": [".pdf"] };
const MAX_BYTES = 50 * 1024 * 1024;

export function PdfUploader() {
  const qc = useQueryClient();
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [sourceLang, setSourceLang] = useState("auto");
  const [targetLang, setTargetLang] = useState("uz");
  const [renderMode, setRenderMode] = useState<PdfRenderMode>("ADAPTIVE");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<"idle" | "uploading" | "queuing">("idle");

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: ACCEPT,
    maxSize: MAX_BYTES,
    multiple: false,
    disabled: busy,
    onDrop: (files) => files[0] && setFile(files[0]),
    onDropRejected: (rejections) => {
      const err = rejections[0]?.errors[0];
      if (err?.code === "file-too-large") toast.error("PDF too large (max 50 MB)");
      else if (err?.code === "file-invalid-type") toast.error("Only .pdf files are accepted");
      else toast.error(err?.message ?? "File rejected");
    },
  });

  async function start() {
    if (!file) return;
    setBusy(true);
    setPhase("uploading");
    setProgress(0);
    try {
      const { data: doc } = await pdfApi.upload(file, setProgress);
      setPhase("queuing");
      const { data: job } = await pdfApi.createJob({
        document_id: doc.id,
        source_lang: sourceLang,
        target_lang: targetLang,
        render_mode: renderMode,
      });
      toast.success("PDF translation started");
      qc.invalidateQueries({ queryKey: ["pdf-jobs"] });
      router.push(`/pdf/${job.id}`);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string; detail?: string } } })
          ?.response?.data?.message ??
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        "PDF translation failed to start";
      toast.error(String(msg));
      setBusy(false);
      setPhase("idle");
    }
  }

  return (
    <div className="space-y-4">
      {!file && (
        <div
          {...getRootProps()}
          className={cn(
            "rounded-2xl border-2 border-dashed transition-all cursor-pointer p-10 text-center",
            isDragActive
              ? "border-rose-500 bg-rose-500/5"
              : "border-border hover:border-rose-500/50 hover:bg-accent/20",
          )}
        >
          <input {...getInputProps()} />
          <div className="flex flex-col items-center gap-3">
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-rose-500/20 to-orange-500/20 flex items-center justify-center">
              <CloudUpload className="h-6 w-6 text-rose-500" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-medium">
                {isDragActive ? "Drop the PDF here" : "Drag and drop a PDF"}
              </p>
              <p className="text-xs text-muted-foreground">
                Kichik PDF'lar uchun (kitoblar emas) · max{" "}
                {formatBytes(MAX_BYTES, 0)}
              </p>
            </div>
          </div>
        </div>
      )}

      {file && (
        <div className="rounded-2xl border bg-card p-5 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-rose-500/20 to-orange-500/20 flex items-center justify-center shrink-0">
                <FileText className="h-5 w-5 text-rose-500" />
              </div>
              <div className="min-w-0">
                <p className="font-medium text-sm truncate">{file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatBytes(file.size)}
                </p>
              </div>
            </div>
            {!busy && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setFile(null)}
                aria-label="Remove file"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>From</Label>
              <Select value={sourceLang} onValueChange={setSourceLang} disabled={busy}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((l) => (
                    <SelectItem key={l.code} value={l.code}>
                      {l.flag} {l.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>To</Label>
              <Select value={targetLang} onValueChange={setTargetLang} disabled={busy}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TARGET_LANGUAGES.map((l) => (
                    <SelectItem key={l.code} value={l.code}>
                      {l.flag} {l.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Tarjima rejimi</Label>
            <Select
              value={renderMode}
              onValueChange={(v) => setRenderMode(v as PdfRenderMode)}
              disabled={busy}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ADAPTIVE">
                  Avtomatik (har blok alohida)
                </SelectItem>
                <SelectItem value="GROUPED">
                  Vizual ierarxiyani saqlash
                </SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {renderMode === "ADAPTIVE"
                ? "Har bir paragraf o'z bbox'iga moslashadi. Tezroq, lekin matn o'lchamlari turli bo'lishi mumkin."
                : "Bir xil tipdagi matnlar (sarlavhalar / asosiy matn / kichik yozuvlar) bir xil o'lchamda chiqadi."}
            </p>
          </div>

          {busy && (
            <div className="space-y-2">
              <Progress value={phase === "uploading" ? progress : 100} />
              <p className="text-xs text-muted-foreground">
                {phase === "uploading"
                  ? `Uploading… ${progress}%`
                  : "Queuing translation job…"}
              </p>
            </div>
          )}

          <Button
            type="button"
            variant="gradient"
            className="w-full"
            disabled={busy}
            onClick={start}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Translate PDF
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
