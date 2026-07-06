import { CheckCircle2, Clock, Loader2, XCircle, Ban } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { JobStatus } from "@/lib/types";

const MAP: Record<
  JobStatus,
  {
    variant: "success" | "warning" | "info" | "destructive" | "secondary";
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    spin?: boolean;
  }
> = {
  QUEUED: { variant: "info", label: "Queued", icon: Clock },
  RUNNING: { variant: "warning", label: "Running", icon: Loader2, spin: true },
  COMPLETED: { variant: "success", label: "Completed", icon: CheckCircle2 },
  FAILED: { variant: "destructive", label: "Failed", icon: XCircle },
  CANCELLED: { variant: "secondary", label: "Cancelled", icon: Ban },
};

export function StatusBadge({ status }: { status: JobStatus }) {
  const item = MAP[status];
  const Icon = item.icon;
  return (
    <Badge variant={item.variant}>
      <Icon className={item.spin ? "h-3 w-3 animate-spin" : "h-3 w-3"} />
      {item.label}
    </Badge>
  );
}
