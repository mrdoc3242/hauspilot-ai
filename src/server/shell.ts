"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/session";
import { LOCALE_COOKIE, isSupportedLocale } from "@/i18n";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function setLocale(locale: string) {
  if (!isSupportedLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const session = await getSession();
  if (session) await session.supabase.from("profiles").update({ locale }).eq("id", session.user.id);
  revalidatePath("/", "layout");
}

export type SearchHit = { type: "property" | "tenant" | "maintenance" | "document"; id: string; title: string; subtitle: string; href: string };

export async function globalSearch(raw: string): Promise<SearchHit[]> {
  const q = z.string().trim().min(2).max(100).safeParse(raw);
  if (!q.success) return [];
  const session = await getSession();
  if (!session) return [];
  const { supabase } = session;
  // Escape PostgREST "or" filter special characters.
  const term = q.data.replace(/[,()%*\\]/g, " ").trim();
  const like = `%${term}%`;
  const [props, tenants, tickets, docs] = await Promise.all([
    supabase.from("properties").select("id,name,address,city").or(`name.ilike.${like},address.ilike.${like},city.ilike.${like}`).limit(5),
    supabase.from("tenants").select("id,first_name,last_name,email").or(`first_name.ilike.${like},last_name.ilike.${like},email.ilike.${like}`).limit(5),
    supabase.from("maintenance_requests").select("id,title,status").ilike("title", like).limit(5),
    supabase.from("documents").select("id,name,category").ilike("name", like).limit(5),
  ]);
  return [
    ...(props.data ?? []).map((p) => ({ type: "property" as const, id: p.id, title: p.name, subtitle: `${p.address}, ${p.city}`, href: `/properties/${p.id}` })),
    ...(tenants.data ?? []).map((x) => ({ type: "tenant" as const, id: x.id, title: `${x.first_name} ${x.last_name}`, subtitle: x.email ?? "", href: `/tenants/${x.id}` })),
    ...(tickets.data ?? []).map((m) => ({ type: "maintenance" as const, id: m.id, title: m.title, subtitle: m.status, href: `/maintenance?ticket=${m.id}` })),
    ...(docs.data ?? []).map((d) => ({ type: "document" as const, id: d.id, title: d.name, subtitle: d.category, href: `/documents?doc=${d.id}` })),
  ];
}

export async function listNotifications() {
  const session = await getSession();
  if (!session) return { items: [], unread: 0 };
  const { supabase, user } = session;
  const [{ data }, { count }] = await Promise.all([
    supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(15),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null),
  ]);
  return { items: data ?? [], unread: count ?? 0 };
}

export async function markNotificationsRead(ids?: string[]) {
  const session = await getSession();
  if (!session) return;
  const parsed = z.array(z.string().uuid()).max(200).optional().safeParse(ids);
  if (!parsed.success) return;
  let q = session.supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", session.user.id).is("read_at", null);
  if (parsed.data?.length) q = q.in("id", parsed.data);
  await q;
  revalidatePath("/notifications");
}
