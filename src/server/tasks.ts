"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { action, must } from "@/lib/actions";
import { TASK_STATUSES, taskSchema, uuid } from "@/lib/validation/schemas";

function rv() {
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}

const withSource = taskSchema.extend({ source: z.enum(["manual", "ai"]).default("manual") });

export const createTask = action(withSource, async (input, { supabase, orgId, user, t }) => {
  const row = must(
    await supabase
      .from("tasks")
      .insert({ ...input, organization_id: orgId, created_by: user.id, completed_at: input.status === "done" ? new Date().toISOString() : null })
      .select("id")
      .single(),
  );
  rv();
  return { ok: true, data: { id: row.id }, message: t.tasks.created };
});

export const updateTask = action(taskSchema.extend({ id: uuid }), async ({ id, ...input }, { supabase, t }) => {
  const prev = must(await supabase.from("tasks").select("status, completed_at").eq("id", id).single());
  const completed_at = input.status === "done" ? prev.completed_at ?? new Date().toISOString() : null;
  must(await supabase.from("tasks").update({ ...input, completed_at }).eq("id", id).select("id").single());
  rv();
  return { ok: true, message: t.tasks.updated };
});

export const setTaskStatus = action(z.object({ id: uuid, status: z.enum(TASK_STATUSES) }), async ({ id, status }, { supabase }) => {
  must(
    await supabase
      .from("tasks")
      .update({ status, completed_at: status === "done" ? new Date().toISOString() : null })
      .eq("id", id)
      .select("id")
      .single(),
  );
  rv();
  return { ok: true };
});

export const deleteTask = action(z.object({ id: uuid }), async ({ id }, { supabase, t }) => {
  must(await supabase.from("tasks").delete().eq("id", id).select("id").single());
  rv();
  return { ok: true, message: t.tasks.deleted };
});
