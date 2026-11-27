import "server-only";
import type { ServerSupabase } from "./supabase/server";
import { addDays, isoDate, toNumber } from "./utils";

export type MonthPoint = { month: string; expected: number; received: number; occupancy: number | null; maintenance: number };

function lastMonths(n: number) {
  const now = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return { key: isoDate(d), start: isoDate(d), end: isoDate(end) };
  });
}

/** Every number on the dashboard is computed here from database records (RLS-scoped). */
export async function getDashboardData(supabase: ServerSupabase) {
  const today = isoDate();
  const months = lastMonths(12);
  const from = months[0]!.start;
  const in90 = isoDate(addDays(new Date(), 90));

  const [props, apts, leases, payments, records, maint, activity, expiring, overdue, latestMaint] = await Promise.all([
    supabase.from("properties").select("id", { count: "exact", head: true }),
    supabase.from("apartments").select("id, status, created_at"),
    supabase.from("leases").select("id, apartment_id, status, start_date, end_date, monthly_rent, operating_costs"),
    supabase.from("payments").select("period_month, amount_due, amount_paid, status").gte("period_month", from),
    supabase.from("payment_records").select("amount, paid_on").gte("paid_on", from),
    supabase.from("maintenance_requests").select("status, actual_cost, completed_at, reported_at"),
    supabase.from("activity_log").select("*").order("created_at", { ascending: false }).limit(8),
    supabase
      .from("leases")
      .select("id, end_date, tenants(id, first_name, last_name), apartments(unit_number, properties(name))")
      .eq("status", "active")
      .gte("end_date", today)
      .lte("end_date", in90)
      .order("end_date")
      .limit(6),
    supabase
      .from("payments")
      .select("id, due_date, amount_due, amount_paid, status, tenants(id, first_name, last_name), apartments(unit_number, properties(name))")
      .in("status", ["overdue", "partially_paid"])
      .lt("due_date", today)
      .order("due_date")
      .limit(6),
    supabase
      .from("maintenance_requests")
      .select("id, title, status, priority, reported_at, properties(name)")
      .not("status", "in", "(completed,cancelled)")
      .order("reported_at", { ascending: false })
      .limit(5),
  ]);

  const apartments = apts.data ?? [];
  const allLeases = leases.data ?? [];
  const currentLeases = allLeases.filter((l) => l.status === "active" && l.start_date <= today && (!l.end_date || l.end_date >= today));
  const occupied = apartments.filter((a) => a.status === "occupied").length;
  const vacant = apartments.filter((a) => a.status === "vacant").length;
  const rentRoll = currentLeases.reduce((s, l) => s + toNumber(l.monthly_rent) + toNumber(l.operating_costs), 0);

  const { data: outstandingRows } = await supabase
    .from("payments")
    .select("amount_due, amount_paid")
    .in("status", ["overdue", "partially_paid"]);
  const outstanding = (outstandingRows ?? []).reduce((s, p) => s + toNumber(p.amount_due) - toNumber(p.amount_paid), 0);
  const openMaintenance = (maint.data ?? []).filter((m) => m.status !== "completed" && m.status !== "cancelled").length;

  const series: MonthPoint[] = months.map((m) => {
    const p = (payments.data ?? []).filter((x) => x.period_month === m.start);
    const received = (records.data ?? []).filter((r) => r.paid_on >= m.start && r.paid_on <= m.end).reduce((s, r) => s + toNumber(r.amount), 0);
    const existing = apartments.filter((a) => a.created_at.slice(0, 10) <= m.end);
    const occ = existing.length
      ? new Set(
          allLeases
            .filter((l) => (l.status === "active" || l.status === "terminated" || l.status === "expired") && l.start_date <= m.end && (!l.end_date || l.end_date >= m.end))
            .map((l) => l.apartment_id),
        ).size / existing.length
      : null;
    const maintenanceCost = (maint.data ?? [])
      .filter((x) => x.status === "completed" && x.actual_cost !== null)
      .filter((x) => {
        const d = (x.completed_at ?? x.reported_at).slice(0, 10);
        return d >= m.start && d <= m.end;
      })
      .reduce((s, x) => s + toNumber(x.actual_cost), 0);
    return {
      month: m.key,
      expected: p.reduce((s, x) => s + toNumber(x.amount_due), 0),
      received,
      occupancy: occ === null ? null : Math.round(Math.min(occ, 1) * 1000) / 10,
      maintenance: maintenanceCost,
    };
  });

  return {
    stats: {
      properties: props.count ?? 0,
      apartments: apartments.length,
      occupied,
      vacant,
      rentRoll,
      outstanding,
      openMaintenance,
      occupancyRate: apartments.length ? Math.round((occupied / apartments.length) * 100) : 0,
      overdueCount: (outstandingRows ?? []).length,
    },
    series,
    activity: activity.data ?? [],
    expiring: expiring.data ?? [],
    overdue: overdue.data ?? [],
    latestMaintenance: latestMaint.data ?? [],
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;
