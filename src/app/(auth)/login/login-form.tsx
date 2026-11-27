"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { useI18n } from "@/i18n/client";
import { login } from "@/server/auth";

export function LoginForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(linkError ? "Der Link ist ungültig oder abgelaufen." : null);
  const [pending, start] = useTransition();
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{t.auth.loginTitle}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{t.auth.loginSubtitle}</p>
      <form
        className="mt-8 grid gap-4"
        action={(fd) =>
          start(async () => {
            setError(null);
            const res = await login({ email: String(fd.get("email")), password: String(fd.get("password")), next });
            if (res && !res.ok) setError(res.error);
          })
        }
      >
        <Field label={t.auth.email} htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="email" required placeholder="name@beispiel.at" />
        </Field>
        <Field label={t.auth.password} htmlFor="password">
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </Field>
        <div className="-mt-1 text-right">
          <Link href="/forgot-password" className="text-xs font-medium text-muted-foreground hover:text-foreground">{t.auth.forgotPassword}</Link>
        </div>
        {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
        <Button type="submit" size="lg" loading={pending}>{t.auth.login}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t.auth.noAccount} <Link href="/register" className="font-medium text-foreground hover:underline">{t.auth.register}</Link>
      </p>
    </div>
  );
}
