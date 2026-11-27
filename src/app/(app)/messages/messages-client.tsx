"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Inbox, Mail, MessageSquarePlus, MessagesSquare, Pencil, Send, Sparkles, StickyNote, Tag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ListToolbar } from "@/components/app/list-toolbar";
import { EmptyState } from "@/components/app/empty-state";
import { StatusBadge } from "@/components/app/status-badge";
import { ConfirmDelete } from "@/components/app/confirm-delete";
import { useI18n } from "@/i18n/client";
import { useServerForm } from "@/hooks/use-server-form";
import { fmt } from "@/i18n";
import { MESSAGE_CATEGORIES, conversationSchema } from "@/lib/validation/schemas";
import { addMessage, aiDraftReply, autoCategorize, createConversation, deleteConversation, deleteMessage, sendDraft, setConversationCategory, updateDraft } from "@/server/messages";
import { cn, formatDate, relativeTime } from "@/lib/utils";

type Category = (typeof MESSAGE_CATEGORIES)[number];
export type ConversationRow = { id: string; subject: string; category: Category; last_message_at: string; tenant_name: string; drafts: number; count: number };
export type MessageRow = {
  id: string; direction: "outbound" | "inbound" | "note"; channel: string; status: "draft" | "sent" | "failed" | "received"; subject: string | null; body: string;
  to_address: string | null; ai_generated: boolean; created_at: string; sent_at: string | null; error: string | null;
};
type TenantOpt = { id: string; label: string; email: string | null };
type Selected = { id: string; subject: string; category: Category; tenant_id: string; tenant_name: string; tenant_email: string | null; messages: MessageRow[] };

const CAT_VARIANT: Record<Category, "muted" | "info" | "warning" | "violet" | "danger" | "success"> = {
  general: "muted", payment: "warning", maintenance: "info", contract: "violet", complaint: "danger", move: "success",
};

