import {
  Ban,
  CheckCircle2,
  Clock,
  FileSearch,
  Hammer,
  Languages,
  Loader2,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { BookJobStatus } from "@/lib/types";

const MAP: Record<
  BookJobStatus,
  {
    variant: "success" | "warning" | "info" | "destructive" | "secondary";
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  QUEUED: { variant: "info", label: "Queued", icon: Clock },
  ANALYZING: { variant: "warning", label: "Analyzing", icon: FileSearch },
  TRANSLATING: { variant: "warning", label: "Translating", icon: Languages },
  BUILDING: { variant: "warning", label: "Building DOCX", icon: Hammer },
  COMPLETED: { variant: "success", label: "Completed", icon: CheckCircle2 },
  FAILED: { variant: "destructive", label: "Failed", icon: XCircle },
  CANCELLED: { variant: "secondary", label: "Cancelled", icon: Ban },
};

const ANIMATED: Set<BookJobStatus> = new Set([
  "QUEUED",
  "ANALYZING",
  "TRANSLATING",
  "BUILDING",
]);

export function BookStatusBadge({ status }: { status: BookJobStatus }) {
  const item = MAP[status];
  const Icon = ANIMATED.has(status) ? Loader2 : item.icon;
  return (
    <Badge variant={item.variant}>
      <Icon className={ANIMATED.has(status) ? "h-3 w-3 animate-spin" : "h-3 w-3"} />
      {item.label}
    </Badge>
  );
}
