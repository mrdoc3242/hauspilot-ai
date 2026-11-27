"use client";
import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Calendar, Check, MoreHorizontal, Pencil, Sparkles, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/app/status-badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TaskDialog, type TaskOptions } from "@/components/forms/task-dialog";
import { useI18n } from "@/i18n/client";
import { deleteTask, setTaskStatus } from "@/server/tasks";
import { TASK_STATUSES } from "@/lib/validation/schemas";
import { cn, formatDate } from "@/lib/utils";

export type TaskRow = {
  id: string; title: string; description: string | null; due_date: string | null; priority: "low" | "medium" | "high"; status: (typeof TASK_STATUSES)[number];
  source: string; property_id: string | null; tenant_id: string | null; maintenance_request_id: string | null; completed_at: string | null; context: string;
};

export function TaskGroups({ groups, options }: { groups: Record<"overdue" | "upcoming" | "noDate" | "done", TaskRow[]>; options: TaskOptions }) {
  const { t } = useI18n();
  const sections = [
    { key: "overdue", title: t.tasks.overdue, rows: groups.overdue, tone: "text-red-600" },
    { key: "upcoming", title: t.tasks.upcoming, rows: groups.upcoming, tone: "" },
    { key: "noDate", title: t.tasks.noDate, rows: groups.noDate, tone: "" },
    { key: "done", title: t.tasks.completed, rows: groups.done, tone: "text-muted-foreground" },
  ] as const;
  const any = sections.some((s) => s.rows.length);
  if (!any) return <Card className="p-10 text-center text-sm text-muted-foreground">{t.common.noResults}</Card>;
  return (
    <div className="grid gap-6">
      {sections.filter((s) => s.rows.length).map((s) => (
        <section key={s.key} aria-label={s.title}>
          <h2 className={cn("mb-2 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide", s.tone)}>{s.title} <span className="font-normal text-muted-foreground">{s.rows.length}</span></h2>
          <Card className="divide-y p-0">
            {s.rows.map((r) => <TaskItem key={r.id} task={r} options={options} overdue={s.key === "overdue"} />)}
          </Card>
        </section>
      ))}
    </div>
  );
}

function TaskItem({ task, options, overdue }: { task: TaskRow; options: TaskOptions; overdue: boolean }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [, start] = useTransition();
  const [status, setOptimistic] = useOptimistic(task.status);
  const [editing, setEditing] = useState(false);
  const done = status === "done";
  const toggle = () =>
    start(async () => {
      const next = done ? "open" : "done";
      setOptimistic(next);
      const r = await setTaskStatus({ id: task.id, status: next });
      if (!r.ok) toast.error(r.error);
      router.refresh();
    });
  return (
    <div className="flex items-start gap-3 px-4 py-3" data-testid="task-item">
      <button
        type="button"
        onClick={toggle}
        aria-label={done ? t.tasks.statuses.open : t.tasks.statuses.done}
        aria-pressed={done}
        className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition", done ? "border-emerald-500 bg-emerald-500 text-white" : "border-muted-foreground/40 hover:border-emerald-500")}
      >
        {done && <Check className="size-3" strokeWidth={3} />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("font-medium", done && "text-muted-foreground line-through")}>{task.title}</span>
          {task.source === "ai" && <span className="inline-flex items-center gap-1 text-[11px] text-violet-600"><Sparkles className="size-3" /> {t.tasks.sources.ai}</span>}
        </div>
        {task.description && <p className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">{task.description}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted-foreground">
          {task.due_date && <span className={cn("inline-flex items-center gap-1", overdue && "font-medium text-red-600")}><Calendar className="size-3" /> {formatDate(task.due_date, locale)}</span>}
          {task.context && <span>{task.context}</span>}
          {status === "in_progress" && <StatusBadge kind="task" value="in_progress" />}
        </div>
      </div>
      <StatusBadge kind="priority" value={task.priority} className="hidden sm:inline-flex" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={t.common.actions}><MoreHorizontal /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setEditing(true)}><Pencil /> {t.common.edit}</DropdownMenuItem>
          {TASK_STATUSES.filter((s) => s !== status).map((s) => (
            <DropdownMenuItem key={s} onSelect={() => start(async () => { setOptimistic(s); const r = await setTaskStatus({ id: task.id, status: s }); if (!r.ok) toast.error(r.error); router.refresh(); })}>
              → {t.tasks.statuses[s]}
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem className="text-destructive" onSelect={() => start(async () => { const r = await deleteTask({ id: task.id }); if (r.ok) { toast.success(t.tasks.deleted); router.refresh(); } else toast.error(r.error); })}>
            <Trash2 /> {t.common.delete}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <TaskDialog task={{ ...task, status }} options={options} open={editing} onOpenChange={setEditing} />
    </div>
  );
}
