import {
  Ban,
  CheckCircle2,
  Clock,
  FileSearch,
  Languages,
  Loader2,
  Printer,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { PdfJobStatus } from "@/lib/types";

const MAP: Record<
  PdfJobStatus,
  {
    variant: "success" | "warning" | "info" | "destructive" | "secondary";
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    spin?: boolean;
  }
> = {
  QUEUED: { variant: "info", label: "Queued", icon: Clock },
  ANALYZING: {
    variant: "warning",
    label: "Analyzing",
    icon: FileSearch,
    spin: false,
  },
  TRANSLATING: {
    variant: "warning",
    label: "Translating",
    icon: Languages,
    spin: false,
  },
  RENDERING: {
    variant: "warning",
    label: "Rendering",
    icon: Printer,
    spin: false,
  },
  COMPLETED: { variant: "success", label: "Completed", icon: CheckCircle2 },
  FAILED: { variant: "destructive", label: "Failed", icon: XCircle },
  CANCELLED: { variant: "secondary", label: "Cancelled", icon: Ban },
};

const ANIMATED: Set<PdfJobStatus> = new Set([
  "QUEUED",
  "ANALYZING",
  "TRANSLATING",
  "RENDERING",
]);

export function PdfStatusBadge({ status }: { status: PdfJobStatus }) {
  const item = MAP[status];
  const Icon = ANIMATED.has(status) ? Loader2 : item.icon;
  return (
    <Badge variant={item.variant}>
      <Icon
        className={
          ANIMATED.has(status)
            ? "h-3 w-3 animate-spin"
            : "h-3 w-3"
        }
      />
      {item.label}
    </Badge>
  );
}
