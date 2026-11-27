"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { action, must } from "@/lib/actions";
import { leaseSchema, uuid } from "@/lib/validation/schemas";
import { monthStart } from "@/lib/utils";

function revalidateLeaseViews(tenantId?: string) {
  revalidatePath("/contracts");
  revalidatePath("/tenants");
  revalidatePath("/payments");
  revalidatePath("/dashboard");
  if (tenantId) revalidatePath(`/tenants/${tenantId}`);
}

export const createLease = action(leaseSchema, async (input, { supabase, orgId, t }) => {
  const row = must(await supabase.from("leases").insert({ ...input, organization_id: orgId }).select("id, apartment_id").single());
  if (input.document_id) {
    await supabase.from("documents").update({ lease_id: row.id, tenant_id: input.tenant_id, apartment_id: row.apartment_id }).eq("id", input.document_id);
  }
  // Create the expected payment for the current month right away.
  if (input.status === "active") await supabase.rpc("generate_payments_for_month", { p_org: orgId, p_month: monthStart() });
  revalidateLeaseViews(input.tenant_id);
  return { ok: true, data: { id: row.id }, message: t.contracts.created };
});

export const updateLease = action(leaseSchema.extend({ id: uuid }), async ({ id, ...input }, { supabase }) => {
  must(await supabase.from("leases").update(input).eq("id", id).select("id").single());
  revalidateLeaseViews(input.tenant_id);
  return { ok: true };
});

export const terminateLease = action(z.object({ id: uuid, end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }), async ({ id, end_date }, { supabase }) => {
  const lease = must(await supabase.from("leases").select("start_date, tenant_id").eq("id", id).single());
  if (end_date < lease.start_date) return { ok: false, error: "Ende vor Beginn / End before start" };
  must(await supabase.from("leases").update({ end_date, status: "terminated" }).eq("id", id).select("id").single());
  revalidateLeaseViews(lease.tenant_id);
  return { ok: true };
});

export const deleteLease = action(z.object({ id: uuid }), async ({ id }, { supabase }) => {
  const row = must(await supabase.from("leases").delete().eq("id", id).select("tenant_id").single());
  revalidateLeaseViews(row.tenant_id);
  return { ok: true };
});
