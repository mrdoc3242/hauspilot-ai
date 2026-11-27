"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { action, must } from "@/lib/actions";
import { apartmentSchema, propertySchema, uuid } from "@/lib/validation/schemas";

export const createProperty = action(propertySchema, async (input, { supabase, orgId, t }) => {
  const row = must(await supabase.from("properties").insert({ ...input, organization_id: orgId }).select("id").single());
  revalidatePath("/properties");
  return { ok: true, data: { id: row.id }, message: t.properties.created };
});

export const updateProperty = action(propertySchema.extend({ id: uuid }), async ({ id, ...input }, { supabase }) => {
  must(await supabase.from("properties").update(input).eq("id", id).select("id").single());
  revalidatePath(`/properties/${id}`);
  revalidatePath("/properties");
  return { ok: true };
});

export const deleteProperty = action(z.object({ id: uuid }), async ({ id }, { supabase }) => {
  const { data: prop } = await supabase.from("properties").select("image_path").eq("id", id).maybeSingle();
  const { data: docs } = await supabase.from("documents").select("storage_path").eq("property_id", id);
  must(await supabase.from("properties").delete().eq("id", id).select("id").single());
  if (prop?.image_path) await supabase.storage.from("property-images").remove([prop.image_path]);
  void docs; // documents are kept (property link set to NULL) — they may still be relevant
  revalidatePath("/properties");
  return { ok: true };
});

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function uploadPropertyImage(formData: FormData) {
  const run = action(z.object({ id: uuid }), async ({ id }, { supabase, orgId, t }) => {
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) return { ok: false, error: t.common.error };
    if (!IMAGE_TYPES.includes(file.type)) return { ok: false, error: t.documents.badType };
    if (file.size > 10 * 1024 * 1024) return { ok: false, error: t.documents.tooLarge };
    const { data: prop } = await supabase.from("properties").select("id,image_path").eq("id", id).single();
    if (!prop) return { ok: false, error: t.common.error };
    const ext = file.type.split("/")[1];
    const path = `${orgId}/properties/${id}/${crypto.randomUUID()}.${ext}`;
    const up = await supabase.storage.from("property-images").upload(path, file, { contentType: file.type });
    if (up.error) throw up.error;
    must(await supabase.from("properties").update({ image_path: path }).eq("id", id).select("id").single());
    if (prop.image_path) await supabase.storage.from("property-images").remove([prop.image_path]);
    revalidatePath(`/properties/${id}`);
    revalidatePath("/properties");
    return { ok: true };
  });
  return run({ id: String(formData.get("id")) });
}

export const createApartment = action(apartmentSchema, async (input, { supabase, orgId }) => {
  const row = must(await supabase.from("apartments").insert({ ...input, organization_id: orgId }).select("id").single());
  revalidatePath(`/properties/${input.property_id}`);
  return { ok: true, data: { id: row.id } };
});

export const updateApartment = action(apartmentSchema.extend({ id: uuid }), async ({ id, ...input }, { supabase }) => {
  must(await supabase.from("apartments").update(input).eq("id", id).select("id").single());
  revalidatePath(`/properties/${input.property_id}`);
  return { ok: true };
});

export const deleteApartment = action(z.object({ id: uuid }), async ({ id }, { supabase }) => {
  const row = must(await supabase.from("apartments").delete().eq("id", id).select("property_id").single());
  revalidatePath(`/properties/${row.property_id}`);
  return { ok: true };
});
