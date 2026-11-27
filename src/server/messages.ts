"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { action, must } from "@/lib/actions";
import { MESSAGE_CATEGORIES, conversationSchema, messageSchema, uuid } from "@/lib/validation/schemas";
import { EmailNotConfiguredError, sendEmail } from "@/lib/email";
import { aiErrorMessage, structuredCall } from "@/lib/ai/client";
import { getI18n } from "@/i18n/server";
import { formatCurrency, formatDate, formatMonth, toNumber } from "@/lib/utils";

function rv() {
  revalidatePath("/messages");
}

/** Simple keyword categorization (used without AI and as a fallback). */
function keywordCategory(text: string): (typeof MESSAGE_CATEGORIES)[number] {
  const s = text.toLowerCase();
  if (/(miete|zahlung|überweis|rückstand|mahnung|payment|rent|kaution|betriebskosten)/.test(s)) return "payment";
  if (/(reparatur|defekt|kaputt|wasser|heizung|schimmel|tropft|repair|broken|leak)/.test(s)) return "maintenance";
  if (/(vertrag|kündig|verlänger|contract|lease|termination)/.test(s)) return "contract";
  if (/(lärm|beschwer|nachbar|complaint|noise)/.test(s)) return "complaint";
  if (/(einzug|auszug|übergabe|schlüssel|move|keys)/.test(s)) return "move";
  return "general";
}

export const createConversation = action(conversationSchema, async (input, { supabase, orgId, user, t }) => {
  const conv = must(await supabase.from("conversations").insert({ organization_id: orgId, tenant_id: input.tenant_id, subject: input.subject, category: input.category }).select("id").single());
  const tenant = must(await supabase.from("tenants").select("email").eq("id", input.tenant_id).single());
  must(await supabase.from("messages").insert({ organization_id: orgId, conversation_id: conv.id, direction: "outbound", channel: "email", status: "draft", subject: input.subject, body: input.body, to_address: tenant.email, created_by: user.id }).select("id").single());
  rv();
  return { ok: true, data: { id: conv.id }, message: t.messages.savedDraft };
});

export const addMessage = action(messageSchema, async (input, { supabase, orgId, user }) => {
  const conv = must(await supabase.from("conversations").select("id, subject, tenants(email)").eq("id", input.conversation_id).single());
  const status = input.direction === "inbound" ? "received" : input.direction === "note" ? "received" : "draft";
  must(
    await supabase.from("messages").insert({
      organization_id: orgId,
      conversation_id: conv.id,
      direction: input.direction,
      channel: input.direction === "note" ? "internal" : "email",
      status,
      subject: input.subject ?? conv.subject,
      body: input.body,
      to_address: input.direction === "outbound" ? conv.tenants?.email ?? null : null,
      created_by: user.id,
      sent_at: input.direction === "inbound" ? new Date().toISOString() : null,
    }).select("id").single(),
  );
  await supabase.from("conversations").update({ last_message_at: new Date().toISOString() }).eq("id", conv.id);
  rv();
  return { ok: true };
});

export const updateDraft = action(z.object({ id: uuid, subject: z.string().trim().max(300).optional(), body: z.string().trim().min(1).max(20000) }), async ({ id, ...input }, { supabase }) => {
  must(await supabase.from("messages").update(input).eq("id", id).eq("status", "draft").select("id").single());
  rv();
  return { ok: true };
});

export const deleteMessage = action(z.object({ id: uuid }), async ({ id }, { supabase }) => {
  must(await supabase.from("messages").delete().eq("id", id).in("status", ["draft", "failed"]).select("id").single());
  rv();
  return { ok: true };
});

export const deleteConversation = action(z.object({ id: uuid }), async ({ id }, { supabase }) => {
  must(await supabase.from("conversations").delete().eq("id", id).select("id").single());
  rv();
  return { ok: true };
});

