import type { Metadata } from "next";
import { pageContext } from "@/lib/session";
import { integrations } from "@/lib/env";
import { MESSAGE_CATEGORIES } from "@/lib/validation/schemas";
import { MessagesView, type ConversationRow, type MessageRow } from "./messages-client";

export const metadata: Metadata = { title: "Kommunikation" };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ c?: string; q?: string; category?: string; tenant?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await pageContext();
  let cq = supabase
    .from("conversations")
    .select("id, subject, category, last_message_at, tenant_id, tenants(first_name, last_name, email), messages(status, direction, created_at)")
    .order("last_message_at", { ascending: false })
    .limit(200);
  if (sp.category && (MESSAGE_CATEGORIES as readonly string[]).includes(sp.category)) cq = cq.eq("category", sp.category);
  if (sp.tenant) cq = cq.eq("tenant_id", sp.tenant);
  if (sp.q) cq = cq.ilike("subject", `%${sp.q.replace(/[%*\\,()]/g, "")}%`);

  const selectedId = sp.c && /^[0-9a-f-]{36}$/.test(sp.c) ? sp.c : null;
  const [{ data: convs }, { data: tenants }, sel] = await Promise.all([
    cq,
    supabase.from("tenants").select("id, first_name, last_name, email").order("last_name"),
    selectedId
      ? supabase.from("messages").select("*").eq("conversation_id", selectedId).order("created_at")
      : Promise.resolve({ data: null }),
  ]);
  const selectedConv = selectedId
    ? (await supabase.from("conversations").select("id, subject, category, tenant_id, tenants(first_name, last_name, email)").eq("id", selectedId).maybeSingle()).data
    : null;

  const rows: ConversationRow[] = (convs ?? []).map((c) => ({
    id: c.id,
    subject: c.subject,
    category: c.category as ConversationRow["category"],
    last_message_at: c.last_message_at,
    tenant_name: c.tenants ? `${c.tenants.first_name} ${c.tenants.last_name}` : "—",
    drafts: c.messages.filter((m) => m.status === "draft").length,
    count: c.messages.length,
  }));

  return (
    <MessagesView
      conversations={rows}
      tenants={(tenants ?? []).map((x) => ({ id: x.id, label: `${x.last_name}, ${x.first_name}`, email: x.email }))}
      selected={selectedConv ? {
        id: selectedConv.id,
        subject: selectedConv.subject,
        category: selectedConv.category as ConversationRow["category"],
        tenant_id: selectedConv.tenant_id,
        tenant_name: selectedConv.tenants ? `${selectedConv.tenants.first_name} ${selectedConv.tenants.last_name}` : "—",
        tenant_email: selectedConv.tenants?.email ?? null,
        messages: (sel.data ?? []) as MessageRow[],
      } : null}
      emailEnabled={integrations.resend()}
      aiEnabled={integrations.anthropic()}
      filtered={!!(sp.q || sp.category || sp.tenant)}
    />
  );
}
