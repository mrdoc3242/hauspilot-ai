"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { useI18n } from "@/i18n/client";
import { requestPasswordReset } from "@/server/auth";

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{t.auth.resetTitle}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{t.auth.resetSubtitle}</p>
      <form className="mt-8 grid gap-4" action={(fd) => start(async () => { const r = await requestPasswordReset({ email: String(fd.get("email")) }); setMsg(r.ok ? r.message ?? "" : r.error); })}>
        <Field label={t.auth.email} htmlFor="email"><Input id="email" name="email" type="email" required autoComplete="email" /></Field>
        {msg && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</p>}
        <Button type="submit" size="lg" loading={pending}>{t.auth.sendResetLink}</Button>
      </form>
      <p className="mt-6 text-center text-sm"><Link href="/login" className="font-medium text-muted-foreground hover:text-foreground">← {t.auth.backToLogin}</Link></p>
    </div>
  );
}
