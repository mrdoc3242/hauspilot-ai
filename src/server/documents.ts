"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { action, must } from "@/lib/actions";
import { DOCUMENT_CATEGORIES, optUuid, uuid } from "@/lib/validation/schemas";

const ALLOWED_DOC_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic"];
const MAX_SIZE = 20 * 1024 * 1024;

const metaSchema = z.object({
  category: z.enum(DOCUMENT_CATEGORIES),
  name: z.string().trim().max(300).optional(),
  property_id: optUuid,
  apartment_id: optUuid,
  tenant_id: optUuid,
  lease_id: optUuid,
  maintenance_request_id: optUuid,
});

function sanitizeFilename(name: string) {
  return name.normalize("NFKD").replace(/[^\w.\-]+/g, "_").slice(-120) || "file";
}

/** Upload a file into the org's private folder and create the document row. */
export async function uploadDocument(formData: FormData) {
  const raw = Object.fromEntries(
    ["category", "name", "property_id", "apartment_id", "tenant_id", "lease_id", "maintenance_request_id"].map((k) => [k, formData.get(k) ?? undefined]),
  );
  const run = action(metaSchema, async (meta, { supabase, orgId, user, t }) => {
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) return { ok: false, error: t.common.error };
    if (!ALLOWED_DOC_TYPES.includes(file.type)) return { ok: false, error: t.documents.badType };
    if (file.size > MAX_SIZE) return { ok: false, error: t.documents.tooLarge };

    const path = `${orgId}/${meta.category}/${crypto.randomUUID()}-${sanitizeFilename(file.name)}`;
    const up = await supabase.storage.from("documents").upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) throw up.error;

    const ins = await supabase
      .from("documents")
      .insert({
        organization_id: orgId,
        category: meta.category,
        name: meta.name || file.name,
        storage_path: path,
        mime_type: file.type,
        size_bytes: file.size,
        property_id: meta.property_id,
        apartment_id: meta.apartment_id,
        tenant_id: meta.tenant_id,
        lease_id: meta.lease_id,
        maintenance_request_id: meta.maintenance_request_id,
        uploaded_by: user.id,
      })
      .select("id")
      .single();
    if (ins.error) {
      await supabase.storage.from("documents").remove([path]);
      throw ins.error;
    }
    revalidatePath("/documents");
    if (meta.tenant_id) revalidatePath(`/tenants/${meta.tenant_id}`);
    if (meta.property_id) revalidatePath(`/properties/${meta.property_id}`);
    revalidatePath("/maintenance");
    return { ok: true, data: { id: ins.data.id, path }, message: t.documents.uploaded };
  });
  return run(raw as z.input<typeof metaSchema>);
}

export const deleteDocument = action(z.object({ id: uuid }), async ({ id }, { supabase }) => {
  const doc = must(await supabase.from("documents").select("storage_path").eq("id", id).single());
  must(await supabase.from("documents").delete().eq("id", id).select("id").single());
  await supabase.storage.from("documents").remove([doc.storage_path]);
  revalidatePath("/documents");
  revalidatePath("/maintenance");
  return { ok: true };
});

/** Updates name, category and the property/tenant links; other links (lease, ticket) stay untouched. */
export const updateDocument = action(
  z.object({ id: uuid, name: z.string().trim().min(1).max(300), category: z.enum(DOCUMENT_CATEGORIES), property_id: optUuid, tenant_id: optUuid }),
  async ({ id, ...meta }, { supabase }) => {
    must(await supabase.from("documents").update(meta).eq("id", id).select("id").single());
    revalidatePath("/documents");
    return { ok: true };
  },
);

/** Short-lived signed URL. RLS on storage.objects ensures org membership. */
export const getDocumentUrl = action(z.object({ id: uuid, download: z.boolean().optional() }), async ({ id, download }, { supabase }) => {
  const doc = must(await supabase.from("documents").select("storage_path, name").eq("id", id).single());
  const { data, error } = await supabase.storage
    .from("documents")
    .createSignedUrl(doc.storage_path, 300, download ? { download: doc.name } : undefined);
  if (error) throw error;
  return { ok: true, data: { url: data.signedUrl } };
});
