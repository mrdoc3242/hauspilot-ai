"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { useI18n } from "@/i18n/client";
import { useServerForm } from "@/hooks/use-server-form";
import { MAINTENANCE_CATEGORIES, MAINTENANCE_PRIORITIES, MAINTENANCE_STATUSES, maintenanceSchema, type MaintenanceInput } from "@/lib/validation/schemas";
import { aiCategorizeMaintenance, createMaintenance, updateMaintenance, type CategorizeSuggestion } from "@/server/maintenance";

export type MaintOptions = {
  properties: { id: string; name: string }[];
  apartments: { id: string; label: string; property_id: string }[];
  tenants: { id: string; label: string }[];
  contractors: { id: string; label: string }[];
  aiEnabled: boolean;
};
export type Ticket = {
  id: string; property_id: string; apartment_id: string | null; tenant_id: string | null; contractor_id: string | null;
  title: string; description: string | null; category: MaintenanceInput["category"]; priority: MaintenanceInput["priority"]; status: MaintenanceInput["status"];
  due_date: string | null; estimated_cost: number | null; actual_cost: number | null;
};

export function MaintenanceDialog({ ticket, options, trigger, open: openProp, onOpenChange }: { ticket?: Ticket; options: MaintOptions; trigger?: React.ReactNode; open?: boolean; onOpenChange?: (o: boolean) => void }) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = onOpenChange ?? setOpenState;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent wide>{open && <MaintenanceForm ticket={ticket} options={options} onDone={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

function MaintenanceForm({ ticket, options, onDone }: { ticket?: Ticket; options: MaintOptions; onDone: () => void }) {
  const { t } = useI18n();
  const [suggestion, setSuggestion] = useState<CategorizeSuggestion | null>(null);
  const [aiPending, startAi] = useTransition();
  const { form, onSubmit, pending, errors } = useServerForm({
    schema: maintenanceSchema,
    defaultValues: {
      property_id: ticket?.property_id ?? options.properties[0]?.id ?? "",
      apartment_id: ticket?.apartment_id ?? "",
      tenant_id: ticket?.tenant_id ?? "",
      contractor_id: ticket?.contractor_id ?? "",
      title: ticket?.title ?? "",
      description: ticket?.description ?? "",
      category: ticket?.category ?? "general",
      priority: ticket?.priority ?? "medium",
      status: ticket?.status ?? "new",
      due_date: ticket?.due_date ?? "",
      estimated_cost: (ticket?.estimated_cost ?? "") as never,
      actual_cost: (ticket?.actual_cost ?? "") as never,
    },
    submit: (v) => (ticket ? updateMaintenance({ ...v, id: ticket.id }) : createMaintenance(v)),
    successMessage: ticket ? t.maintenance.updated : t.maintenance.created,
    onSuccess: onDone,
  });
  const r = form.register;
  const propertyId = form.watch("property_id");
  const apts = options.apartments.filter((a) => a.property_id === propertyId);

  const categorize = () =>
    startAi(async () => {
      const res = await aiCategorizeMaintenance({ title: form.getValues("title") ?? "", description: String(form.getValues("description") ?? "") });
      if (res.ok && res.data) setSuggestion(res.data);
      else if (!res.ok) toast.error(res.error);
    });

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <DialogHeader><DialogTitle>{ticket ? t.maintenance.edit : t.maintenance.new}</DialogTitle></DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.maintenance.titleField} error={errors.title?.message} className="sm:col-span-2">
          <Input {...r("title")} placeholder="z. B. Wasserhahn in der Küche tropft" aria-invalid={!!errors.title} />
        </Field>
        <Field label={t.maintenance.description} optional={t.common.optional} className="sm:col-span-2">
          <Textarea rows={3} {...r("description")} />
        </Field>
        {options.aiEnabled && (
          <div className="sm:col-span-2">
            <Button type="button" variant="outline" size="sm" onClick={categorize} loading={aiPending}><Sparkles className="text-brand" /> {t.maintenance.aiCategorize}</Button>
            {suggestion && (
              <div className="mt-3 flex flex-col gap-2 rounded-lg border border-brand/20 bg-brand-soft/50 p-3 text-[13px] sm:flex-row sm:items-center">
                <div className="flex-1">
                  <span className="font-medium">{t.maintenance.aiSuggestion}: </span>
                  {t.maintenance.categories[suggestion.category]} · {t.maintenance.priorities[suggestion.priority]}
                  {suggestion.suggested_trade ? ` · ${suggestion.suggested_trade}` : ""}
                  <div className="text-muted-foreground">{suggestion.reasoning}</div>
                </div>
                <Button type="button" size="sm" onClick={() => { form.setValue("category", suggestion.category); form.setValue("priority", suggestion.priority); setSuggestion(null); }}>{t.maintenance.apply}</Button>
              </div>
            )}
          </div>
        )}
        <Field label={t.maintenance.property} error={errors.property_id?.message}>
          <Select {...r("property_id")}>{options.properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
        </Field>
        <Field label={t.maintenance.apartment} optional={t.common.optional}>
          <Select {...r("apartment_id")}><option value="">—</option>{apts.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</Select>
        </Field>
        <Field label={t.maintenance.category}>
          <Select {...r("category")}>{MAINTENANCE_CATEGORIES.map((c) => <option key={c} value={c}>{t.maintenance.categories[c]}</option>)}</Select>
        </Field>
        <Field label={t.maintenance.priority}>
          <Select {...r("priority")}>{MAINTENANCE_PRIORITIES.map((c) => <option key={c} value={c}>{t.maintenance.priorities[c]}</option>)}</Select>
        </Field>
        <Field label={t.maintenance.status}>
          <Select {...r("status")}>{MAINTENANCE_STATUSES.map((c) => <option key={c} value={c}>{t.maintenance.statuses[c]}</option>)}</Select>
        </Field>
        <Field label={t.maintenance.contractor} optional={t.common.optional}>
          <Select {...r("contractor_id")}><option value="">{t.maintenance.unassigned}</option>{options.contractors.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select>
        </Field>
        <Field label={t.maintenance.tenant} optional={t.common.optional}>
          <Select {...r("tenant_id")}><option value="">—</option>{options.tenants.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select>
        </Field>
        <Field label={t.maintenance.dueDate} optional={t.common.optional}><Input type="date" {...r("due_date")} /></Field>
        <Field label={t.maintenance.estimatedCost} optional={t.common.optional} error={errors.estimated_cost?.message}><Input type="number" step="0.01" min={0} {...r("estimated_cost")} /></Field>
        <Field label={t.maintenance.actualCost} optional={t.common.optional} error={errors.actual_cost?.message}><Input type="number" step="0.01" min={0} {...r("actual_cost")} /></Field>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>{t.common.cancel}</Button>
        <Button type="submit" loading={pending}>{t.common.save}</Button>
      </DialogFooter>
    </form>
  );
}
