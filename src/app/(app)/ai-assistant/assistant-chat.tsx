"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { ArrowUp, Bot, Check, Database, ListTodo, Mail, RotateCcw, ShieldCheck, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/i18n/client";
import { createTask } from "@/server/tasks";
import { createConversation } from "@/server/messages";
import { cn, formatDate } from "@/lib/utils";
import type { Proposal } from "@/lib/ai/assistant-tools";

type Msg = { id: string; role: "user" | "assistant"; content: string; proposals?: Proposal[]; tools?: string[]; error?: boolean };
type ProposalState = Record<string, "pending" | "done" | "dismissed">;

export function AssistantChat({ enabled, firstName, userId }: { enabled: boolean; firstName: string | null; userId: string }) {
  // Scoped per user so a different account in the same tab never sees this chat.
  const STORAGE_KEY = `hp_ai_chat_v1:${userId}`;
  const { t, locale } = useI18n();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [states, setStates] = useState<ProposalState>({});
  const [input, setInput] = useState("");
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);

  // Per-browser convenience: keep the current chat across reloads (never shared, never sent anywhere else).
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) { const v = JSON.parse(raw); setMessages(v.messages ?? []); setStates(v.states ?? {}); }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ messages, states })); } catch {}
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, states, pending]);

  const send = (text: string) => {
    const content = text.trim();
    if (!content || pending) return;
    const next: Msg[] = [...messages, { id: crypto.randomUUID(), role: "user", content }];
    setMessages(next);
    setInput("");
    start(async () => {
      try {
        const history = next.filter((m) => !m.error).slice(-20).map((m) => ({
          role: m.role,
          content: m.content + (m.proposals?.length ? `\n\n[${m.proposals.map((p) => `${p.kind === "task" ? "Task proposal" : "Message draft"}: ${p.kind === "task" ? p.title : p.subject} (${states[p.id] ?? "pending"})`).join("; ")}]` : ""),
        }));
        const res = await fetch("/api/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? t.ai.error);
        setMessages((m) => [...m, { id: crypto.randomUUID(), role: "assistant", content: data.text || "—", proposals: data.proposals, tools: data.tools }]);
      } catch (e) {
        setMessages((m) => [...m, { id: crypto.randomUUID(), role: "assistant", content: e instanceof Error ? e.message : t.ai.error, error: true }]);
      }
    });
  };

  const examples = [t.ai.example1, t.ai.example2, t.ai.example3, t.ai.example4, t.ai.example5];

  return (
    <div className="mx-auto flex h-[calc(100dvh-7.5rem)] max-w-3xl flex-col">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight"><Sparkles className="size-5 text-violet-600" /> {t.ai.title}</h1>
          <p className="text-[13px] text-muted-foreground">{t.ai.subtitle}</p>
        </div>
        {messages.length > 0 && <Button variant="outline" size="sm" onClick={() => { setMessages([]); setStates({}); }} disabled={pending}><RotateCcw /> {t.ai.newChat}</Button>}
      </div>

      <div className="flex-1 overflow-y-auto rounded-2xl border bg-card p-4 sm:p-6" aria-live="polite">
        {!enabled && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{t.ai.notConfigured}</div>
        )}
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <span className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-violet-100"><Bot className="size-5 text-violet-700" /></span>
            <p className="font-medium">{firstName ? (locale === "de" ? `Hallo ${firstName}, wie kann ich helfen?` : `Hi ${firstName}, how can I help?`) : t.ai.title}</p>
            <p className="mt-1 max-w-md text-[13px] text-muted-foreground">{t.ai.disclaimer}</p>
            <div className="mt-6 grid w-full max-w-lg gap-2">
              <p className="text-left text-[12px] font-medium uppercase tracking-wide text-muted-foreground">{t.ai.examples}</p>
              {examples.map((ex) => (
                <button key={ex} type="button" disabled={!enabled || pending} onClick={() => send(ex)} className="rounded-xl border px-3.5 py-2.5 text-left text-[13.5px] transition hover:border-violet-300 hover:bg-violet-50 disabled:opacity-50">{ex}</button>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid gap-5">
            {messages.map((m) => (
              <div key={m.id} className={cn("flex gap-3", m.role === "user" && "justify-end")}>
                {m.role === "assistant" && <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-violet-100"><Bot className="size-4 text-violet-700" /></span>}
                <div className={cn("min-w-0 max-w-[85%]", m.role === "user" && "rounded-2xl rounded-br-md bg-foreground px-4 py-2.5 text-background")}>
                  {m.role === "user" ? (
                    <p className="whitespace-pre-wrap text-[14px]">{m.content}</p>
                  ) : (
                    <>
                      {!!m.tools?.length && (
                        <p className="mb-1.5 flex items-center gap-1.5 text-[11.5px] text-muted-foreground"><Database className="size-3" /> {t.ai.toolUsed}: {m.tools.join(", ")}</p>
                      )}
                      <div className={cn("prose-chat text-[14px] leading-relaxed", m.error && "text-destructive")}>
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                      </div>
                      {m.proposals?.map((p) => (
                        <ProposalCard key={p.id} p={p} state={states[p.id] ?? "pending"} setState={(s) => setStates((x) => ({ ...x, [p.id]: s }))} />
                      ))}
                    </>
                  )}
                </div>
              </div>
            ))}
            {pending && (
              <div className="flex items-center gap-3 text-[13px] text-muted-foreground">
                <span className="flex size-7 items-center justify-center rounded-full bg-violet-100"><Bot className="size-4 animate-pulse text-violet-700" /></span>
                {t.ai.thinking}
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      <form
        className="mt-3 flex items-end gap-2 rounded-2xl border bg-card p-2 shadow-sm focus-within:ring-2 focus-within:ring-ring/30"
        onSubmit={(e) => { e.preventDefault(); send(input); }}
      >
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
          placeholder={t.ai.placeholder}
          rows={1}
          maxLength={4000}
          disabled={!enabled}
          aria-label={t.ai.placeholder}
          className="max-h-40 min-h-10 resize-none border-0 shadow-none focus-visible:ring-0"
        />
        <Button type="submit" size="icon" disabled={!enabled || pending || !input.trim()} aria-label={t.ai.send}><ArrowUp /></Button>
      </form>
      <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-[11.5px] text-muted-foreground"><ShieldCheck className="size-3.5" /> {t.ai.disclaimer}</p>
    </div>
  );
}

function ProposalCard({ p, state, setState }: { p: Proposal; state: "pending" | "done" | "dismissed"; setState: (s: "done" | "dismissed") => void }) {
  const { t, locale } = useI18n();
  const [pending, start] = useTransition();
  const [subject, setSubject] = useState(p.kind === "message" ? p.subject : "");
  const [body, setBody] = useState(p.kind === "message" ? p.body : "");
  const [savedConv, setSavedConv] = useState<string | null>(null);

  const confirm = () => start(async () => {
    const res = p.kind === "task"
      ? await createTask({ title: p.title, description: p.description ?? "", due_date: p.due_date ?? "", priority: p.priority, status: "open", property_id: p.property_id ?? "", tenant_id: p.tenant_id ?? "", maintenance_request_id: "", source: "ai" })
      : await createConversation({ tenant_id: p.tenant_id, subject, body, category: p.category });
    if (res.ok) {
      toast.success(p.kind === "task" ? t.ai.taskCreated : t.ai.draftSaved);
      if (p.kind === "message" && res.data && typeof res.data === "object" && "id" in res.data) setSavedConv(String(res.data.id));
      setState("done");
    } else toast.error(res.error);
  });

  return (
    <Card className={cn("mt-3 gap-3 border-violet-200 p-4", state !== "pending" && "opacity-80")} data-testid={`proposal-${p.kind}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[13px] font-semibold">
          {p.kind === "task" ? <ListTodo className="size-4 text-violet-600" /> : <Mail className="size-4 text-violet-600" />}
          {p.kind === "task" ? t.ai.proposalTask : t.ai.proposalMessage}
        </span>
        {state === "done" && <Badge variant="success"><Check /> {p.kind === "task" ? t.ai.taskCreated : t.ai.draftSaved}</Badge>}
        {state === "dismissed" && <Badge variant="muted">{t.ai.dismissed}</Badge>}
      </div>
      {p.kind === "task" ? (
        <div className="text-[13.5px]">
          <p className="font-medium">{p.title}</p>
          {p.description && <p className="mt-0.5 text-muted-foreground">{p.description}</p>}
          <p className="mt-1 text-[12px] text-muted-foreground">
            {[p.due_date && `${t.tasks.dueDate}: ${formatDate(p.due_date, locale)}`, `${t.tasks.priority}: ${t.tasks.priorities[p.priority]}`, p.context].filter(Boolean).join(" · ")}
          </p>
        </div>
      ) : (
        <div className="grid gap-2 text-[13.5px]">
          <p className="text-[12px] text-muted-foreground">{t.messages.to}: {p.tenant_name} {p.tenant_email ? `<${p.tenant_email}>` : `(${t.messages.noEmail})`}</p>
          <Input value={subject} onChange={(e) => setSubject(e.target.value)} disabled={state !== "pending"} aria-label={t.messages.subject} />
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} disabled={state !== "pending"} aria-label={t.messages.body} />
        </div>
      )}
      {state === "pending" ? (
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setState("dismissed")} disabled={pending}><X /> {t.ai.dismiss}</Button>
          <Button size="sm" variant="brand" loading={pending} onClick={confirm} disabled={p.kind === "message" && (!subject.trim() || !body.trim())}>
            {!pending && <Check />} {p.kind === "task" ? t.ai.createTask : t.ai.saveAsDraft}
          </Button>
        </div>
      ) : state === "done" ? (
        <div className="flex justify-end">
          <Button variant="link" size="sm" asChild><Link href={p.kind === "task" ? "/tasks" : `/messages${savedConv ? `?c=${savedConv}` : ""}`}>{t.common.open} →</Link></Button>
        </div>
      ) : null}
    </Card>
  );
}
