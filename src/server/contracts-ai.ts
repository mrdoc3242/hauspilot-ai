"use server";
import { z } from "zod";
import { action, must } from "@/lib/actions";
import { uuid } from "@/lib/validation/schemas";
import { AiNotConfiguredError, aiErrorMessage, structuredCall } from "@/lib/ai/client";
import { integrations } from "@/lib/env";
import { getI18n } from "@/i18n/server";

const extractionSchema = z.object({
  tenant_names: z.array(z.string()).describe("Full names of all tenants (Mieter) named in the contract"),
  tenant_email: z.string().nullable(),
  tenant_phone: z.string().nullable(),
  property_address: z.string().nullable().describe("Street, number, postal code and city of the rented property"),
  apartment_number: z.string().nullable().describe("Apartment / Top / Wohnungsnummer"),
  start_date: z.string().nullable().describe("Lease start date as YYYY-MM-DD"),
  end_date: z.string().nullable().describe("Lease end date as YYYY-MM-DD, null if open-ended (unbefristet)"),
  monthly_rent: z.number().nullable().describe("Monthly base rent (Hauptmietzins / Kaltmiete) in EUR, without operating costs"),
  operating_costs: z.number().nullable().describe("Monthly operating cost advance (Betriebskosten / Nebenkosten) in EUR"),
  deposit: z.number().nullable().describe("Security deposit (Kaution) in EUR"),
  payment_due_day: z.number().nullable().describe("Day of month rent is due, if stated"),
  important_clauses: z.array(z.string()).describe("Short summaries of important clauses: notice periods, rent indexation (Wertsicherung/Indexmiete), pets, subletting, renovation duties, waiver of termination (Kündigungsverzicht)"),
  notes: z.array(z.string()).describe("Uncertainties: fields that were unclear, illegible or missing"),
});
export type ContractExtraction = z.infer<typeof extractionSchema>;

const SYSTEM = `You extract data from residential rental agreements (Mietverträge) from Austria and Germany.
Rules:
- Only report what is explicitly written in the document. If a value is not stated, return null. Never guess or compute values that are not stated.
- Dates as YYYY-MM-DD. Amounts as plain numbers in EUR (e.g. 850.5).
- Summarize important clauses neutrally in the document's language. Do not give legal assessments or advice.
- List anything unclear in "notes".`;

/**
 * Sends a stored contract PDF to Claude for extraction. Nothing is saved here:
 * the result is returned to the UI for the user to review and confirm.
 */
export const extractContract = action(z.object({ document_id: uuid }), async ({ document_id }, { supabase }) => {
  const { locale } = await getI18n();
  if (!integrations.anthropic()) return { ok: false, error: aiErrorMessage(new AiNotConfiguredError(), locale) };
  const doc = must(await supabase.from("documents").select("storage_path, mime_type").eq("id", document_id).single());
  if (doc.mime_type !== "application/pdf" && !doc.mime_type.startsWith("image/")) return { ok: false, error: "Unsupported file type" };
  const file = await supabase.storage.from("documents").download(doc.storage_path);
  if (file.error) throw file.error;
  const base64 = Buffer.from(await file.data.arrayBuffer()).toString("base64");
  try {
    const block =
      doc.mime_type === "application/pdf"
        ? ({ type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } } as const)
        : ({ type: "image", source: { type: "base64", media_type: doc.mime_type as "image/png", data: base64 } } as const);
    const result = await structuredCall({
      system: SYSTEM,
      content: [block, { type: "text", text: "Extract the rental agreement data." }],
      schema: extractionSchema,
      effort: "medium",
      maxTokens: 8000,
    });
    await supabase.from("documents").update({ ai_extraction: result as never }).eq("id", document_id);
    return { ok: true, data: result };
  } catch (e) {
    console.error("[extractContract]", e);
    return { ok: false, error: aiErrorMessage(e, locale) };
  }
});

const invoiceSchema = z.object({
  document_type: z.enum(["invoice", "rental_agreement", "other"]),
  vendor: z.string().nullable(),
  invoice_number: z.string().nullable(),
  invoice_date: z.string().nullable(),
  total_amount: z.number().nullable(),
  currency: z.string().nullable(),
  summary: z.string(),
  suggested_category: z.enum(["rental_agreement", "invoice", "maintenance", "property", "tenant", "other"]),
  line_items: z.array(z.object({ description: z.string(), amount: z.number().nullable() })),
});
export type DocumentAnalysis = z.infer<typeof invoiceSchema>;

/** Analyze an invoice or other document (summary + key fields). Read-only. */
export const analyzeDocument = action(z.object({ document_id: uuid }), async ({ document_id }, { supabase }) => {
  const { locale } = await getI18n();
  const doc = must(await supabase.from("documents").select("storage_path, mime_type").eq("id", document_id).single());
  const file = await supabase.storage.from("documents").download(doc.storage_path);
  if (file.error) throw file.error;
  const base64 = Buffer.from(await file.data.arrayBuffer()).toString("base64");
  try {
    const block =
      doc.mime_type === "application/pdf"
        ? ({ type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } } as const)
        : ({ type: "image", source: { type: "base64", media_type: doc.mime_type as "image/png", data: base64 } } as const);
    const result = await structuredCall({
      system: `You analyze documents uploaded to a property management app. Only report values written in the document; use null otherwise. Write the summary in ${locale === "de" ? "German" : "English"} (max. 3 sentences). No legal advice.`,
      content: [block, { type: "text", text: "Analyze this document." }],
      schema: invoiceSchema,
      effort: "low",
      maxTokens: 6000,
    });
    await supabase.from("documents").update({ ai_extraction: result as never }).eq("id", document_id);
    return { ok: true, data: result };
  } catch (e) {
    console.error("[analyzeDocument]", e);
    return { ok: false, error: aiErrorMessage(e, locale) };
  }
});