export const setConversationCategory = action(z.object({ id: uuid, category: z.enum(MESSAGE_CATEGORIES) }), async ({ id, category }, { supabase }) => {
  must(await supabase.from("conversations").update({ category }).eq("id", id).select("id").single());
  rv();
  return { ok: true };
});

/**
 * Sends a draft by email. Called only from an explicit user confirmation in the UI.
 * The recipient is always the tenant's stored address (never client-supplied).
 */
export const sendDraft = action(z.object({ id: uuid, confirm: z.literal(true) }), async ({ id }, { supabase, organization, t }) => {
  const msg = must(await supabase.from("messages").select("*, conversations(subject, tenants(email))").eq("id", id).single());
  if (msg.status !== "draft" && msg.status !== "failed") return { ok: false, error: "Already sent" };
  const to = msg.conversations?.tenants?.email;
  if (!to) return { ok: false, error: t.messages.noEmail };
  try {
    const providerId = await sendEmail({ to, subject: msg.subject ?? msg.conversations?.subject ?? "", text: msg.body, replyTo: organization.sender_email, orgName: organization.name });
    must(await supabase.from("messages").update({ status: "sent", sent_at: new Date().toISOString(), provider_message_id: providerId, to_address: to, error: null }).eq("id", id).select("id").single());
    await supabase.from("conversations").update({ last_message_at: new Date().toISOString() }).eq("id", msg.conversation_id);
    rv();
    return { ok: true, message: t.messages.sent };
  } catch (e) {
    if (e instanceof EmailNotConfiguredError) return { ok: false, error: t.messages.resendNotConfigured };
    const err = e instanceof Error ? e.message : String(e);
    await supabase.from("messages").update({ status: "failed", error: err.slice(0, 500) }).eq("id", id);
    rv();
    return { ok: false, error: err };
  }
});

const draftSchema = z.object({ subject: z.string(), body: z.string(), category: z.enum(MESSAGE_CATEGORIES) });

/** AI drafts a message using conversation history + tenant's real payment facts. Saved only as a draft. */
export const aiDraftReply = action(z.object({ conversation_id: uuid, instructions: z.string().trim().max(1000).optional() }), async ({ conversation_id, instructions }, { supabase, orgId, user, organization, profile }) => {
  const { locale } = await getI18n();
  const conv = must(await supabase.from("conversations").select("*, tenants(id, first_name, last_name, email)").eq("id", conversation_id).single());
  const [{ data: history }, { data: open }] = await Promise.all([
    supabase.from("messages").select("direction, body, created_at").eq("conversation_id", conversation_id).neq("direction", "note").order("created_at").limit(20),
    supabase.from("payments").select("period_month, amount_due, amount_paid, due_date, status").eq("tenant_id", conv.tenant_id).neq("status", "paid").order("period_month"),
  ]);
  const facts = {
    tenant: `${conv.tenants?.first_name} ${conv.tenants?.last_name}`,
    landlord: organization.name,
    sender_name: profile?.full_name ?? organization.name,
    open_payments: (open ?? []).map((p) => ({ month: p.period_month, due_date: p.due_date, outstanding_eur: toNumber(p.amount_due) - toNumber(p.amount_paid), status: p.status })),
    history: (history ?? []).map((m) => ({ from: m.direction === "inbound" ? "tenant" : "landlord", text: m.body.slice(0, 2000) })),
  };
  try {
    const out = await structuredCall({
      system:
        `You draft messages from a landlord/property manager to a tenant in ${locale === "de" ? "German (formal 'Sie')" : "English"}. ` +
        "Be polite, clear and concise. Only use facts from the JSON (amounts, dates). Never invent amounts, deadlines, legal consequences or fees. " +
        "Do not give legal advice and do not threaten. Sign with the sender_name. Also pick a category.",
      content: `Instructions: ${instructions || "Reply appropriately to the latest tenant message."}\n\nFacts:\n${JSON.stringify(facts)}`,
      schema: draftSchema,
      effort: "low",
      maxTokens: 4000,
    });
    must(await supabase.from("messages").insert({ organization_id: orgId, conversation_id, direction: "outbound", channel: "email", status: "draft", subject: out.subject, body: out.body, to_address: conv.tenants?.email ?? null, ai_generated: true, created_by: user.id }).select("id").single());
    if (conv.category === "general" && out.category !== "general") await supabase.from("conversations").update({ category: out.category }).eq("id", conversation_id);
    rv();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: aiErrorMessage(e, locale) };
  }
});

