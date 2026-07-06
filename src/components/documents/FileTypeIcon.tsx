import { FileCode, FileText, FileType, FileType2 } from "lucide-react";
import type { DocumentType } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAP: Record<
  DocumentType,
  { Icon: React.ComponentType<{ className?: string }>; tint: string }
> = {
  PDF: { Icon: FileText, tint: "bg-rose-500/15 text-rose-500" },
  DOCX: { Icon: FileType, tint: "bg-sky-500/15 text-sky-500" },
  TXT: { Icon: FileType2, tint: "bg-slate-500/15 text-slate-500" },
  MD: { Icon: FileCode, tint: "bg-emerald-500/15 text-emerald-500" },
};

export function FileTypeIcon({
  type,
  size = "md",
}: {
  type: DocumentType;
  size?: "sm" | "md" | "lg";
}) {
  const { Icon, tint } = MAP[type];
  const sizes = { sm: "h-8 w-8", md: "h-10 w-10", lg: "h-12 w-12" } as const;
  const iconSizes = { sm: "h-4 w-4", md: "h-5 w-5", lg: "h-6 w-6" } as const;
  return (
    <div className={cn("rounded-lg flex items-center justify-center shrink-0", tint, sizes[size])}>
      <Icon className={iconSizes[size]} />
    </div>
  );
}
