import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  href,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon: LucideIcon;
  tone?: "default" | "success" | "warning" | "danger" | "brand";
  href?: string;
}) {
  const toneCls = {
    default: "text-slate-500 bg-slate-100",
    success: "text-emerald-600 bg-emerald-50",
    warning: "text-amber-600 bg-amber-50",
    danger: "text-red-600 bg-red-50",
    brand: "text-brand bg-brand-soft",
  }[tone];
  const body = (
    <div className={cn("group h-full rounded-xl border bg-card p-4 shadow-card transition-all", href && "hover:-translate-y-px hover:shadow-elevated")}>
      <div className="flex items-center justify-between">
        <span className="text-[12.5px] font-medium text-muted-foreground">{label}</span>
        <span className={cn("flex size-7 items-center justify-center rounded-lg", toneCls)}>
          <Icon className="size-3.5" />
        </span>
      </div>
      <div className="mt-3 text-[22px] font-semibold tracking-tight tabular">{value}</div>
      {hint && <div className="mt-1 text-[12px] text-muted-foreground">{hint}</div>}
    </div>
  );
  return href ? <Link href={href} className="block h-full">{body}</Link> : body;
}
