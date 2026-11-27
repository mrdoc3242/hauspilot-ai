"use client";
import { useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import { useI18n } from "@/i18n/client";
import { useServerForm } from "@/hooks/use-server-form";
import { contractorSchema, type ContractorInput } from "@/lib/validation/schemas";
import { createContractor, updateContractor } from "@/server/maintenance";

export function ContractorDialog({ contractor, trigger }: { contractor?: ContractorInput & { id: string }; trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>{open && <Form contractor={contractor} onDone={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

function Form({ contractor, onDone }: { contractor?: ContractorInput & { id: string }; onDone: () => void }) {
  const { t } = useI18n();
  const { form, onSubmit, pending, errors } = useServerForm({
    schema: contractorSchema,
    defaultValues: { name: contractor?.name ?? "", company: contractor?.company ?? "", trade: contractor?.trade ?? "", email: contractor?.email ?? "", phone: contractor?.phone ?? "", notes: contractor?.notes ?? "" },
    submit: (v) => (contractor ? updateContractor({ ...v, id: contractor.id }) : createContractor(v)),
    successMessage: contractor ? t.contractors.updated : t.contractors.created,
    onSuccess: onDone,
  });
  const r = form.register;
  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <DialogHeader><DialogTitle>{contractor ? t.contractors.edit : t.contractors.new}</DialogTitle></DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.contractors.name} error={errors.name?.message}><Input {...r("name")} aria-invalid={!!errors.name} /></Field>
        <Field label={t.contractors.company} optional={t.common.optional}><Input {...r("company")} /></Field>
        <Field label={t.contractors.trade} optional={t.common.optional}><Input {...r("trade")} placeholder="Installateur" /></Field>
        <Field label={t.common.phone} optional={t.common.optional}><Input type="tel" {...r("phone")} /></Field>
        <Field label={t.common.email} optional={t.common.optional} error={errors.email?.message} className="sm:col-span-2"><Input type="email" {...r("email")} /></Field>
        <Field label={t.common.notes} optional={t.common.optional} className="sm:col-span-2"><Textarea rows={2} {...r("notes")} /></Field>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>{t.common.cancel}</Button>
        <Button type="submit" loading={pending}>{t.common.save}</Button>
      </DialogFooter>
    </form>
  );
}
