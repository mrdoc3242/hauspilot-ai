"use client";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { useI18n } from "@/i18n/client";
import { useServerForm } from "@/hooks/use-server-form";
import { LEASE_STATUSES, leaseSchema } from "@/lib/validation/schemas";
import { createLease, updateLease } from "@/server/leases";
import { isoDate } from "@/lib/utils";

export type ApartmentOption = { id: string; label: string; property: string; monthly_rent: number; operating_costs: number };
export type TenantOption = { id: string; label: string };
export type LeaseRecord = {
  id: string; tenant_id: string; apartment_id: string; start_date: string; end_date: string | null;
  monthly_rent: number; operating_costs: number; deposit: number; payment_due_day: number;
  status: (typeof LEASE_STATUSES)[number]; notes: string | null; important_clauses: string[]; document_id: string | null;
};

export function LeaseDialog(props: {
  trigger?: React.ReactNode;
  lease?: LeaseRecord;
  apartments: ApartmentOption[];
  tenants: TenantOption[];
  defaults?: Partial<LeaseRecord>;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
}) {
  const [innerOpen, setInnerOpen] = useState(false);
  const open = props.open ?? innerOpen;
  const setOpen = props.onOpenChange ?? setInnerOpen;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {props.trigger && <DialogTrigger asChild>{props.trigger}</DialogTrigger>}
      <DialogContent wide>{open && <LeaseForm {...props} onDone={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

export function ApartmentSelect({ apartments, ...rest }: { apartments: ApartmentOption[] } & React.ComponentProps<"select">) {
  const { t } = useI18n();
  const groups = apartments.reduce<Record<string, ApartmentOption[]>>((acc, a) => ((acc[a.property] ??= []).push(a), acc), {});
  return (
    <Select {...rest}>
      <option value="">— {t.common.apartment} —</option>
      {Object.entries(groups).map(([prop, list]) => (
        <optgroup key={prop} label={prop}>
          {list.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
        </optgroup>
      ))}
    </Select>
  );
}

export function LeaseForm({ lease, apartments, tenants, defaults, onDone }: {
  lease?: LeaseRecord; apartments: ApartmentOption[]; tenants: TenantOption[]; defaults?: Partial<LeaseRecord>; onDone: () => void;
}) {
  const { t } = useI18n();
  const base = lease ?? defaults ?? {};
  const [clauses, setClauses] = useState((base.important_clauses ?? []).join("\n"));
  const { form, onSubmit, pending, errors } = useServerForm({
    schema: leaseSchema,
    defaultValues: {
      tenant_id: base.tenant_id ?? "",
      apartment_id: base.apartment_id ?? "",
      start_date: base.start_date ?? isoDate(),
      end_date: base.end_date ?? "",
      monthly_rent: (base.monthly_rent ?? "") as never,
      operating_costs: (base.operating_costs ?? 0) as never,
      deposit: (base.deposit ?? 0) as never,
      payment_due_day: (base.payment_due_day ?? 3) as never,
      status: base.status ?? "active",
      notes: base.notes ?? "",
      document_id: base.document_id ?? "",
      important_clauses: base.important_clauses ?? [],
    },
    submit: (v) => {
      const payload = { ...v, important_clauses: clauses.split("\n").map((c) => c.trim()).filter(Boolean) };
      return lease ? updateLease({ ...payload, id: lease.id }) : createLease(payload);
    },
    successMessage: lease ? t.contracts.updated : t.contracts.created,
    onSuccess: onDone,
  });
  const r = form.register;
  const aptField = r("apartment_id");
  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <DialogHeader>
        <DialogTitle>{lease ? t.common.edit : t.contracts.new}</DialogTitle>
        <DialogDescription>{t.contracts.subtitle}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.contracts.tenant} error={errors.tenant_id?.message}>
          <Select {...r("tenant_id")} aria-invalid={!!errors.tenant_id}>
            <option value="">— {t.contracts.selectTenantOrCreate} —</option>
            {tenants.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </Select>
        </Field>
        <Field label={t.contracts.apartment} error={errors.apartment_id?.message}>
          <ApartmentSelect
            apartments={apartments}
            {...aptField}
            aria-invalid={!!errors.apartment_id}
            onChange={(e) => {
              aptField.onChange(e);
              const apt = apartments.find((a) => a.id === e.target.value);
              if (apt && !lease) {
                form.setValue("monthly_rent", apt.monthly_rent as never);
                form.setValue("operating_costs", apt.operating_costs as never);
              }
            }}
          />
        </Field>
        <Field label={t.contracts.start} error={errors.start_date?.message}>
          <Input type="date" {...r("start_date")} />
        </Field>
        <Field label={t.contracts.end} hint={t.tenants.leaseEndHint} error={errors.end_date?.message}>
          <Input type="date" {...r("end_date")} />
        </Field>
        <Field label={t.tenants.monthlyRent} error={errors.monthly_rent?.message}>
          <Input type="number" step="0.01" min={0} {...r("monthly_rent")} />
        </Field>
        <Field label={t.tenants.operatingCosts} error={errors.operating_costs?.message}>
          <Input type="number" step="0.01" min={0} {...r("operating_costs")} />
        </Field>
        <Field label={t.contracts.deposit} error={errors.deposit?.message}>
          <Input type="number" step="0.01" min={0} {...r("deposit")} />
        </Field>
        <Field label={t.tenants.dueDay} error={errors.payment_due_day?.message}>
          <Input type="number" min={1} max={28} {...r("payment_due_day")} />
        </Field>
        <Field label={t.contracts.status}>
          <Select {...r("status")}>
            {LEASE_STATUSES.map((s) => <option key={s} value={s}>{t.contracts.statuses[s]}</option>)}
          </Select>
        </Field>
        <div />
        <Field label={t.contracts.clauses} optional={t.common.optional} hint="Eine Klausel pro Zeile" className="sm:col-span-2">
          <Textarea rows={3} value={clauses} onChange={(e) => setClauses(e.target.value)} />
        </Field>
        <Field label={t.common.notes} optional={t.common.optional} className="sm:col-span-2">
          <Textarea rows={2} {...r("notes")} />
        </Field>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>{t.common.cancel}</Button>
        <Button type="submit" loading={pending}>{t.common.save}</Button>
      </DialogFooter>
    </form>
  );
}
