"use server";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { action, must } from "@/lib/actions";
import { isoDate, paymentRecordSchema, uuid } from "@/lib/validation/schemas";
import { parseBankCsv } from "@/lib/payments/csv";
import { findBestMatch, type OpenPayment } from "@/lib/payments/match";
import { fmt } from "@/i18n";
import { toNumber } from "@/lib/utils";

function rv() {
  revalidatePath("/payments");
  revalidatePath("/dashboard");
  revalidatePath("/tenants", "layout");
}

export const generatePayments = action(z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) }), async ({ month }, { supabase, orgId, t }) => {
  const count = must(await supabase.rpc("generate_payments_for_month", { p_org: orgId, p_month: `${month}-01` })) as unknown as number;
  rv();
  return { ok: true, data: { count }, message: count ? fmt(t.payments.generated, { count }) : t.payments.generatedNone };
});

export const recordPayment = action(paymentRecordSchema, async (input, { supabase, orgId, user, t }) => {
  must(await supabase.from("payments").select("id").eq("id", input.payment_id).single());
  must(await supabase.from("payment_records").insert({ ...input, organization_id: orgId, created_by: user.id }).select("id").single());
  rv();
  return { ok: true, message: t.payments.recorded };
});

export const deletePaymentRecord = action(z.object({ id: uuid }), async ({ id }, { supabase }) => {
  const rec = must(await supabase.from("payment_records").delete().eq("id", id).select("bank_transaction_id").single());
  if (rec.bank_transaction_id) await supabase.from("bank_transactions").update({ match_status: "unmatched" }).eq("id", rec.bank_transaction_id);
  rv();
  return { ok: true };
});

export const getPaymentRecords = action(z.object({ payment_id: uuid }), async ({ payment_id }, { supabase }) => {
  const { data } = await supabase.from("payment_records").select("*").eq("payment_id", payment_id).order("paid_on");
  return { ok: true, data: data ?? [] };
});

async function loadOpenPayments(supabase: Parameters<Parameters<typeof action>[1]>[1]["supabase"]): Promise<OpenPayment[]> {
  const { data } = await supabase
    .from("payments")
    .select("id, period_month, due_date, amount_due, amount_paid, tenants(first_name, last_name), apartments(unit_number)")
    .neq("status", "paid");
  return (data ?? []).map((p) => ({
    id: p.id,
    period_month: p.period_month,
    due_date: p.due_date,
    amount_due: toNumber(p.amount_due),
    amount_paid: toNumber(p.amount_paid),
    tenant_first_name: p.tenants?.first_name ?? "",
    tenant_last_name: p.tenants?.last_name ?? "",
    unit_number: p.apartments?.unit_number ?? "",
  }));
}

/** Import a bank CSV: parse, de-duplicate, store and suggest matches. Nothing is booked automatically. */
export const importBankCsv = action(z.object({ csv: z.string().min(10).max(5_000_000) }), async ({ csv }, { supabase, orgId, t }) => {
  let parsed;
  try {
    parsed = parseBankCsv(csv);
  } catch (e) {
    const msg = e instanceof Error && e.message.startsWith("CSV_COLUMNS_MISSING")
      ? `CSV: Spalten für Datum und Betrag nicht gefunden. ${e.message.replace("CSV_COLUMNS_MISSING: ", "")}`
      : t.common.error;
    return { ok: false, error: msg };
  }
  const batch = crypto.randomUUID();
  const rows = parsed.transactions.map((tx) => ({
    ...tx,
    organization_id: orgId,
    import_batch_id: batch,
    dedupe_hash: createHash("sha256").update([tx.booking_date, tx.amount.toFixed(2), tx.reference ?? "", tx.counterparty ?? "", tx.iban ?? ""].join("|")).digest("hex"),
  }));
  // Drop duplicates already imported earlier.
  const hashes = rows.map((r) => r.dedupe_hash);
  const { data: existing } = hashes.length ? await supabase.from("bank_transactions").select("dedupe_hash").in("dedupe_hash", hashes) : { data: [] };
  const seen = new Set((existing ?? []).map((e) => e.dedupe_hash));
  const fresh = rows.filter((r) => (seen.has(r.dedupe_hash) ? false : (seen.add(r.dedupe_hash), true)));

  const open = await loadOpenPayments(supabase);
  const claimed = new Set<string>();
  let suggested = 0;
  const toInsert = fresh.map((r) => {
    const m = findBestMatch(r, open, claimed);
    if (m) { claimed.add(m.payment_id); suggested++; }
    return { ...r, match_status: m ? "suggested" : "unmatched", suggested_payment_id: m?.payment_id ?? null, match_score: m?.score ?? null, match_reason: m?.reason ?? null };
  });
  if (toInsert.length) must(await supabase.from("bank_transactions").insert(toInsert).select("id"));
  rv();
  return {
    ok: true,
    data: { imported: toInsert.length, duplicates: rows.length - fresh.length, suggested, skippedOutgoing: parsed.skippedOutgoing, invalid: parsed.invalidRows },
    message: fmt(t.payments.imported, { count: toInsert.length, duplicates: rows.length - fresh.length, suggested }),
  };
});

/** User confirms a match: books the transaction as a receipt on the expected payment. */
export const confirmMatch = action(z.object({ transaction_id: uuid, payment_id: uuid }), async ({ transaction_id, payment_id }, { supabase, orgId, user }) => {
  const tx = must(await supabase.from("bank_transactions").select("*").eq("id", transaction_id).single());
  if (tx.match_status === "matched") return { ok: false, error: "Bereits zugeordnet / already matched" };
  must(await supabase.from("payments").select("id").eq("id", payment_id).single());
  must(
    await supabase.from("payment_records").insert({
      organization_id: orgId,
      payment_id,
      amount: tx.amount,
      paid_on: tx.booking_date,
      method: "bank_transfer",
      bank_transaction_id: tx.id,
      note: [tx.counterparty, tx.reference].filter(Boolean).join(" · ").slice(0, 500) || null,
      created_by: user.id,
    }).select("id").single(),
  );
  must(await supabase.from("bank_transactions").update({ match_status: "matched", suggested_payment_id: payment_id }).eq("id", tx.id).select("id").single());
  rv();
  return { ok: true };
});

export const ignoreTransaction = action(z.object({ transaction_id: uuid, ignore: z.boolean() }), async ({ transaction_id, ignore }, { supabase }) => {
  must(await supabase.from("bank_transactions").update({ match_status: ignore ? "ignored" : "unmatched" }).eq("id", transaction_id).neq("match_status", "matched").select("id").single());
  rv();
  return { ok: true };
});

export const rematchTransactions = action(z.object({}), async (_i, { supabase }) => {
  const { data: txs } = await supabase.from("bank_transactions").select("*").in("match_status", ["unmatched", "suggested"]);
  const open = await loadOpenPayments(supabase);
  const claimed = new Set<string>();
  let suggested = 0;
  for (const tx of txs ?? []) {
    const m = findBestMatch({ booking_date: tx.booking_date, amount: toNumber(tx.amount), counterparty: tx.counterparty, reference: tx.reference }, open, claimed);
    if (m) { claimed.add(m.payment_id); suggested++; }
    await supabase.from("bank_transactions").update({ match_status: m ? "suggested" : "unmatched", suggested_payment_id: m?.payment_id ?? null, match_score: m?.score ?? null, match_reason: m?.reason ?? null }).eq("id", tx.id);
  }
  rv();
  return { ok: true, data: { suggested } };
});
void isoDate;
