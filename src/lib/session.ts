import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { getI18n } from "@/i18n/server";

/**
 * Resolves the authenticated user and their organization for the current request.
 * Authorization is enforced by RLS in the database; this only determines context.
 */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: membership }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("organization_members")
      .select("organization_id, role, organizations(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);

  if (!membership) return null;

  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("organization_id", membership.organization_id)
    .maybeSingle();

  return {
    supabase,
    user,
    profile,
    orgId: membership.organization_id,
    role: membership.role as "owner" | "admin" | "member",
    organization: membership.organizations!,
    subscription,
  };
});

export type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;

/** For pages: require a session or redirect to login. */
export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

/** For pages: session + i18n in one call. */
export async function pageContext() {
  const [session, i18n] = await Promise.all([requireSession(), getI18n()]);
  return { ...session, ...i18n };
}
