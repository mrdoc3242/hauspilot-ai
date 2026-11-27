"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { useI18n } from "@/i18n/client";
import { useServerForm } from "@/hooks/use-server-form";
import { tenantSchema } from "@/lib/validation/schemas";
import { createTenant, updateTenant } from "@/server/tenants";
import { ApartmentSelect, type ApartmentOption } from "./lease-dialog";
import { isoDate } from "@/lib/utils";
import { z } from "zod";

type Tenant = { id: string; first_name: string; last_name: string; email: string | null; phone: string | null; notes: string | null };

export function TenantDialog({ tenant, apartments, trigger }: { tenant?: Tenant; apartments: ApartmentOption[]; trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent wide>
        {open && (tenant ? <EditTenantForm tenant={tenant} onDone={() => setOpen(false)} /> : <CreateTenantForm apartments={apartments} onDone={() => setOpen(false)} />)}
      </DialogContent>
    </Dialog>
  );
}

function ContactFields({ r, errors }: { r: ReturnType<typeof useServerForm>["form"]["register"]; errors: Record<string, { message?: string } | undefined> }) {
  const { t } = useI18n();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={t.tenants.firstName} error={errors.first_name?.message}><Input {...r("first_name")} aria-invalid={!!errors.first_name} /></Field>
      <Field label={t.tenants.lastName} error={errors.last_name?.message}><Input {...r("last_name")} aria-invalid={!!errors.last_name} /></Field>
      <Field label={t.tenants.email} optional={t.common.optional} error={errors.email?.message}><Input type="email" {...r("email")} aria-invalid={!!errors.email} /></Field>
      <Field label={t.tenants.phone} optional={t.common.optional} error={errors.phone?.message}><Input type="tel" {...r("phone")} /></Field>
      <Field label={t.tenants.notes} optional={t.common.optional} className="sm:col-span-2"><Textarea rows={2} {...r("notes")} /></Field>
    </div>
  );
}

function CreateTenantForm({ apartments, onDone }: { apartments: ApartmentOption[]; onDone: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const { form, onSubmit, pending, errors } = useServerForm({
    schema: tenantSchema,
    defaultValues: {
      first_name: "", last_name: "", email: "", phone: "", notes: "",
      apartment_id: "", start_date: isoDate(), end_date: "",
      monthly_rent: "" as never, operating_costs: "" as never, deposit: "" as never, payment_due_day: 3 as never,
    },
    submit: createTenant,
    successMessage: t.tenants.created,
    onSuccess: (d) => { onDone(); const id = (d as { id?: string })?.id; if (id) router.push(`/tenants/${id}`); },
  });
  const r = form.register;
  const apt = form.watch("apartment_id");
  const aptField = r("apartment_id");
  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <DialogHeader><DialogTitle>{t.tenants.new}</DialogTitle><DialogDescription>{t.tenants.subtitle}</DialogDescription></DialogHeader>
      <ContactFields r={r as never} errors={errors} />
      <Separator />
      <div>
        <h4 className="text-sm font-semibold">{t.tenants.assignSection}</h4>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{t.tenants.assignHint}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.tenants.apartment} optional={t.common.optional} className="sm:col-span-2">
          <ApartmentSelect apartments={apartments} {...aptField} onChange={(e) => {
            aptField.onChange(e);
            const a = apartments.find((x) => x.id === e.target.value);
            if (a) { form.setValue("monthly_rent", a.monthly_rent as never); form.setValue("operating_costs", a.operating_costs as never); }
          }} />
        </Field>
        {apt ? (
          <>
            <Field label={t.tenants.leaseStart} error={errors.start_date?.message}><Input type="date" {...r("start_date")} /></Field>
            <Field label={t.tenants.leaseEnd} hint={t.tenants.leaseEndHint} error={errors.end_date?.message}><Input type="date" {...r("end_date")} /></Field>
            <Field label={t.tenants.monthlyRent} error={errors.monthly_rent?.message}><Input type="number" step="0.01" {...r("monthly_rent")} /></Field>
            <Field label={t.tenants.operatingCosts} error={errors.operating_costs?.message}><Input type="number" step="0.01" {...r("operating_costs")} /></Field>
            <Field label={t.tenants.deposit} error={errors.deposit?.message}><Input type="number" step="0.01" {...r("deposit")} /></Field>
            <Field label={t.tenants.dueDay} error={errors.payment_due_day?.message}><Input type="number" min={1} max={28} {...r("payment_due_day")} /></Field>
          </>
        ) : null}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>{t.common.cancel}</Button>
        <Button type="submit" loading={pending}>{t.common.save}</Button>
      </DialogFooter>
    </form>
  );
}

const editSchema = z.object({
  first_name: z.string().trim().min(1, "Pflichtfeld").max(100),
  last_name: z.string().trim().min(1, "Pflichtfeld").max(100),
  email: z.string().trim().email("Ungültige E-Mail-Adresse").or(z.literal("")),
  phone: z.string().max(50),
  notes: z.string().max(5000),
});

function EditTenantForm({ tenant, onDone }: { tenant: Tenant; onDone: () => void }) {
  const { t } = useI18n();
  const { form, onSubmit, pending, errors } = useServerForm({
    schema: editSchema,
    defaultValues: { first_name: tenant.first_name, last_name: tenant.last_name, email: tenant.email ?? "", phone: tenant.phone ?? "", notes: tenant.notes ?? "" },
    submit: (v) => updateTenant({ ...v, id: tenant.id }),
    successMessage: t.tenants.updated,
    onSuccess: onDone,
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <DialogHeader><DialogTitle>{t.tenants.edit}</DialogTitle></DialogHeader>
      <ContactFields r={form.register as never} errors={errors} />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>{t.common.cancel}</Button>
        <Button type="submit" loading={pending}>{t.common.save}</Button>
      </DialogFooter>
    </form>
  );
}