export function MessagesView({ conversations, tenants, selected, emailEnabled, aiEnabled, filtered }: {
  conversations: ConversationRow[]; tenants: TenantOpt[]; selected: Selected | null; emailEnabled: boolean; aiEnabled: boolean; filtered: boolean;
}) {
  const { t, locale } = useI18n();
  const sp = useSearchParams();
  const hrefFor = (id: string) => { const n = new URLSearchParams(sp.toString()); n.set("c", id); return `/messages?${n.toString()}`; };
  const backHref = () => { const n = new URLSearchParams(sp.toString()); n.delete("c"); return `/messages?${n.toString()}`; };

  if (!conversations.length && !filtered && !selected) {
    return (
      <>
        <Header tenants={tenants} />
        <Card><EmptyState icon={MessagesSquare} title={t.messages.emptyTitle} description={t.messages.emptyBody} action={<NewConversationDialog tenants={tenants} />} /></Card>
      </>
    );
  }

  return (
    <>
      <Header tenants={tenants} />
      {!emailEnabled && <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">{t.messages.resendNotConfigured.split(".")[0]}.</p>}
      <div className="grid gap-4 lg:h-[calc(100dvh-13rem)] lg:grid-cols-[340px_1fr]">
        <div className={cn("flex min-h-0 flex-col", selected && "hidden lg:flex")}>
          <ListToolbar
            className="sm:flex-col sm:items-stretch lg:flex-col"
            placeholder={t.common.search}
            filters={[{ name: "category", label: t.messages.category, options: MESSAGE_CATEGORIES.map((c) => ({ value: c, label: t.messages.categories[c] })) }]}
          />
          <Card className="min-h-0 flex-1 overflow-y-auto p-0">
            {!conversations.length ? (
              <p className="p-6 text-center text-sm text-muted-foreground">{t.common.noResults}</p>
            ) : (
              <ul className="divide-y">
                {conversations.map((c) => (
                  <li key={c.id}>
                    <Link href={hrefFor(c.id)} scroll={false} className={cn("block px-4 py-3 transition hover:bg-subtle", selected?.id === c.id && "bg-brand-soft hover:bg-brand-soft")}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13.5px] font-medium">{c.tenant_name}</span>
                        <span className="shrink-0 text-[11.5px] text-muted-foreground">{relativeTime(c.last_message_at, locale)}</span>
                      </div>
                      <p className="truncate text-[13px] text-muted-foreground">{c.subject}</p>
                      <div className="mt-1 flex items-center gap-1.5">
                        <Badge variant={CAT_VARIANT[c.category]}>{t.messages.categories[c.category]}</Badge>
                        {c.drafts > 0 && <Badge variant="outline">{c.drafts} {t.messages.draft}</Badge>}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className={cn("min-h-0", !selected && "hidden lg:block")}>
          {selected ? (
            <ConversationDetail key={selected.id} conv={selected} emailEnabled={emailEnabled} aiEnabled={aiEnabled} backHref={backHref()} />
          ) : (
            <Card className="flex h-full items-center justify-center p-10 text-sm text-muted-foreground"><Inbox className="mr-2 size-4" /> {t.messages.selectConversation}</Card>
          )}
        </div>
      </div>
    </>
  );
}

function Header({ tenants }: { tenants: TenantOpt[] }) {
  const { t } = useI18n();
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t.messages.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t.messages.subtitle}</p>
      </div>
      <div className="flex items-center gap-2">
        <span className="hidden items-center gap-1.5 rounded-md border border-dashed px-2 py-1 text-[11.5px] text-muted-foreground md:inline-flex" title={t.messages.whatsappSoon}>{t.messages.whatsappSoon}</span>
        <NewConversationDialog tenants={tenants} />
      </div>
    </div>
  );
}

function NewConversationDialog({ tenants, defaultTenant }: { tenants: TenantOpt[]; defaultTenant?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button disabled={!tenants.length}><MessageSquarePlus /> {t.messages.new}</Button></DialogTrigger>
      <DialogContent wide>{open && <NewConversationForm tenants={tenants} defaultTenant={defaultTenant} onDone={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

function NewConversationForm({ tenants, defaultTenant, onDone }: { tenants: TenantOpt[]; defaultTenant?: string; onDone: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const { form, onSubmit, pending, errors } = useServerForm({
    schema: conversationSchema,
    defaultValues: { tenant_id: defaultTenant ?? "", subject: "", category: "general", body: "" },
    submit: createConversation,
    successMessage: t.messages.savedDraft,
    onSuccess: (data) => { onDone(); if (data && typeof data === "object" && "id" in data) router.push(`/messages?c=${String(data.id)}`); },
  });
  const r = form.register;
  const tenantId = form.watch("tenant_id");
  const email = tenants.find((x) => x.id === tenantId)?.email;
  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <DialogHeader><DialogTitle>{t.messages.new}</DialogTitle></DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.messages.to} error={errors.tenant_id?.message ? t.common.required : undefined} hint={tenantId ? email ?? t.messages.noEmail : undefined}>
          <Select {...r("tenant_id")}><option value="">—</option>{tenants.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</Select>
        </Field>
        <Field label={t.messages.category}>
          <Select {...r("category")}>{MESSAGE_CATEGORIES.map((c) => <option key={c} value={c}>{t.messages.categories[c]}</option>)}</Select>
        </Field>
        <Field label={t.messages.subject} error={errors.subject?.message} className="sm:col-span-2"><Input {...r("subject")} /></Field>
        <Field label={t.messages.body} error={errors.body?.message} className="sm:col-span-2"><Textarea rows={8} {...r("body")} /></Field>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>{t.common.cancel}</Button>
        <Button type="submit" loading={pending}>{t.messages.saveDraft}</Button>
      </DialogFooter>
    </form>
  );
}

function ConversationDetail({ conv, emailEnabled, aiEnabled, backHref }: { conv: Selected; emailEnabled: boolean; aiEnabled: boolean; backHref: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [conv.messages.length]);
  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, success?: string) =>
    start(async () => { const r = await fn(); if (r.ok) { if (success ?? r.message) toast.success(success ?? r.message!); router.refresh(); } else toast.error(r.error ?? t.common.error); });

  return (
    <Card className="flex h-full min-h-[70dvh] flex-col gap-0 overflow-hidden p-0 lg:min-h-0">
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
        <Button variant="ghost" size="icon-sm" asChild className="lg:hidden"><Link href={backHref} aria-label={t.common.back}><ArrowLeft /></Link></Button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{conv.subject}</p>
          <p className="truncate text-[12.5px] text-muted-foreground">{conv.tenant_name}{conv.tenant_email ? ` · ${conv.tenant_email}` : ` · ${t.messages.noEmail}`}</p>
        </div>
        <Select
          value={conv.category}
          onChange={(e) => run(() => setConversationCategory({ id: conv.id, category: e.target.value as Category }), t.common.saved)}
          className="h-8 w-auto text-[12.5px]"
          aria-label={t.messages.category}
          disabled={pending}
        >
          {MESSAGE_CATEGORIES.map((c) => <option key={c} value={c}>{t.messages.categories[c]}</option>)}
        </Select>
        <Button variant="ghost" size="icon-sm" title={t.messages.autoCategorize} aria-label={t.messages.autoCategorize} disabled={pending} onClick={() => run(() => autoCategorize({ id: conv.id }), t.common.saved)}><Tag /></Button>
        <ConfirmDelete
          onConfirm={() => deleteConversation({ id: conv.id })}
          onDone={() => router.push("/messages")}
          trigger={<Button variant="ghost" size="icon-sm" aria-label={t.common.delete}><Trash2 className="text-muted-foreground" /></Button>}
        />
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto bg-subtle/50 px-4 py-5">
        {conv.messages.map((m) => <MessageBubble key={m.id} m={m} tenantEmail={conv.tenant_email} emailEnabled={emailEnabled} />)}
        <div ref={endRef} />
      </div>

      <Composer conv={conv} aiEnabled={aiEnabled} />
    </Card>
  );
}

function MessageBubble({ m, tenantEmail, emailEnabled }: { m: MessageRow; tenantEmail: string | null; emailEnabled: boolean }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [subject, setSubject] = useState(m.subject ?? "");
  const [body, setBody] = useState(m.body);
  const [pending, start] = useTransition();
  const outbound = m.direction === "outbound";
  const note = m.direction === "note";
  const editable = outbound && (m.status === "draft" || m.status === "failed");

  return (
    <div className={cn("flex", outbound ? "justify-end" : "justify-start")} data-testid={`message-${m.status}`}>
      <div className={cn(
        "max-w-[92%] rounded-2xl border px-4 py-3 sm:max-w-[80%]",
        outbound ? "rounded-br-md bg-card" : note ? "rounded-bl-md border-amber-200 bg-amber-50" : "rounded-bl-md bg-white",
        editable && "border-dashed",
      )}>
        <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted-foreground">
          {note ? <><StickyNote className="size-3" /> {t.messages.internalNote}</> : outbound ? <><Mail className="size-3" /> {t.messages.channels.email}</> : <><Inbox className="size-3" /> {t.messages.statuses.received}</>}
          <span>·</span><span>{formatDate(m.sent_at ?? m.created_at, locale)}</span>
          {outbound && <StatusBadge kind="message" value={m.status} />}
          {m.ai_generated && <span className="inline-flex items-center gap-0.5 text-violet-600"><Sparkles className="size-3" /> KI</span>}
        </div>
        {editing ? (
          <div className="grid gap-2">
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} aria-label={t.messages.subject} />
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={10} aria-label={t.messages.body} />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setBody(m.body); setSubject(m.subject ?? ""); }}>{t.common.cancel}</Button>
              <Button size="sm" loading={pending} disabled={!body.trim()} onClick={() => start(async () => { const r = await updateDraft({ id: m.id, subject, body }); if (r.ok) { setEditing(false); router.refresh(); } else toast.error(r.error); })}>{t.common.save}</Button>
            </div>
          </div>
        ) : (
          <>
            {m.subject && outbound && <p className="mb-1 text-[13px] font-semibold">{m.subject}</p>}
            <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed">{m.body}</p>
          </>
        )}
        {m.status === "failed" && m.error && <p className="mt-2 text-[12px] text-destructive">{m.error}</p>}
        {editable && !editing && (
          <div className="mt-3 flex flex-wrap justify-end gap-1.5 border-t pt-2.5">
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}><Pencil /> {t.common.edit}</Button>
            <Button size="sm" variant="ghost" className="text-destructive" disabled={pending} onClick={() => start(async () => { const r = await deleteMessage({ id: m.id }); if (r.ok) router.refresh(); else toast.error(r.error); })}><Trash2 /> {t.common.delete}</Button>
            <SendButton id={m.id} email={tenantEmail} enabled={emailEnabled} />
          </div>
        )}
      </div>
    </div>
  );
}

/** Sending always requires an explicit confirmation that names the recipient. */
function SendButton({ id, email, enabled }: { id: string; email: string | null; enabled: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="brand" disabled={!email || !enabled} title={!email ? t.messages.noEmail : !enabled ? t.messages.resendNotConfigured : undefined}><Send /> {t.messages.sendEmail}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.messages.sendEmail}</AlertDialogTitle>
          <AlertDialogDescription>{fmt(t.messages.confirmSend, { email: email ?? "" })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
          <Button variant="brand" loading={pending} onClick={() => start(async () => {
            const r = await sendDraft({ id, confirm: true });
            setOpen(false);
            if (r.ok) toast.success(t.messages.sent); else toast.error(r.error);
            router.refresh();
          })}>{t.common.send}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Composer({ conv, aiEnabled }: { conv: Selected; aiEnabled: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [mode, setMode] = useState<"outbound" | "inbound" | "note" | "ai">("outbound");
  const [body, setBody] = useState("");
  const [pending, start] = useTransition();
  const modes = [
    { key: "outbound", label: t.messages.saveDraft, icon: Mail },
    { key: "inbound", label: t.messages.logInbound, icon: Inbox },
    { key: "note", label: t.messages.internalNote, icon: StickyNote },
    ...(aiEnabled ? [{ key: "ai", label: t.messages.aiDraft, icon: Sparkles }] : []),
  ] as const;
  const submit = () => {
    const text = body;
    const m = mode;
    setBody("");
    start(async () => {
      const r = m === "ai"
        ? await aiDraftReply({ conversation_id: conv.id, instructions: text || undefined })
        : await addMessage({ conversation_id: conv.id, body: text, direction: m, subject: "" });
      if (r.ok) { toast.success(m === "outbound" || m === "ai" ? t.messages.savedDraft : t.common.saved); router.refresh(); }
      else { setBody((cur) => cur || text); toast.error(r.error); }
    });
  };
  return (
    <div className="border-t bg-card p-3">
      <div className="mb-2 flex flex-wrap gap-1" role="tablist">
        {modes.map((m) => (
          <button key={m.key} type="button" role="tab" aria-selected={mode === m.key} onClick={() => setMode(m.key as typeof mode)}
            className={cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12.5px] transition", mode === m.key ? "bg-foreground text-background" : "text-muted-foreground hover:bg-subtle")}>
            <m.icon className="size-3.5" /> {m.label}
          </button>
        ))}
      </div>
      <div className="flex items-end gap-2">
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={mode === "ai" ? 2 : 3}
          placeholder={mode === "ai" ? t.messages.aiInstructions : mode === "note" ? t.messages.internalNote : mode === "inbound" ? t.messages.logInbound : t.messages.body}
          aria-label={t.messages.body}
          maxLength={20000}
        />
        <Button onClick={submit} loading={pending} disabled={mode !== "ai" && !body.trim()}>{mode === "ai" ? t.messages.generate : t.common.save}</Button>
      </div>
    </div>
  );
}
