import type { Metadata } from "next";
import { ListTodo, Plus } from "lucide-react";
import { pageContext } from "@/lib/session";
import { PageHeader } from "@/components/app/page-header";
import { ListToolbar } from "@/components/app/list-toolbar";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TaskDialog } from "@/components/forms/task-dialog";
import { isoDate } from "@/lib/utils";
import { TaskGroups, type TaskRow } from "./tasks-client";

export const metadata: Metadata = { title: "Aufgaben" };

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ q?: string; priority?: string; property?: string }> }) {
  const sp = await searchParams;
  const { supabase, t } = await pageContext();
  let query = supabase
    .from("tasks")
    .select("*, properties(name), tenants(first_name, last_name), maintenance_requests(title)")
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(500);
  if (sp.priority) query = query.eq("priority", sp.priority);
  if (sp.property) query = query.eq("property_id", sp.property);
  if (sp.q) query = query.ilike("title", `%${sp.q.replace(/[%*\\,()]/g, "")}%`);
  const [{ data: tasks }, { data: props }, { data: tenants }] = await Promise.all([
    query,
    supabase.from("properties").select("id, name").order("name"),
    supabase.from("tenants").select("id, first_name, last_name").order("last_name"),
  ]);
  const options = {
    properties: (props ?? []).map((p) => ({ id: p.id, label: p.name })),
    tenants: (tenants ?? []).map((x) => ({ id: x.id, label: `${x.last_name}, ${x.first_name}` })),
  };
  const today = isoDate();
  const rows: TaskRow[] = (tasks ?? []).map((x) => ({
    id: x.id, title: x.title, description: x.description, due_date: x.due_date, priority: x.priority as TaskRow["priority"], status: x.status as TaskRow["status"],
    source: x.source, property_id: x.property_id, tenant_id: x.tenant_id, maintenance_request_id: x.maintenance_request_id, completed_at: x.completed_at,
    context: [x.properties?.name, x.tenants && `${x.tenants.first_name} ${x.tenants.last_name}`, x.maintenance_requests?.title].filter(Boolean).join(" · "),
  }));
  const groups = {
    overdue: rows.filter((r) => r.status !== "done" && r.due_date && r.due_date < today),
    upcoming: rows.filter((r) => r.status !== "done" && r.due_date && r.due_date >= today),
    noDate: rows.filter((r) => r.status !== "done" && !r.due_date),
    done: rows.filter((r) => r.status === "done").sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? "")).slice(0, 50),
  };
  const newBtn = <TaskDialog options={options} trigger={<Button><Plus /> {t.tasks.new}</Button>} />;
  const filtered = !!(sp.q || sp.priority || sp.property);

  return (
    <>
      <PageHeader title={t.tasks.title} description={t.tasks.subtitle} actions={newBtn} />
      {!rows.length && !filtered ? (
        <Card><EmptyState icon={ListTodo} title={t.tasks.emptyTitle} description={t.tasks.emptyBody} action={newBtn} /></Card>
      ) : (
        <>
          <ListToolbar
            placeholder={t.common.search}
            filters={[
              { name: "priority", label: t.tasks.priority, options: (["high", "medium", "low"] as const).map((p) => ({ value: p, label: t.tasks.priorities[p] })) },
              { name: "property", label: t.common.property, options: options.properties.map((p) => ({ value: p.id, label: p.label })) },
            ]}
          />
          <TaskGroups groups={groups} options={options} />
        </>
      )}
    </>
  );
}
