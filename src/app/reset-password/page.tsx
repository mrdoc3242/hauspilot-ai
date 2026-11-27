"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Logo } from "@/components/app/logo";
import { useI18n } from "@/i18n/client";
import { updatePassword } from "@/server/auth";

export default function ResetPasswordPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6">
      <Logo className="mb-10" />
      <div className="w-full max-w-sm rounded-2xl border bg-card p-6 shadow-card">
        <h1 className="text-xl font-semibold tracking-tight">{t.auth.newPasswordTitle}</h1>
        <form className="mt-6 grid gap-4" action={(fd) => start(async () => {
          const r = await updatePassword({ password: String(fd.get("password")) });
          setMsg({ ok: r.ok, text: r.ok ? r.message ?? "" : r.error });
          if (r.ok) setTimeout(() => router.push("/dashboard"), 1200);
        })}>
          <Field label={t.auth.newPassword} htmlFor="password" hint={t.auth.passwordHint}>
            <Input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" />
          </Field>
          {msg && <p className={`rounded-lg border px-3 py-2 text-sm ${msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"}`}>{msg.text}</p>}
          <Button type="submit" loading={pending}>{t.auth.updatePassword}</Button>
        </form>
      </div>
    </div>
  );
}