/** Creates a payment-reminder draft (template-based, factual) for an overdue payment. */
export const createPaymentReminder = action(z.object({ payment_id: uuid }), async ({ payment_id }, { supabase, orgId, user, organization, profile }) => {
  const { locale } = await getI18n();
  const p = must(await supabase.from("payments").select("*, tenants(id, first_name, last_name, email), apartments(unit_number, properties(name, address))").eq("id", payment_id).single());
  const outstanding = toNumber(p.amount_due) - toNumber(p.amount_paid);
  const de = locale === "de";
  const month = formatMonth(p.period_month, locale, "long");
  const subject = de ? `Zahlungserinnerung Miete ${month}` : `Payment reminder rent ${month}`;
  const body = de
    ? `Sehr geehrte/r ${p.tenants?.first_name} ${p.tenants?.last_name},\n\nbei der Durchsicht unserer Buchhaltung ist uns aufgefallen, dass für die Wohnung ${p.apartments?.unit_number} (${p.apartments?.properties?.address}) die Miete für ${month} in Höhe von ${formatCurrency(outstanding, locale)} (fällig am ${formatDate(p.due_date, locale)}) noch offen ist.\n\nSollte sich Ihre Zahlung mit diesem Schreiben überschnitten haben, betrachten Sie diese Nachricht bitte als gegenstandslos. Andernfalls bitten wir Sie, den offenen Betrag in den nächsten Tagen zu überweisen.\n\nBei Fragen stehen wir Ihnen gerne zur Verfügung.\n\nMit freundlichen Grüßen\n${profile?.full_name ?? organization.name}\n${organization.name}`
    : `Dear ${p.tenants?.first_name} ${p.tenants?.last_name},\n\nour records show that the rent for apartment ${p.apartments?.unit_number} (${p.apartments?.properties?.address}) for ${month} of ${formatCurrency(outstanding, locale)} (due ${formatDate(p.due_date, locale)}) is still outstanding.\n\nIf your payment has crossed with this message, please disregard it. Otherwise, kindly transfer the outstanding amount within the next few days.\n\nKind regards\n${profile?.full_name ?? organization.name}\n${organization.name}`;
  const conv = must(await supabase.from("conversations").insert({ organization_id: orgId, tenant_id: p.tenant_id, subject, category: "payment" }).select("id").single());
  must(await supabase.from("messages").insert({ organization_id: orgId, conversation_id: conv.id, direction: "outbound", channel: "email", status: "draft", subject, body, to_address: p.tenants?.email ?? null, created_by: user.id }).select("id").single());
  await supabase.from("payments").update({ last_reminder_at: new Date().toISOString() }).eq("id", payment_id);
  rv();
  revalidatePath("/payments");
  return { ok: true, data: { conversation_id: conv.id } };
});

export const autoCategorize = action(z.object({ id: uuid }), async ({ id }, { supabase }) => {
  const { data: msgs } = await supabase.from("messages").select("body, subject").eq("conversation_id", id).limit(10);
  const conv = must(await supabase.from("conversations").select("subject").eq("id", id).single());
  const category = keywordCategory([conv.subject, ...(msgs ?? []).map((m) => `${m.subject ?? ""} ${m.body}`)].join(" "));
  must(await supabase.from("conversations").update({ category }).eq("id", id).select("id").single());
  rv();
  return { ok: true, data: { category } };
});
