"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { appUrl } from "@/lib/env";

type Result = { ok: true; message?: string } | { ok: false; error: string };

const loginSchema = z.object({ email: z.string().trim().email(), password: z.string().min(1).max(200), next: z.string().optional() });
const registerSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  company_name: z.string().trim().max(200).optional(),
  email: z.string().trim().email(),
  password: z.string().min(8).max(200),
});

function safeNext(next?: string) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

export async function login(input: z.input<typeof loginSchema>): Promise<Result> {
  const { t } = await getI18n();
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: t.auth.invalidCredentials };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error) return { ok: false, error: error.message.includes("Email not confirmed") ? t.auth.checkEmail : t.auth.invalidCredentials };
  redirect(safeNext(parsed.data.next));
}

export async function register(input: z.input<typeof registerSchema>): Promise<Result> {
  const { t, locale } = await getI18n();
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? t.common.error };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${appUrl()}/auth/callback?next=/dashboard`,
      data: { full_name: parsed.data.full_name, company_name: parsed.data.company_name ?? "", locale },
    },
  });
  if (error) return { ok: false, error: error.message };
  if (!data.session) return { ok: true, message: t.auth.checkEmail };
  redirect("/dashboard");
}

export async function requestPasswordReset(input: { email: string }): Promise<Result> {
  const { t } = await getI18n();
  const parsed = z.object({ email: z.string().trim().email() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: t.common.error };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${appUrl()}/auth/callback?next=/reset-password`,
  });
  // Always report success to avoid account enumeration.
  return { ok: true, message: t.auth.resetSent };
}

export async function updatePassword(input: { password: string }): Promise<Result> {
  const { t } = await getI18n();
  const parsed = z.object({ password: z.string().min(8).max(200) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: t.auth.passwordHint };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: t.common.error };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: error.message };
  return { ok: true, message: t.auth.passwordUpdated };
}
