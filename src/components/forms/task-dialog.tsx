"use client";
import { useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { useI18n } from "@/i18n/client";
import { useServerForm } from "@/hooks/use-server-form";
import { TASK_PRIORITIES, TASK_STATUSES, taskSchema, type TaskInput } from "@/lib/validation/schemas";
import { createTask, updateTask } from "@/server/tasks";

type Option = { id: string; label: string };
export type TaskOptions = { properties: Option[]; tenants: Option[] };
export type TaskRecord = TaskInput & { id: string };

export function TaskDialog({ task, options, trigger, defaults, open: controlledOpen, onOpenChange }: {
  task?: TaskRecord; options: TaskOptions; trigger?: React.ReactNode; defaults?: Partial<TaskInput>; open?: boolean; onOpenChange?: (o: boolean) => void;
}) {
  const [innerOpen, setInnerOpen] = useState(false);
  const open = controlledOpen ?? innerOpen;
  const setOpen = onOpenChange ?? setInnerOpen;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent>{open && <Form task={task} options={options} defaults={defaults} onDone={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

function Form({ task, options, defaults, onDone }: { task?: TaskRecord; options: TaskOptions; defaults?: Partial<TaskInput>; onDone: () => void }) {
  const { t } = useI18n();
  const { form, onSubmit, pending, errors } = useServerForm({
    schema: taskSchema,
    defaultValues: {
      title: task?.title ?? defaults?.title ?? "",
      description: task?.description ?? defaults?.description ?? "",
      due_date: task?.due_date ?? defaults?.due_date ?? "",
      priority: task?.priority ?? defaults?.priority ?? "medium",
      status: task?.status ?? "open",
      property_id: task?.property_id ?? defaults?.property_id ?? "",
      tenant_id: task?.tenant_id ?? defaults?.tenant_id ?? "",
      maintenance_request_id: task?.maintenance_request_id ?? defaults?.maintenance_request_id ?? "",
    },
    submit: (v) => (task ? updateTask({ ...v, id: task.id }) : createTask(v)),
    successMessage: task ? t.tasks.updated : t.tasks.created,
    onSuccess: onDone,
  });
  const r = form.register;
  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <DialogHeader><DialogTitle>{task ? t.tasks.edit : t.tasks.new}</DialogTitle></DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.tasks.titleField} error={errors.title?.message} className="sm:col-span-2"><Input {...r("title")} aria-invalid={!!errors.title} autoFocus /></Field>
        <Field label={t.tasks.description} optional={t.common.optional} className="sm:col-span-2"><Textarea rows={3} {...r("description")} /></Field>
        <Field label={t.tasks.dueDate} optional={t.common.optional} error={errors.due_date?.message}><Input type="date" {...r("due_date")} /></Field>
        <Field label={t.tasks.priority}>
          <Select {...r("priority")}>{TASK_PRIORITIES.map((p) => <option key={p} value={p}>{t.tasks.priorities[p]}</option>)}</Select>
        </Field>
        <Field label={t.common.property} optional={t.common.optional}>
          <Select {...r("property_id")}><option value="">—</option>{options.properties.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</Select>
        </Field>
        <Field label={t.common.tenant} optional={t.common.optional}>
          <Select {...r("tenant_id")}><option value="">—</option>{options.tenants.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</Select>
        </Field>
        {task && (
          <Field label={t.tasks.status}>
            <Select {...r("status")}>{TASK_STATUSES.map((s) => <option key={s} value={s}>{t.tasks.statuses[s]}</option>)}</Select>
          </Field>
        )}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>{t.common.cancel}</Button>
        <Button type="submit" loading={pending}>{t.common.save}</Button>
      </DialogFooter>
    </form>
  );
}
