"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { action, must } from "@/lib/actions";
import { tenantSchema, uuid } from "@/lib/validation/schemas";
import { monthStart } from "@/lib/utils";

export const createTenant = action(tenantSchema, async (input, { supabase, orgId, t }) => {
  const { apartment_id, start_date, end_date, monthly_rent, operating_costs, deposit, payment_due_day, ...tenant } = input;
  const row = must(await supabase.from("tenants").insert({ ...tenant, organization_id: orgId }).select("id").single());
  if (apartment_id && start_date && monthly_rent !== null) {
    const lease = await supabase.from("leases").insert({
      organization_id: orgId,
      tenant_id: row.id,
      apartment_id,
      start_date,
      end_date,
      monthly_rent,
      operating_costs: operating_costs ?? 0,
      deposit: deposit ?? 0,
      payment_due_day: payment_due_day ?? 3,
      status: "active",
    });
    if (lease.error) {
      // Roll back the tenant so the user can fix the lease data and retry.
      await supabase.from("tenants").delete().eq("id", row.id);
      throw lease.error;
    }
    await supabase.rpc("generate_payments_for_month", { p_org: orgId, p_month: monthStart() });
  }
  revalidatePath("/tenants");
  return { ok: true, data: { id: row.id }, message: t.tenants.created };
});

const tenantUpdateSchema = z.object({
  id: uuid,
  first_name: z.string().trim().min(1).max(100),
  last_name: z.string().trim().min(1).max(100),
  email: z.preprocess((v) => (v === "" ? null : v), z.string().trim().email().nullable()),
  phone: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(50).nullable()),
  notes: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(5000).nullable()),
});

export const updateTenant = action(tenantUpdateSchema, async ({ id, ...input }, { supabase }) => {
  must(await supabase.from("tenants").update(input).eq("id", id).select("id").single());
  revalidatePath(`/tenants/${id}`);
  revalidatePath("/tenants");
  return { ok: true };
});

export const deleteTenant = action(z.object({ id: uuid }), async ({ id }, { supabase }) => {
  must(await supabase.from("tenants").delete().eq("id", id).select("id").single());
  revalidatePath("/tenants");
  revalidatePath("/dashboard");
  return { ok: true };
});
