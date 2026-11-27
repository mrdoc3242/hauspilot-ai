import type { Metadata } from "next";
import Link from "next/link";
import { AlarmClock, Bell, CalendarClock, HardHat, Info, Receipt, Wrench } from "lucide-react";
import { pageContext } from "@/lib/session";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Card } from "@/components/ui/card";
import { cn, relativeTime } from "@/lib/utils";
import { MarkAllReadButton, MarkReadOnOpen } from "./notifications-client";

export const metadata: Metadata = { title: "Benachrichtigungen" };

const ICONS = { lease_expiring: CalendarClock, rent_overdue: Receipt, maintenance_new: Wrench, maintenance_unassigned: HardHat, task_due: AlarmClock, system: Info } as const;

export default async function NotificationsPage() {
  const { supabase, user, t, locale } = await pageContext();
  const { data } = await supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200);
  const items = data ?? [];
  const unread = items.filter((n) => !n.read_at).length;
  return (
    <>
      <PageHeader title={t.notifications.title} description={t.notifications.subtitle} actions={unread ? <MarkAllReadButton /> : undefined} />
      <Card className="p-0">
        {!items.length ? (
          <EmptyState icon={Bell} title={t.notifications.empty} description={t.notifications.emptyBody} />
        ) : (
          <ul className="divide-y">
            {items.map((n) => {
              const Icon = ICONS[n.type as keyof typeof ICONS] ?? Info;
              return (
                <li key={n.id}>
                  <MarkReadOnOpen id={n.id} unread={!n.read_at}>
                    <Link href={n.link ?? "/notifications"} className={cn("flex items-start gap-3 px-4 py-3.5 transition hover:bg-subtle", !n.read_at && "bg-brand-soft/40")}>
                      <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg", n.type === "rent_overdue" ? "bg-red-50 text-red-600" : n.type.startsWith("maintenance") ? "bg-amber-50 text-amber-700" : "bg-subtle text-muted-foreground")}>
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn("block text-[13.5px]", !n.read_at && "font-semibold")}>{n.title}</span>
                        {n.body && <span className="block text-[13px] text-muted-foreground">{n.body}</span>}
                      </span>
                      <span className="shrink-0 text-[12px] text-muted-foreground">{relativeTime(n.created_at, locale)}</span>
                      {!n.read_at && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" aria-label="unread" />}
                    </Link>
                  </MarkReadOnOpen>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
