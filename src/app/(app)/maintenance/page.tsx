import type { Metadata } from "next";
import { AlertTriangle, CircleDot, Euro, HardHat, Plus, Wrench } from "lucide-react";
import { pageContext } from "@/lib/session";
import { integrations } from "@/lib/env";
import { PageHeader } from "@/components/app/page-header";
import { ListToolbar } from "@/components/app/list-toolbar";
import { StatCard } from "@/components/app/stat-card";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MaintenanceDialog } from "@/components/forms/maintenance-dialog";
import { formatCurrency, toNumber } from "@/lib/utils";
import { MaintenanceView, type TicketRow } from "./maintenance-client";

export const metadata: Metadata = { title: "Reparaturen" };

export default async function MaintenancePage({ searchParams }: { searchParams: Promise<{ property?: string; priority?: string; q?: string }> }) {
  const sp = await searchParams;
  const { supabase, t, locale } = await pageContext();
  let query = supabase
    .from("maintenance_requests")
    .select("*, properties(name), apartments(unit_number), contractors(name, company), tenants(first_name, last_name)")
    .order("reported_at", { ascending: false });
  if (sp.property) query = query.eq("property_id", sp.property);
  if (sp.priority) query = query.eq("priority", sp.priority);
  if (sp.q) query = query.ilike("title", `%${sp.q.replace(/[%*\\]/g, "")}%`);
  const [{ data: tickets }, { data: props }, { data: apts }, { data: tenants }, { data: contractors }] = await Promise.all([
    query,
    supabase.from("properties").select("id, name").order("name"),
    supabase.from("apartments").select("id, unit_number, property_id").order("unit_number"),
    supabase.from("tenants").select("id, first_name, last_name").order("last_name"),
    supabase.from("contractors").select("*, maintenance_requests(status)").order("name"),
  ]);

  const options = {
    properties: props ?? [],
    apartments: (apts ?? []).map((a) => ({ id: a.id, label: a.unit_number, property_id: a.property_id })),
    tenants: (tenants ?? []).map((x) => ({ id: x.id, label: `${x.last_name}, ${x.first_name}` })),
    contractors: (contractors ?? []).map((c) => ({ id: c.id, label: c.company ? `${c.name} (${c.company})` : c.name })),
    aiEnabled: integrations.anthropic(),
  };
  const rows: TicketRow[] = (tickets ?? []).map((x) => ({
    ...x,
    property_name: x.properties?.name ?? "—",
    apartment_label: x.apartments?.unit_number ?? null,
    contractor_name: x.contractors?.name ?? null,
    tenant_name: x.tenants ? `${x.tenants.first_name} ${x.tenants.last_name}` : null,
  })) as never;
  const open = rows.filter((r) => r.status !== "completed" && r.status !== "cancelled");
  const year = String(new Date().getFullYear());
  const costYtd = rows.filter((r) => r.status === "completed" && (r.completed_at ?? r.reported_at).startsWith(year)).reduce((s, r) => s + toNumber(r.actual_cost), 0);

  const newBtn = <MaintenanceDialog options={options} trigger={<Button disabled={!options.properties.length}><Plus /> {t.maintenance.new}</Button>} />;

  return (
    <>
      <PageHeader title={t.maintenance.title} description={t.maintenance.subtitle} actions={newBtn} />
      {!options.properties.length ? (
        <Card><EmptyState icon={Wrench} title={t.properties.emptyTitle} description={t.properties.emptyBody} /></Card>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label={t.dashboard.openMaintenance} value={open.length} icon={CircleDot} tone="brand" />
            <StatCard label={t.maintenance.priorities.emergency + " / " + t.maintenance.priorities.high} value={open.filter((r) => r.priority === "emergency" || r.priority === "high").length} icon={AlertTriangle} tone="danger" />
            <StatCard label={t.maintenance.unassigned} value={open.filter((r) => !r.contractor_id).length} icon={HardHat} tone="warning" />
            <StatCard label={`${t.maintenance.totalCost} ${year}`} value={formatCurrency(costYtd, locale, { compact: true })} icon={Euro} />
          </div>
          <ListToolbar
            placeholder={t.common.search}
            filters={[
              { name: "property", label: t.maintenance.property, options: options.properties.map((p) => ({ value: p.id, label: p.name })) },
              { name: "priority", label: t.maintenance.priority, options: (["emergency", "high", "medium", "low"] as const).map((p) => ({ value: p, label: t.maintenance.priorities[p] })) },
            ]}
          />
          <MaintenanceView
            tickets={rows}
            contractors={(contractors ?? []).map((c) => ({ ...c, open: c.maintenance_requests.filter((m) => m.status !== "completed" && m.status !== "cancelled").length }))}
            options={options}
          />
        </>
      )}
    </>
  );
}
