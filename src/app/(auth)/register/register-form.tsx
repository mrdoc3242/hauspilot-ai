"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { useI18n } from "@/i18n/client";
import { register as registerAction } from "@/server/auth";

const schema = z.object({
  full_name: z.string().trim().min(2, "Mindestens 2 Zeichen"),
  company_name: z.string().trim().max(200).optional(),
  email: z.string().trim().email("Ungültige E-Mail-Adresse"),
  password: z.string().min(8, "Mindestens 8 Zeichen"),
});

export function RegisterForm() {
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(schema) });

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{t.auth.registerTitle}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{t.auth.registerSubtitle}</p>
      <form
        className="mt-8 grid gap-4"
        onSubmit={handleSubmit((values) =>
          start(async () => {
            setError(null);
            const res = await registerAction(values);
            if (res && !res.ok) setError(res.error);
            if (res && res.ok && res.message) setInfo(res.message);
          }),
        )}
      >
        <Field label={t.auth.fullName} htmlFor="full_name" error={errors.full_name?.message}>
          <Input id="full_name" autoComplete="name" {...register("full_name")} aria-invalid={!!errors.full_name} />
        </Field>
        <Field label={t.auth.companyName} htmlFor="company_name" optional={t.common.optional}>
          <Input id="company_name" autoComplete="organization" {...register("company_name")} />
        </Field>
        <Field label={t.auth.email} htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" {...register("email")} aria-invalid={!!errors.email} />
        </Field>
        <Field label={t.auth.password} htmlFor="password" error={errors.password?.message} hint={t.auth.passwordHint}>
          <Input id="password" type="password" autoComplete="new-password" {...register("password")} aria-invalid={!!errors.password} />
        </Field>
        {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
        {info && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{info}</p>}
        <Button type="submit" size="lg" loading={pending}>{t.auth.register}</Button>
        <p className="text-center text-xs text-muted-foreground">{t.auth.terms}</p>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t.auth.hasAccount} <Link href="/login" className="font-medium text-foreground hover:underline">{t.auth.login}</Link>
      </p>
    </div>
  );
}
