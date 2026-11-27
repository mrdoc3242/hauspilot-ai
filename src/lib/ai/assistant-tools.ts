import "server-only";
import { z } from "zod/v4";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { Session } from "@/lib/session";
import { addDays, isoDate, monthStart, toNumber } from "@/lib/utils";

export type Proposal =
  | { kind: "task"; id: string; title: string; description: string | null; due_date: string | null; priority: "low" | "medium" | "high"; tenant_id: string | null; property_id: string | null; context: string | null }
  | { kind: "message"; id: string; tenant_id: string; tenant_name: string; tenant_email: string | null; subject: string; body: string; category: "general" | "payment" | "maintenance" | "contract" | "complaint" | "move" };

const json = (v: unknown) => JSON.stringify(v);
const name = (t: { first_name: string; last_name: string } | null | undefined) => (t ? `${t.first_name} ${t.last_name}` : null);
const ym = z.string().regex(/^\d{4}-\d{2}$/).describe("Month as YYYY-MM");

/**
 * Tools for the AI assistant. Every query runs with the signed-in user's Supabase client,
 * so Row Level Security restricts all reads to the user's own organization.
 * There are no write tools: proposals are only returned to the UI, where the user must confirm them.
 */
export function buildAssistantTools(session: Session, proposals: Proposal[], toolLog: string[]) {
  const db = session.supabase;
  const logged = <T,>(n: string, fn: () => Promise<T>) => async () => { toolLog.push(n); return fn(); };

  const portfolio = betaZodTool({
    name: "get_portfolio_overview",
    description: "Overview of the user's portfolio: properties with apartment counts, occupancy, target rent per month, and counts of open maintenance requests and overdue payments.",
    inputSchema: z.object({}),
    run: async () => logged("get_portfolio_overview", async () => {
      const [{ data: props }, { data: apts }, { count: openMaint }, { count: overdue }] = await Promise.all([
        db.from("properties").select("id, name, address, city"),
        db.from("apartments").select("id, property_id, unit_number, status, monthly_rent, operating_costs"),
        db.from("maintenance_requests").select("id", { count: "exact", head: true }).not("status", "in", "(completed,cancelled)"),
        db.from("payments").select("id", { count: "exact", head: true }).eq("status", "overdue"),
      ]);
      return json({
        properties: (props ?? []).map((p) => {
          const a = (apts ?? []).filter((x) => x.property_id === p.id);
          return { id: p.id, name: p.name, address: `${p.address}, ${p.city}`, apartments: a.length, occupied: a.filter((x) => x.status === "occupied").length, vacant_units: a.filter((x) => x.status === "vacant").map((x) => x.unit_number) };
        }),
        total_apartments: apts?.length ?? 0,
        occupied: (apts ?? []).filter((x) => x.status === "occupied").length,
        target_rent_occupied_per_month_eur: (apts ?? []).filter((x) => x.status === "occupied").reduce((s, x) => s + toNumber(x.monthly_rent) + toNumber(x.operating_costs), 0),
        open_maintenance_requests: openMaint ?? 0,
        overdue_payments: overdue ?? 0,
      });
    })(),
  });

  const payments = betaZodTool({
    name: "list_payments",
    description: "List rent payment records (one per lease and month). Use filter 'unpaid' for everything not fully paid, 'overdue' for past-due ones. Optionally restrict to one month. Payments only exist for months that were generated in the app.",
    inputSchema: z.object({ filter: z.enum(["unpaid", "overdue", "paid", "all"]), month: ym.optional() }),
    run: async ({ filter, month }) => logged("list_payments", async () => {
      let q = db.from("payments").select("id, period_month, due_date, amount_due, amount_paid, status, last_reminder_at, tenants(id, first_name, last_name), apartments(unit_number, properties(name))").order("period_month").limit(200);
      if (filter === "unpaid") q = q.neq("status", "paid");
      if (filter === "overdue") q = q.eq("status", "overdue");
      if (filter === "paid") q = q.eq("status", "paid");
      if (month) q = q.eq("period_month", `${month}-01`);
      const { data, error } = await q;
      if (error) return json({ error: "query failed" });
      return json({
        count: data.length,
        payments: data.map((p) => ({ month: p.period_month.slice(0, 7), tenant_id: p.tenants?.id, tenant: name(p.tenants), unit: `${p.apartments?.properties?.name} ${p.apartments?.unit_number}`, due_date: p.due_date, amount_due_eur: toNumber(p.amount_due), amount_paid_eur: toNumber(p.amount_paid), outstanding_eur: toNumber(p.amount_due) - toNumber(p.amount_paid), status: p.status, last_reminder: p.last_reminder_at?.slice(0, 10) ?? null })),
      });
    })(),
  });

  const leases = betaZodTool({
    name: "list_expiring_leases",
    description: "Active leases whose end date falls within the next N days (fixed-term leases only; open-ended leases have no end date).",
    inputSchema: z.object({ days: z.number().int().min(1).max(730) }),
    run: async ({ days }) => logged("list_expiring_leases", async () => {
      const today = isoDate();
      const { data } = await db.from("leases").select("id, start_date, end_date, monthly_rent, tenants(id, first_name, last_name), apartments(unit_number, properties(name))").eq("status", "active").not("end_date", "is", null).gte("end_date", today).lte("end_date", isoDate(addDays(new Date(), days))).order("end_date");
      return json({ count: data?.length ?? 0, leases: (data ?? []).map((l) => ({ tenant_id: l.tenants?.id, tenant: name(l.tenants), unit: `${l.apartments?.properties?.name} ${l.apartments?.unit_number}`, start_date: l.start_date, end_date: l.end_date, monthly_rent_eur: toNumber(l.monthly_rent) })) });
    })(),
  });

  const maintenance = betaZodTool({
    name: "list_maintenance_requests",
    description: "List maintenance requests. 'open' = not completed/cancelled.",
    inputSchema: z.object({ scope: z.enum(["open", "all"]), priority: z.enum(["low", "medium", "high", "emergency"]).optional() }),
    run: async ({ scope, priority }) => logged("list_maintenance_requests", async () => {
      let q = db.from("maintenance_requests").select("id, title, description, status, priority, category, reported_at, due_date, estimated_cost, actual_cost, properties(id, name), apartments(unit_number), contractors(name)").order("reported_at", { ascending: false }).limit(100);
      if (scope === "open") q = q.not("status", "in", "(completed,cancelled)");
      if (priority) q = q.eq("priority", priority);
      const { data } = await q;
      return json({ count: data?.length ?? 0, requests: (data ?? []).map((m) => ({ title: m.title, description: m.description?.slice(0, 300), status: m.status, priority: m.priority, category: m.category, property_id: m.properties?.id, location: `${m.properties?.name ?? ""} ${m.apartments?.unit_number ?? ""}`.trim(), reported: m.reported_at.slice(0, 10), due_date: m.due_date, contractor: m.contractors?.name ?? null, estimated_cost_eur: m.estimated_cost, actual_cost_eur: m.actual_cost })) });
    })(),
  });

  const income = betaZodTool({
    name: "get_income_summary",
    description: "Rent income per month between two months (inclusive): expected rent (from generated payment records) and money actually received (recorded payments by payment date).",
    inputSchema: z.object({ from_month: ym, to_month: ym }),
    run: async ({ from_month, to_month }) => logged("get_income_summary", async () => {
      const from = `${from_month}-01`;
      const toEnd = isoDate(addDays(new Date(`${to_month}-01T00:00:00Z`), 31)).slice(0, 7) + "-01";
      const [{ data: due }, { data: recs }] = await Promise.all([
        db.from("payments").select("period_month, amount_due, amount_paid").gte("period_month", from).lt("period_month", toEnd),
        db.from("payment_records").select("amount, paid_on").gte("paid_on", from).lt("paid_on", toEnd),
      ]);
      const months: Record<string, { expected_eur: number; received_eur: number }> = {};
      for (const p of due ?? []) { const k = p.period_month.slice(0, 7); months[k] ??= { expected_eur: 0, received_eur: 0 }; months[k].expected_eur += toNumber(p.amount_due); }
      for (const r of recs ?? []) { const k = r.paid_on.slice(0, 7); months[k] ??= { expected_eur: 0, received_eur: 0 }; months[k].received_eur += toNumber(r.amount); }
      return json({ months, note: Object.keys(months).length ? undefined : "No payment data recorded for this period." });
    })(),
  });

  const tenants = betaZodTool({
    name: "search_tenants",
    description: "Find tenants by (part of) name or email. Returns IDs, contact data, current lease and open balance. Use the returned tenant_id for draft_message or propose_task.",
    inputSchema: z.object({ query: z.string().max(100).describe("Name or email fragment; empty string lists all tenants") }),
    run: async ({ query }) => logged("search_tenants", async () => {
      const s = query.replace(/[%,()*\\]/g, "").trim();
      let q = db.from("tenants").select("id, first_name, last_name, email, phone, leases(status, start_date, end_date, monthly_rent, apartments(unit_number, properties(name))), payments(amount_due, amount_paid, status)").order("last_name").limit(25);
      if (s) q = q.or(`first_name.ilike.%${s}%,last_name.ilike.%${s}%,email.ilike.%${s}%`);
      const { data } = await q;
      return json({ tenants: (data ?? []).map((t) => {
        const active = t.leases.find((l) => l.status === "active");
        return { tenant_id: t.id, name: name(t), email: t.email, phone: t.phone, current_lease: active ? { unit: `${active.apartments?.properties?.name} ${active.apartments?.unit_number}`, start_date: active.start_date, end_date: active.end_date, monthly_rent_eur: toNumber(active.monthly_rent) } : null, open_balance_eur: t.payments.filter((p) => p.status !== "paid").reduce((s2, p) => s2 + toNumber(p.amount_due) - toNumber(p.amount_paid), 0) };
      }) });
    })(),
  });

  const tasks = betaZodTool({
    name: "list_tasks",
    description: "List the user's tasks (to-dos).",
    inputSchema: z.object({ include_done: z.boolean() }),
    run: async ({ include_done }) => logged("list_tasks", async () => {
      let q = db.from("tasks").select("title, due_date, priority, status").order("due_date", { nullsFirst: false }).limit(100);
      if (!include_done) q = q.neq("status", "done");
      const { data } = await q;
      return json({ today: isoDate(), tasks: data ?? [] });
    })(),
  });

  const proposeTask = betaZodTool({
    name: "propose_task",
    description: "Propose a new task. This does NOT create it: the proposal is shown to the user, who must click to confirm. Use only when the user asks for a task/reminder or clearly agrees.",
    inputSchema: z.object({
      title: z.string().min(1).max(300),
      description: z.string().max(2000).nullable(),
      due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().describe("YYYY-MM-DD"),
      priority: z.enum(["low", "medium", "high"]),
      tenant_id: z.string().uuid().nullable().describe("Only an ID returned by search_tenants"),
      property_id: z.string().uuid().nullable().describe("Only an ID returned by a tool"),
    }),
    run: async (input) => logged("propose_task", async () => {
      // Verify referenced records are visible to this user (RLS); drop unknown IDs instead of trusting the model.
      const [t, p] = await Promise.all([
        input.tenant_id ? db.from("tenants").select("id, first_name, last_name").eq("id", input.tenant_id).maybeSingle() : Promise.resolve({ data: null }),
        input.property_id ? db.from("properties").select("id, name").eq("id", input.property_id).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      proposals.push({ kind: "task", id: crypto.randomUUID(), title: input.title, description: input.description, due_date: input.due_date, priority: input.priority, tenant_id: t.data?.id ?? null, property_id: p.data?.id ?? null, context: [name(t.data), p.data?.name].filter(Boolean).join(" · ") || null });
      return "The task proposal is now shown to the user with a confirm button. It has NOT been created yet. Tell the user to confirm it.";
    })(),
  });

  const draftMessage = betaZodTool({
    name: "draft_message",
    description: "Prepare a message to a tenant. This does NOT send or save anything: the draft is shown to the user, who can save it to the communication center and send it from there. Requires a tenant_id from search_tenants. Use only facts returned by tools (amounts, dates).",
    inputSchema: z.object({
      tenant_id: z.string().uuid(),
      subject: z.string().min(1).max(300),
      body: z.string().min(1).max(8000),
      category: z.enum(["general", "payment", "maintenance", "contract", "complaint", "move"]),
    }),
    run: async (input) => logged("draft_message", async () => {
      const { data: t } = await db.from("tenants").select("id, first_name, last_name, email").eq("id", input.tenant_id).maybeSingle();
      if (!t) return "Error: tenant not found. Use search_tenants to get a valid tenant_id.";
      proposals.push({ kind: "message", id: crypto.randomUUID(), tenant_id: t.id, tenant_name: name(t)!, tenant_email: t.email, subject: input.subject, body: input.body, category: input.category });
      return `Draft shown to the user for review. Nothing has been sent.${t.email ? "" : " Note: this tenant has no email address on file."}`;
    })(),
  });

  return [portfolio, payments, leases, maintenance, income, tenants, tasks, proposeTask, draftMessage];
}

export function assistantSystemPrompt(session: Session, locale: string) {
  const today = isoDate();
  return [
    `You are the AI assistant inside HausPilot AI, a property management app for private landlords in Austria and Germany. You help "${session.organization.name}".`,
    `Today is ${today} (current month ${monthStart(new Date()).slice(0, 7)}). Answer in ${locale === "de" ? "German (formal 'Sie')" : locale === "ru" ? "Russian" : "English"}.`,
    "Rules:",
    "- Use the tools to look up data. Never invent numbers, names, dates or amounts. If the tools return no data, say clearly that the data is not available in the app.",
    "- You can only read data. You cannot create, change or delete anything yourself. For tasks use propose_task and for messages use draft_message; both only show a proposal the user must confirm. Never claim something was created, saved or sent.",
    "- Do not give binding legal or tax advice and never make legal decisions (e.g. terminations). You may point out that a lawyer or tenant association can advise.",
    "- Amounts are in EUR; format them like 1.234,56 € in German.",
    "- Be concise. Use short lists or small Markdown tables for lists of records.",
  ].join("\n");
}
