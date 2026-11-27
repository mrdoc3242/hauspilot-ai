/**
 * Creates a clearly separated DEMO account with fictitious sample data.
 *
 *   npm run seed:demo            (uses .env.local)
 *
 * Safety: refuses to run against a non-local Supabase unless ALLOW_DEMO_SEED=true.
 * The organization is flagged `is_demo = true` (banner in the UI, no billing).
 * Re-running deletes and recreates the demo account only.
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
const local = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/.test(url);
if (!local && process.env.ALLOW_DEMO_SEED !== "true") {
  throw new Error("Refusing to seed demo data into a non-local project. Set ALLOW_DEMO_SEED=true for a dedicated demo project.");
}

const DEMO_EMAIL = process.env.DEMO_EMAIL ?? "demo@hauspilot.demo";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "DemoPasswort2026!";
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

function must<T>(r: { data: T; error: { message: string } | null }, what: string): NonNullable<T> {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data as NonNullable<T>;
}
const iso = (d: Date) => d.toISOString().slice(0, 10);
const monthsAgo = (n: number, day = 1) => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - n); d.setUTCDate(day); return d; };
const daysFromNow = (n: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d; };

async function main() {
  // 1) Reset previous demo user (cascades to their organization via cleanup below)
  const { data: list } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const existing = list?.users.find((u) => u.email === DEMO_EMAIL);
  if (existing) {
    const { data: mem } = await db.from("organization_members").select("organization_id").eq("user_id", existing.id);
    for (const m of mem ?? []) await db.from("organizations").delete().eq("id", m.organization_id).eq("is_demo", true);
    await db.auth.admin.deleteUser(existing.id);
  }

  // 2) Demo user (signup trigger creates profile + organization + membership)
  const created = await db.auth.admin.createUser({
    email: DEMO_EMAIL, password: DEMO_PASSWORD, email_confirm: true,
    user_metadata: { full_name: "Demo Verwalter", company_name: "[DEMO] Musterhausverwaltung", locale: "de" },
  });
  if (created.error || !created.data.user) throw new Error(`create user: ${created.error?.message}`);
  const userId = created.data.user.id;
  const { organization_id: org } = must(await db.from("organization_members").select("organization_id").eq("user_id", userId).single(), "membership");
  must(await db.from("organizations").update({ is_demo: true, name: "[DEMO] Musterhausverwaltung", sender_email: null }).eq("id", org).select("id"), "flag demo");

  // 3) Properties & apartments
  const props = must(await db.from("properties").insert([
    { organization_id: org, name: "Wohnhaus Musterstraße", address: "Musterstraße 12", city: "Wien", postal_code: "1050", country: "AT", property_type: "multi_family", construction_year: 1962 },
    { organization_id: org, name: "Stadthaus Beispielgasse", address: "Beispielgasse 5", city: "Graz", postal_code: "8010", country: "AT", property_type: "multi_family", construction_year: 1998 },
    { organization_id: org, name: "Altbau Demoweg", address: "Demoweg 3", city: "München", postal_code: "80331", country: "DE", property_type: "condominium", construction_year: 1910 },
  ]).select("id, name"), "properties");
  const [p1, p2, p3] = props;
  const aptRows = [
    [p1, "Top 1", 0, 54, 2, 720, 160], [p1, "Top 2", 1, 68, 3, 890, 190], [p1, "Top 3", 1, 41, 1.5, 560, 120], [p1, "Top 4", 2, 75, 3, 950, 200],
    [p2, "W1", 0, 62, 2, 780, 170], [p2, "W2", 1, 88, 4, 1150, 230], [p2, "W3", 2, 47, 2, 640, 140],
    [p3, "EG links", 0, 95, 3.5, 1480, 260], [p3, "1. OG", 1, 82, 3, 1290, 240], [p3, "DG", 3, 58, 2, 990, 180],
  ] as const;
  const apts = must(await db.from("apartments").insert(aptRows.map(([p, unit, floor, area, rooms, rent, oc]) => ({
    organization_id: org, property_id: p.id, unit_number: unit, floor, area_sqm: area, rooms, monthly_rent: rent, operating_costs: oc, status: "vacant",
  }))).select("id, unit_number, monthly_rent, operating_costs"), "apartments");
  const apt = (u: string) => apts.find((a) => a.unit_number === u)!;
  // The portfolio "existed" before the demo account, so history charts have data.
  await db.from("apartments").update({ created_at: monthsAgo(40).toISOString() }).eq("organization_id", org);
  await db.from("properties").update({ created_at: monthsAgo(40).toISOString() }).eq("organization_id", org);

  // 4) Tenants + leases (fictitious names)
  const people = [
    ["Lena", "Beispiel", "Top 1", 26, null], ["Jonas", "Muster", "Top 2", 18, null], ["Sophie", "Probe", "Top 4", 30, 40],
    ["Felix", "Demo", "W1", 14, null], ["Clara", "Testinger", "W2", 9, null], ["Paul", "Fiktiv", "W3", 22, 75],
    ["Mia", "Exempel", "EG links", 36, null], ["Noah", "Platzhalter", "1. OG", 12, null],
  ] as const;
  const tenants = must(await db.from("tenants").insert(people.map(([f, l]) => ({
    organization_id: org, first_name: f, last_name: l, email: `${f.toLowerCase()}.${l.toLowerCase()}@example.com`, phone: "+43 660 0000000",
  }))).select("id, first_name, last_name"), "tenants");
  const leases = [];
  for (const [i, [, , unit, startMonths, endInDays]] of people.entries()) {
    const a = apt(unit);
    const lease = must(await db.from("leases").insert({
      organization_id: org, tenant_id: tenants[i].id, apartment_id: a.id, status: "active",
      start_date: iso(monthsAgo(startMonths)), end_date: endInDays ? iso(daysFromNow(endInDays)) : null,
      monthly_rent: a.monthly_rent, operating_costs: a.operating_costs, deposit: Number(a.monthly_rent) * 3, payment_due_day: 3,
    }).select("id, tenant_id").single(), "lease");
    leases.push(lease);
  }

  // 5) Rent schedule for the last 12 months + receipts (a few late / partial / missing)
  for (let m = 11; m >= 0; m--) must(await db.rpc("generate_payments_for_month", { p_org: org, p_month: iso(monthsAgo(m)) }), "generate payments");
  const payments = must(await db.from("payments").select("id, tenant_id, period_month, due_date, amount_due").eq("organization_id", org).order("period_month"), "payments");
  const current = iso(monthsAgo(0)).slice(0, 7);
  const lastMonth = iso(monthsAgo(1)).slice(0, 7);
  const records = [];
  for (const p of payments) {
    const month = p.period_month.slice(0, 7);
    const t = tenants.find((x) => x.id === p.tenant_id)!;
    if (month === current && ["Muster", "Fiktiv", "Platzhalter"].includes(t.last_name)) continue; // open this month
    if (month === lastMonth && t.last_name === "Fiktiv") continue; // overdue arrears
    const partial = month === lastMonth && t.last_name === "Muster";
    const paidOn = new Date(p.due_date); paidOn.setUTCDate(paidOn.getUTCDate() + (t.last_name === "Demo" ? 9 : 1));
    if (paidOn > new Date()) continue;
    records.push({ organization_id: org, payment_id: p.id, amount: partial ? Math.round(Number(p.amount_due) * 0.6) : p.amount_due, paid_on: iso(paidOn), method: "bank_transfer", created_by: userId });
  }
  for (let i = 0; i < records.length; i += 200) must(await db.from("payment_records").insert(records.slice(i, i + 200)).select("id"), "payment records");
  await db.rpc("refresh_payment_statuses");

  // 6) Contractors & maintenance
  const contractors = must(await db.from("contractors").insert([
    { organization_id: org, name: "Martin Beispiel", company: "Installateur Beispiel GmbH", trade: "Installateur", email: "office@installateur.example", phone: "+43 1 0000000" },
    { organization_id: org, name: "Eva Muster", company: "Elektro Muster", trade: "Elektriker", email: "service@elektro.example" },
    { organization_id: org, name: "Karl Demo", company: "Dach & Fassade Demo", trade: "Dachdecker" },
  ]).select("id"), "contractors");
  const tickets: Array<Record<string, unknown>> = [
    { property_id: p1.id, apartment_id: apt("Top 2").id, tenant_id: tenants[1].id, title: "Wasserhahn in der Küche tropft", category: "plumbing", priority: "medium", status: "new", reported_at: daysFromNow(-1).toISOString() },
    { property_id: p1.id, apartment_id: apt("Top 4").id, tenant_id: tenants[2].id, title: "Heizung im Schlafzimmer bleibt kalt", category: "heating", priority: "high", status: "assigned", contractor_id: contractors[0].id, estimated_cost: 280, reported_at: daysFromNow(-4).toISOString() },
    { property_id: p2.id, title: "Stiegenhausbeleuchtung defekt", category: "electrical", priority: "low", status: "in_progress", contractor_id: contractors[1].id, estimated_cost: 120, reported_at: daysFromNow(-6).toISOString() },
    { property_id: p3.id, apartment_id: apt("DG").id, title: "Feuchtigkeit an der Dachschräge", category: "structural", priority: "emergency", status: "waiting_review", reported_at: daysFromNow(-3).toISOString() },
    { property_id: p2.id, apartment_id: apt("W1").id, tenant_id: tenants[3].id, title: "Fenster schließt nicht dicht", category: "windows_doors", priority: "medium", status: "completed", contractor_id: contractors[2].id, estimated_cost: 300, actual_cost: 345, reported_at: monthsAgo(2, 10).toISOString(), completed_at: monthsAgo(2, 18).toISOString() },
    { property_id: p1.id, title: "Jährliche Wartung Gastherme", category: "heating", priority: "medium", status: "completed", contractor_id: contractors[0].id, actual_cost: 610, reported_at: monthsAgo(5, 3).toISOString(), completed_at: monthsAgo(5, 12).toISOString() },
  ];
  must(await db.from("maintenance_requests").insert(tickets.map((t) => ({ organization_id: org, created_by: userId, ...t }))).select("id"), "maintenance");

  // 7) Tasks
  must(await db.from("tasks").insert([
    { organization_id: org, title: "Betriebskostenabrechnung vorbereiten", due_date: iso(daysFromNow(14)), priority: "high", status: "open", created_by: userId },
    { organization_id: org, title: "Rauchmelder Musterstraße prüfen", due_date: iso(daysFromNow(-2)), priority: "medium", status: "open", property_id: p1.id, created_by: userId },
    { organization_id: org, title: "Nachmieter für Top 3 suchen", due_date: iso(daysFromNow(21)), priority: "medium", status: "in_progress", property_id: p1.id, created_by: userId },
    { organization_id: org, title: "Versicherungspolizze erneuern", priority: "low", status: "open", created_by: userId },
    { organization_id: org, title: "Schlüsselübergabe W3 dokumentieren", due_date: iso(daysFromNow(-20)), priority: "low", status: "done", completed_at: new Date().toISOString(), created_by: userId },
  ]).select("id"), "tasks");

  // 8) Communication
  const conv = must(await db.from("conversations").insert({ organization_id: org, tenant_id: tenants[1].id, subject: "Tropfender Wasserhahn", category: "maintenance" }).select("id").single(), "conversation");
  must(await db.from("messages").insert([
    { organization_id: org, conversation_id: conv.id, direction: "inbound", channel: "email", status: "received", body: "Guten Tag, der Wasserhahn in meiner Küche tropft seit gestern. Könnten Sie bitte jemanden vorbeischicken?", sent_at: daysFromNow(-1).toISOString() },
    { organization_id: org, conversation_id: conv.id, direction: "outbound", channel: "email", status: "draft", subject: "Re: Tropfender Wasserhahn", body: "Sehr geehrter Herr Muster,\n\nvielen Dank für Ihre Nachricht. Wir beauftragen einen Installateur und melden uns mit einem Terminvorschlag.\n\nMit freundlichen Grüßen\nDemo Verwalter", to_address: "jonas.muster@example.com", created_by: userId },
  ]).select("id"), "messages");

  // 9) A sample invoice document (private storage)
  const pdf = readFileSync(resolve(process.cwd(), "e2e/fixtures-invoice.pdf"));
  const path = `${org}/invoice/${crypto.randomUUID()}-Rechnung_Installateur.pdf`;
  const up = await db.storage.from("documents").upload(path, pdf, { contentType: "application/pdf" });
  if (!up.error) {
    must(await db.from("documents").insert({ organization_id: org, category: "invoice", name: "Rechnung Installateur (Beispiel).pdf", storage_path: path, mime_type: "application/pdf", size_bytes: pdf.length, property_id: p1.id, uploaded_by: userId }).select("id"), "document");
  }

  // 10) Bank transactions to demonstrate CSV matching
  const batch = crypto.randomUUID();
  must(await db.from("bank_transactions").insert([
    { organization_id: org, import_batch_id: batch, booking_date: iso(daysFromNow(-1)), amount: 1080, counterparty: "Jonas Muster", reference: "Miete Top 2", dedupe_hash: `demo-${batch}-1` },
    { organization_id: org, import_batch_id: batch, booking_date: iso(daysFromNow(-2)), amount: 49.9, counterparty: "Unbekannt", reference: "Gutschrift", dedupe_hash: `demo-${batch}-2` },
  ]).select("id"), "bank transactions");

  await db.rpc("refresh_apartment_statuses");
  console.log(`Demo account ready:\n  E-Mail:   ${DEMO_EMAIL}\n  Passwort: ${DEMO_PASSWORD}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
