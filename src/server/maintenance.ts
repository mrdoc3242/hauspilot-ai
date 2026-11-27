"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { action, must } from "@/lib/actions";
import { MAINTENANCE_CATEGORIES, MAINTENANCE_PRIORITIES, MAINTENANCE_STATUSES, contractorSchema, maintenanceSchema, uuid } from "@/lib/validation/schemas";
import { aiErrorMessage, structuredCall } from "@/lib/ai/client";
import { getI18n } from "@/i18n/server";
import { signedUrls } from "@/lib/queries";

function rv() {
  revalidatePath("/maintenance");
  revalidatePath("/dashboard");
}

function completionFields(status: string) {
  return status === "completed" ? { completed_at: new Date().toISOString() } : { completed_at: null };
}

export const createMaintenance = action(maintenanceSchema, async (input, { supabase, orgId, user, t }) => {
  const status = input.contractor_id && input.status === "new" ? "assigned" : input.status;
  const row = must(
    await supabase
      .from("maintenance_requests")
      .insert({ ...input, status, ...completionFields(status), organization_id: orgId, created_by: user.id })
      .select("id")
      .single(),
  );
  rv();
  return { ok: true, data: { id: row.id }, message: t.maintenance.created };
});

export const updateMaintenance = action(maintenanceSchema.extend({ id: uuid }), async ({ id, ...input }, { supabase }) => {
  const prev = must(await supabase.from("maintenance_requests").select("status, completed_at").eq("id", id).single());
  const extra = prev.status !== input.status ? completionFields(input.status) : {};
  must(await supabase.from("maintenance_requests").update({ ...input, ...extra }).eq("id", id).select("id").single());
  rv();
  return { ok: true };
});

export const setMaintenanceStatus = action(z.object({ id: uuid, status: z.enum(MAINTENANCE_STATUSES) }), async ({ id, status }, { supabase }) => {
  must(await supabase.from("maintenance_requests").update({ status, ...completionFields(status) }).eq("id", id).select("id").single());
  rv();
  return { ok: true };
});

export const deleteMaintenance = action(z.object({ id: uuid }), async ({ id }, { supabase }) => {
  must(await supabase.from("maintenance_requests").delete().eq("id", id).select("id").single());
  rv();
  return { ok: true };
});

export const addMaintenanceComment = action(z.object({ request_id: uuid, body: z.string().trim().min(1).max(5000) }), async (input, { supabase, orgId, user }) => {
  must(await supabase.from("maintenance_comments").insert({ ...input, organization_id: orgId, author_id: user.id }).select("id").single());
  return { ok: true };
});

export const getMaintenanceDetail = action(z.object({ id: uuid }), async ({ id }, { supabase }) => {
  const [comments, docs, history] = await Promise.all([
    supabase.from("maintenance_comments").select("id, body, created_at, author_id").eq("request_id", id).order("created_at"),
    supabase.from("documents").select("id, name, mime_type, storage_path, created_at").eq("maintenance_request_id", id).order("created_at"),
    supabase.from("activity_log").select("id, action, summary, created_at").eq("entity_id", id).order("created_at", { ascending: false }).limit(20),
  ]);
  const authorIds = [...new Set((comments.data ?? []).map((c) => c.author_id).filter(Boolean))] as string[];
  const { data: members } = authorIds.length ? await supabase.from("profiles").select("id, full_name, email").in("id", authorIds) : { data: [] };
  const images = (docs.data ?? []).filter((d) => d.mime_type.startsWith("image/"));
  const urls = await signedUrls(supabase, "documents", images.map((d) => d.storage_path), 600);
  return {
    ok: true,
    data: {
      comments: (comments.data ?? []).map((c) => ({ ...c, author: members?.find((m) => m.id === c.author_id)?.full_name ?? members?.find((m) => m.id === c.author_id)?.email ?? "—" })),
      attachments: (docs.data ?? []).map((d) => ({ id: d.id, name: d.name, mime_type: d.mime_type, url: urls[d.storage_path] ?? null, created_at: d.created_at })),
      history: history.data ?? [],
    },
  };
});

export const createContractor = action(contractorSchema, async (input, { supabase, orgId, t }) => {
  const row = must(await supabase.from("contractors").insert({ ...input, organization_id: orgId }).select("id").single());
  revalidatePath("/maintenance");
  return { ok: true, data: { id: row.id }, message: t.contractors.created };
});

export const updateContractor = action(contractorSchema.extend({ id: uuid }), async ({ id, ...input }, { supabase }) => {
  must(await supabase.from("contractors").update(input).eq("id", id).select("id").single());
  revalidatePath("/maintenance");
  return { ok: true };
});

export const deleteContractor = action(z.object({ id: uuid }), async ({ id }, { supabase }) => {
  must(await supabase.from("contractors").delete().eq("id", id).select("id").single());
  revalidatePath("/maintenance");
  return { ok: true };
});

const categorizeSchema = z.object({
  category: z.enum(MAINTENANCE_CATEGORIES),
  priority: z.enum(MAINTENANCE_PRIORITIES),
  reasoning: z.string(),
  suggested_trade: z.string().nullable(),
});
export type CategorizeSuggestion = z.infer<typeof categorizeSchema>;

/** Suggests category + priority. The user decides whether to apply it. */
export const aiCategorizeMaintenance = action(z.object({ title: z.string().trim().min(3).max(200), description: z.string().max(5000).optional() }), async ({ title, description }) => {
  const { locale } = await getI18n();
  try {
    const res = await structuredCall({
      system:
        "You triage maintenance requests for residential rental apartments in Austria/Germany. " +
        "Pick the best category and a priority: emergency = immediate danger or severe damage (gas smell, flooding, no heating in winter, electrical hazard); " +
        "high = major loss of function; medium = needs fixing soon; low = cosmetic. " +
        `Write 'reasoning' as one short sentence in ${locale === "de" ? "German" : "English"}. suggested_trade e.g. 'Installateur', 'Elektriker'.`,
      content: `Title: ${title}\nDescription: ${description ?? "-"}`,
      schema: categorizeSchema,
      effort: "low",
      maxTokens: 2000,
    });
    return { ok: true, data: res };
  } catch (e) {
    return { ok: false, error: aiErrorMessage(e, locale) };
  }
});
