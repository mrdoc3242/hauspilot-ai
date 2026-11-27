"use client";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { useI18n } from "@/i18n/client";
import { AlertTriangle, ArrowDown, ArrowUp, Minus } from "lucide-react";

const VARIANTS = {
  apartment: { vacant: "warning", occupied: "success", reserved: "info", renovation: "muted" },
  lease: { draft: "muted", active: "success", terminated: "warning", expired: "muted" },
  payment: { paid: "success", pending: "info", overdue: "danger", partially_paid: "warning" },
  maintenance: { new: "info", waiting_review: "violet", assigned: "warning", in_progress: "warning", completed: "success", cancelled: "muted" },
  priority: { low: "muted", medium: "info", high: "warning", emergency: "danger" },
  task: { open: "info", in_progress: "warning", done: "success" },
  message: { draft: "muted", sent: "success", failed: "danger", received: "info" },
  subscription: { free: "muted", trialing: "info", active: "success", past_due: "danger", canceled: "muted", incomplete: "warning", incomplete_expired: "muted", unpaid: "danger", paused: "muted" },
  match: { unmatched: "muted", suggested: "info", matched: "success", ignored: "muted" },
} as const satisfies Record<string, Record<string, BadgeVariant>>;

export type StatusKind = keyof typeof VARIANTS;

export function StatusBadge({ kind, value, className }: { kind: StatusKind; value: string; className?: string }) {
  const { t } = useI18n();
  const labels: Record<StatusKind, Record<string, string>> = {
    apartment: t.apartments.statuses,
    lease: t.contracts.statuses,
    payment: t.payments.statuses,
    maintenance: t.maintenance.statuses,
    priority: { ...t.maintenance.priorities },
    task: t.tasks.statuses,
    message: t.messages.statuses,
    subscription: t.billing.statuses,
    match: { unmatched: t.payments.unmatched, suggested: t.payments.suggested, matched: t.payments.matched, ignored: t.payments.ignored },
  };
  const variant = (VARIANTS[kind] as Record<string, BadgeVariant>)[value] ?? "secondary";
  if (kind === "priority") {
    const Icon = value === "emergency" ? AlertTriangle : value === "high" ? ArrowUp : value === "low" ? ArrowDown : Minus;
    return (
      <Badge variant={variant} className={className}>
        <Icon />
        {labels[kind][value] ?? value}
      </Badge>
    );
  }
  return (
    <Badge variant={variant} dot className={className}>
      {labels[kind][value] ?? value}
    </Badge>
  );
}
