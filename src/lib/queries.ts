import "server-only";
import type { ServerSupabase } from "./supabase/server";
import type { ApartmentOption, TenantOption } from "@/components/forms/lease-dialog";
import { toNumber } from "./utils";

export async function getApartmentOptions(supabase: ServerSupabase): Promise<ApartmentOption[]> {
  const { data } = await supabase
    .from("apartments")
    .select("id, unit_number, monthly_rent, operating_costs, properties(name)")
    .order("unit_number");
  return (data ?? [])
    .map((a) => ({
      id: a.id,
      label: a.unit_number,
      property: a.properties?.name ?? "—",
      monthly_rent: toNumber(a.monthly_rent),
      operating_costs: toNumber(a.operating_costs),
    }))
    .sort((a, b) => a.property.localeCompare(b.property) || a.label.localeCompare(b.label, undefined, { numeric: true }));
}

export async function getTenantOptions(supabase: ServerSupabase): Promise<TenantOption[]> {
  const { data } = await supabase.from("tenants").select("id, first_name, last_name").order("last_name");
  return (data ?? []).map((x) => ({ id: x.id, label: `${x.last_name}, ${x.first_name}` }));
}

export async function getPropertyOptions(supabase: ServerSupabase) {
  const { data } = await supabase.from("properties").select("id, name").order("name");
  return data ?? [];
}

export async function signedUrls(supabase: ServerSupabase, bucket: string, paths: string[], expiresIn = 3600) {
  const unique = [...new Set(paths.filter(Boolean))];
  if (unique.length === 0) return {} as Record<string, string>;
  const { data } = await supabase.storage.from(bucket).createSignedUrls(unique, expiresIn);
  const map: Record<string, string> = {};
  for (const item of data ?? []) if (item.path && item.signedUrl) map[item.path] = item.signedUrl;
  return map;
}

/** Leases active today. */
export function isLeaseCurrent(l: { status: string; start_date: string; end_date: string | null }, today: string) {
  return l.status === "active" && l.start_date <= today && (!l.end_date || l.end_date >= today);
}
