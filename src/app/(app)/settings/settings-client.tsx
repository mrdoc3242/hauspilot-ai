"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { useI18n } from "@/i18n/client";
import { useServerForm } from "@/hooks/use-server-form";
import { COUNTRIES, optEmail, optText, reqText } from "@/lib/validation/schemas";
import { updateOrganization, updateProfile } from "@/server/settings";
import { updatePassword } from "@/server/auth";

const profileSchema = z.object({ full_name: reqText(200), phone: optText(50), locale: z.enum(["de", "en"]) });
const orgSchema = z.object({ name: reqText(200), country: z.enum(COUNTRIES), sender_email: optEmail });

export function ProfileForm({ defaults, email }: { defaults: z.input<typeof profileSchema>; email: string }) {
  const { t } = useI18n();
  const { form, onSubmit, pending, errors } = useServerForm({ schema: profileSchema, defaultValues: defaults, submit: updateProfile });
  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <Field label={t.common.email}><Input value={email} disabled readOnly /></Field>
      <Field label={t.settings.fullName} error={errors.full_name?.message}><Input {...form.register("full_name")} autoComplete="name" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.settings.phone} optional={t.common.optional}><Input type="tel" {...form.register("phone")} autoComplete="tel" /></Field>
        <Field label={t.settings.language}>
          <Select {...form.register("locale")}><option value="de">Deutsch</option><option value="en">English</option></Select>
        </Field>
      </div>
      <div className="flex justify-end"><Button type="submit" loading={pending}>{t.common.save}</Button></div>
    </form>
  );
}

export function OrganizationForm({ defaults, canEdit }: { defaults: z.input<typeof orgSchema>; canEdit: boolean }) {
  const { t } = useI18n();
  const { form, onSubmit, pending, errors } = useServerForm({ schema: orgSchema, defaultValues: defaults, submit: updateOrganization });
  const names: Record<(typeof COUNTRIES)[number], string> = { AT: "Österreich", DE: "Deutschland", CH: "Schweiz", OTHER: "—" };
  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <fieldset disabled={!canEdit} className="grid gap-4">
        <Field label={t.settings.orgName} error={errors.name?.message}><Input {...form.register("name")} /></Field>
        <Field label={t.settings.country}>
          <Select {...form.register("country")}>{COUNTRIES.map((c) => <option key={c} value={c}>{names[c]}</option>)}</Select>
        </Field>
        <Field label={t.settings.senderEmail} optional={t.common.optional} hint={t.settings.senderEmailHint} error={errors.sender_email?.message}>
          <Input type="email" {...form.register("sender_email")} />
        </Field>
      </fieldset>
      {canEdit ? <div className="flex justify-end"><Button type="submit" loading={pending}>{t.common.save}</Button></div> : <p className="text-[12.5px] text-muted-foreground">{t.settings.adminOnly}</p>}
    </form>
  );
}

export function PasswordForm() {
  const { t } = useI18n();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [pending, start] = useTransition();
  const mismatch = pw2.length > 0 && pw !== pw2;
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (pw.length < 8 || pw !== pw2) return;
        start(async () => {
          const r = await updatePassword({ password: pw });
          if (r.ok) { toast.success(t.auth.passwordUpdated); setPw(""); setPw2(""); } else toast.error(r.error);
        });
      }}
    >
      <Field label={t.auth.newPassword} hint={t.settings.passwordHint}><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" minLength={8} /></Field>
      <Field label={`${t.auth.newPassword} (2)`} error={mismatch ? "≠" : undefined}><Input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></Field>
      <div className="flex justify-end"><Button type="submit" loading={pending} disabled={pw.length < 8 || pw !== pw2}>{t.settings.changePassword}</Button></div>
    </form>
  );
}
