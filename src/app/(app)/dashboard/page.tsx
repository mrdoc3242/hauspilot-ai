import Link from "next/link";
import type { Metadata } from "next";
import { AlertCircle, ArrowRight, Building2, CalendarClock, DoorClosed, DoorOpen, Euro, Home, Plus, Wallet, Wrench } from "lucide-react";
import { pageContext } from "@/lib/session";
import { getDashboardData } from "@/lib/dashboard";
import { integrations } from "@/lib/env";
import { PageHeader } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { StatusBadge } from "@/components/app/status-badge";
import { EmptyState } from "@/components/app/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PropertyDialog } from "@/components/forms/property-dialog";
import { IncomeChart, MaintenanceChart, OccupancyChart, PaymentHistoryChart } from "@/components/charts/dashboard-charts";
import { formatCurrency, formatDate, relativeTime, toNumber } from "@/lib/utils";
import { fmt } from "@/i18n";
import { InsightsCard } from "./insights-card";
import type { Insight } from "@/server/insights";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { supabase, t, locale, profile } = await pageContext();
  const d = await getDashboardData(supabase);
  const s = d.stats;
  const firstName = (profile?.full_name ?? "").split(" ")[0] || "";
  const days = (date: string) => Math.round((new Date(date + "T00:00:00").getTime() - new Date(new Date().toDateString()).getTime()) / 86400000);

  if (s.properties === 0) {
    return (
      <>
        <PageHeader title={fmt(t.dashboard.greeting, { name: firstName }).replace(/,\s*$/, "")} description={t.dashboard.subtitle} />
        <Card className="bg-grid">
          <EmptyState icon={Home} title={t.dashboard.emptyTitle} description={t.dashboard.emptyBody} action={<PropertyDialog trigger={<Button variant="brand" size="lg"><Plus /> {t.dashboard.emptyCta}</Button>} />} />
        </Card>
      </>
    );
  }

  // Deterministic hints derived from the same figures (shown when AI is off or not yet generated).
  const de = locale === "de";
  const rule: Insight[] = [];
  if (s.vacant > 0) rule.push({ tone: "warning", title: de ? `${s.vacant} Wohnung(en) leer` : `${s.vacant} vacant apartment(s)`, detail: de ? `Belegungsquote aktuell ${s.occupancyRate} %. Jede leere Wohnung reduziert Ihre Soll-Miete.` : `Current occupancy is ${s.occupancyRate}%.` });
  else rule.push({ tone: "positive", title: de ? "Vollvermietung" : "Fully let", detail: de ? "Alle Wohnungen sind aktuell vermietet." : "All apartments are currently let." });
  if (s.outstanding > 0) rule.push({ tone: "warning", title: de ? `${formatCurrency(s.outstanding, locale)} offen` : `${formatCurrency(s.outstanding, locale)} outstanding`, detail: de ? `${s.overdueCount} Zahlung(en) überfällig oder nur teilweise bezahlt.` : `${s.overdueCount} payment(s) overdue or partially paid.` });
  if (d.expiring.length > 0) rule.push({ tone: "neutral", title: de ? `${d.expiring.length} Vertrag/Verträge laufen bald aus` : `${d.expiring.length} lease(s) expiring soon`, detail: de ? "Planen Sie rechtzeitig Verlängerung oder Nachvermietung." : "Plan renewals or re-letting in time." });
  if (s.openMaintenance > 0) rule.push({ tone: "neutral", title: de ? `${s.openMaintenance} offene Reparatur(en)` : `${s.openMaintenance} open maintenance request(s)`, detail: de ? "Prüfen Sie nicht zugewiesene Tickets im Kanban-Board." : "Check unassigned tickets on the board." });

  return (
    <>
      <PageHeader title={firstName ? fmt(t.dashboard.greeting, { name: firstName }) : t.dashboard.title} description={t.dashboard.subtitle} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <StatCard label={t.dashboard.totalProperties} value={s.properties} icon={Building2} href="/properties" />
        <StatCard label={t.dashboard.totalApartments} value={s.apartments} icon={DoorClosed} href="/properties" />
        <StatCard label={t.dashboard.occupied} value={s.occupied} icon={Home} tone="success" hint={fmt(t.dashboard.occupancyRate, { rate: s.occupancyRate })} />
        <StatCard label={t.dashboard.vacant} value={s.vacant} icon={DoorOpen} tone={s.vacant ? "warning" : "default"} />
        <StatCard label={t.dashboard.monthlyIncome} value={formatCurrency(s.rentRoll, locale, { compact: true })} icon={Euro} tone="brand" href="/payments" />
        <StatCard label={t.dashboard.outstanding} value={formatCurrency(s.outstanding, locale, { compact: true })} icon={Wallet} tone={s.outstanding > 0 ? "danger" : "default"} href="/payments?status=overdue" />
        <StatCard label={t.dashboard.openMaintenance} value={s.openMaintenance} icon={Wrench} tone={s.openMaintenance ? "warning" : "default"} href="/maintenance" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader><div><CardTitle>{t.dashboard.incomeChart}</CardTitle><CardDescription>{t.dashboard.incomeChartDesc}</CardDescription></div></CardHeader>
          <CardContent><IncomeChart data={d.series} /></CardContent>
        </Card>
        <InsightsCard aiEnabled={integrations.anthropic()} ruleInsights={rule.slice(0, 4)} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader><div><CardTitle>{t.dashboard.occupancyChart}</CardTitle><CardDescription>{t.dashboard.occupancyChartDesc}</CardDescription></div></CardHeader>
          <CardContent><OccupancyChart data={d.series} /></CardContent>
        </Card>
        <Card className="lg:col-span-1">
          <CardHeader><div><CardTitle>{t.dashboard.paymentHistory}</CardTitle><CardDescription>{t.dashboard.paymentHistoryDesc}</CardDescription></div></CardHeader>
          <CardContent><PaymentHistoryChart data={d.series.slice(-6)} /></CardContent>
        </Card>
        <Card className="lg:col-span-1">
          <CardHeader><div><CardTitle>{t.dashboard.maintenanceChart}</CardTitle><CardDescription>{t.dashboard.maintenanceChartDesc}</CardDescription></div></CardHeader>
          <CardContent><MaintenanceChart data={d.series} /></CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        <ListCard title={t.dashboard.overdueRent} href="/payments?status=overdue" empty={t.dashboard.noOverdue} icon={AlertCircle}>
          {d.overdue.map((p) => (
            <Link key={p.id} href={`/tenants/${p.tenants?.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-subtle">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium">{p.tenants?.first_name} {p.tenants?.last_name}</div>
                <div className="truncate text-xs text-muted-foreground">{p.apartments?.unit_number} · {p.apartments?.properties?.name}</div>
              </div>
              <div className="text-right">
                <div className="text-[13px] font-semibold tabular text-red-600">{formatCurrency(toNumber(p.amount_due) - toNumber(p.amount_paid), locale)}</div>
                <div className="text-[11px] text-muted-foreground">{fmt(t.dashboard.daysOverdue, { days: -days(p.due_date) })}</div>
              </div>
            </Link>
          ))}
        </ListCard>
        <ListCard title={t.dashboard.expiringContracts} href="/contracts" empty={t.dashboard.noExpiring} icon={CalendarClock}>
          {d.expiring.map((l) => (
            <Link key={l.id} href={`/tenants/${l.tenants?.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-subtle">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium">{l.tenants?.first_name} {l.tenants?.last_name}</div>
                <div className="truncate text-xs text-muted-foreground">{l.apartments?.unit_number} · {l.apartments?.properties?.name}</div>
              </div>
              <div className="text-right">
                <div className="text-[13px] font-medium tabular">{formatDate(l.end_date, locale)}</div>
                <div className="text-[11px] text-muted-foreground">{fmt(t.dashboard.daysLeft, { days: days(l.end_date!) })}</div>
              </div>
            </Link>
          ))}
        </ListCard>
        <ListCard title={t.dashboard.latestMaintenance} href="/maintenance" empty={t.dashboard.noMaintenance} icon={Wrench}>
          {d.latestMaintenance.map((m) => (
            <Link key={m.id} href={`/maintenance?ticket=${m.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-subtle">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium">{m.title}</div>
                <div className="truncate text-xs text-muted-foreground">{m.properties?.name} · {relativeTime(m.reported_at, locale)}</div>
              </div>
              <StatusBadge kind="priority" value={m.priority} />
            </Link>
          ))}
        </ListCard>
        <ListCard title={t.dashboard.recentActivity} empty={t.dashboard.noActivity} icon={ArrowRight}>
          {d.activity.map((a) => (
            <div key={a.id} className="flex items-start gap-3 px-5 py-2.5">
              <span className={`mt-1.5 size-1.5 shrink-0 rounded-full ${a.action === "deleted" ? "bg-red-400" : a.action === "created" ? "bg-emerald-500" : "bg-blue-500"}`} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px]">{a.summary}</div>
                <div className="text-[11px] text-muted-foreground">{entityLabel(a.entity_type, locale)} · {actionLabel(a.action, locale)} · {relativeTime(a.created_at, locale)}</div>
              </div>
            </div>
          ))}
        </ListCard>
      </div>
    </>
  );
}

function ListCard({ title, href, empty, icon: Icon, children }: { title: string; href?: string; empty: string; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode[] }) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center pb-2">
        <CardTitle className="flex items-center gap-1.5"><Icon className="size-4 text-muted-foreground" />{title}</CardTitle>
        {href && <Link href={href} className="text-xs font-medium text-muted-foreground hover:text-foreground">→</Link>}
      </CardHeader>
      <div className="flex-1 divide-y border-t pb-1">
        {children.length ? children : <p className="px-5 py-8 text-center text-[13px] text-muted-foreground">{empty}</p>}
      </div>
    </Card>
  );
}

function entityLabel(e: string, locale: string) {
  const de: Record<string, string> = { properties: "Objekt", apartments: "Wohnung", tenants: "Mieter", leases: "Mietvertrag", maintenance_requests: "Reparatur", documents: "Dokument", tasks: "Aufgabe", payment_records: "Zahlung" };
  const en: Record<string, string> = { properties: "Property", apartments: "Apartment", tenants: "Tenant", leases: "Lease", maintenance_requests: "Maintenance", documents: "Document", tasks: "Task", payment_records: "Payment" };
  return (locale === "de" ? de : en)[e] ?? e;
}
function actionLabel(a: string, locale: string) {
  const de: Record<string, string> = { created: "erstellt", updated: "aktualisiert", deleted: "gelöscht", status_changed: "Status geändert" };
  const en: Record<string, string> = { created: "created", updated: "updated", deleted: "deleted", status_changed: "status changed" };
  return (locale === "de" ? de : en)[a] ?? a;
}
