"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BellRing, Check, CirclePlus, EyeOff, FileUp, History, RefreshCw, Trash2, Undo2, Wand2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/i18n/client";
import { useServerForm } from "@/hooks/use-server-form";
import { PAYMENT_METHODS, paymentRecordSchema } from "@/lib/validation/schemas";
import { confirmMatch, deletePaymentRecord, generatePayments, getPaymentRecords, ignoreTransaction, importBankCsv, recordPayment, rematchTransactions } from "@/server/payments";
import { createPaymentReminder } from "@/server/messages";
import { formatCurrency, formatDate, isoDate } from "@/lib/utils";

export function GeneratePaymentsButton() {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(isoDate().slice(0, 7));
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline"><Wand2 /> {t.payments.generate}</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t.payments.generate}</DialogTitle><DialogDescription>{t.payments.emptyBody}</DialogDescription></DialogHeader>
        <Field label={t.payments.generateFor}><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t.common.cancel}</Button>
          <Button loading={pending} onClick={() => start(async () => {
            const res = await generatePayments({ month });
            if (res.ok) { toast.success(res.message); setOpen(false); router.refresh(); } else toast.error(res.error);
          })}>{t.common.create}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RecordPaymentDialog({ paymentId, outstanding, label, trigger }: { paymentId: string; outstanding: number; label: string; trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>{open && <RecordForm paymentId={paymentId} outstanding={outstanding} label={label} onDone={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

function RecordForm({ paymentId, outstanding, label, onDone }: { paymentId: string; outstanding: number; label: string; onDone: () => void }) {
  const { t, locale } = useI18n();
  const { form, onSubmit, pending, errors } = useServerForm({
    schema: paymentRecordSchema,
    defaultValues: { payment_id: paymentId, amount: outstanding as never, paid_on: isoDate(), method: "bank_transfer", note: "" },
    submit: recordPayment,
    successMessage: t.payments.recorded,
    onSuccess: onDone,
  });
  const r = form.register;
  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <DialogHeader><DialogTitle>{t.payments.recordTitle}</DialogTitle><DialogDescription>{label} · {t.payments.outstanding}: {formatCurrency(outstanding, locale)}</DialogDescription></DialogHeader>
      <div className="grid grid-cols-2 gap-4">
        <Field label={t.common.amount} error={errors.amount?.message}><Input type="number" step="0.01" min={0.01} {...r("amount")} aria-invalid={!!errors.amount} /></Field>
        <Field label={t.payments.paidDate} error={errors.paid_on?.message}><Input type="date" {...r("paid_on")} /></Field>
        <Field label={t.payments.method} className="col-span-2"><Select {...r("method")}>{PAYMENT_METHODS.map((m) => <option key={m} value={m}>{t.payments.methods[m]}</option>)}</Select></Field>
        <Field label={t.common.notes} optional={t.common.optional} className="col-span-2"><Input {...r("note")} /></Field>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>{t.common.cancel}</Button>
        <Button type="submit" loading={pending}>{t.common.save}</Button>
      </DialogFooter>
    </form>
  );
}

type Rec = { id: string; amount: number; paid_on: string; method: string; note: string | null; bank_transaction_id: string | null };

export function ReceiptsDialog({ paymentId }: { paymentId: string }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [records, setRecords] = useState<Rec[] | null>(null);
  const [pending, start] = useTransition();
  const load = () => getPaymentRecords({ payment_id: paymentId }).then((r) => r.ok && setRecords((r.data ?? []) as Rec[]));
  return (
    <Dialog onOpenChange={(o) => o && load()}>
      <DialogTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={t.payments.receipts}><History className="text-muted-foreground" /></Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t.payments.receipts}</DialogTitle></DialogHeader>
        {!records ? <div className="h-16 animate-pulse rounded-lg bg-muted" /> : records.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">—</p> : (
          <ul className="divide-y rounded-lg border">
            {records.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                <div className="flex-1">
                  <div className="font-medium tabular">{formatCurrency(r.amount, locale)}</div>
                  <div className="text-xs text-muted-foreground">{formatDate(r.paid_on, locale)} · {t.payments.methods[r.method as "cash"]}{r.bank_transaction_id ? " · CSV" : ""}{r.note ? ` · ${r.note}` : ""}</div>
                </div>
                <Button variant="ghost" size="icon-sm" disabled={pending} aria-label={t.payments.deleteReceipt} onClick={() => start(async () => {
                  const res = await deletePaymentRecord({ id: r.id });
                  if (res.ok) { load(); router.refresh(); } else toast.error(res.error);
                })}><Trash2 className="text-muted-foreground" /></Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function ReminderButton({ paymentId }: { paymentId: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button variant="ghost" size="sm" className="text-amber-700" loading={pending} onClick={() => start(async () => {
      const res = await createPaymentReminder({ payment_id: paymentId });
      if (res.ok && res.data) { toast.success(t.messages.savedDraft); router.push(`/messages?c=${res.data.conversation_id}`); } else if (!res.ok) toast.error(res.error);
    })}>
      {!pending && <BellRing />} {t.payments.remind}
    </Button>
  );
}

export function CsvImportDialog() {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLInputElement>(null);
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setFile(null); }}>
      <DialogTrigger asChild><Button variant="outline"><FileUp /> {t.payments.import}</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t.payments.importTitle}</DialogTitle><DialogDescription>{t.payments.importHint}</DialogDescription></DialogHeader>
        <button type="button" onClick={() => ref.current?.click()} className="flex flex-col items-center rounded-xl border border-dashed px-6 py-10 text-center hover:bg-subtle">
          <FileUp className="mb-2 size-6 text-muted-foreground" />
          <span className="text-sm font-medium">{file ? file.name : t.payments.chooseFile}</span>
          <span className="mt-1 text-xs text-muted-foreground">{t.payments.noBankIntegration}</span>
        </button>
        <input ref={ref} type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t.common.cancel}</Button>
          <Button disabled={!file} loading={pending} onClick={() => file && start(async () => {
            const buf = await file.arrayBuffer();
            // Many Austrian/German bank exports are Windows-1252; fall back if UTF-8 decoding produces replacement chars.
            let text = new TextDecoder("utf-8").decode(buf);
            if (text.includes("�")) text = new TextDecoder("windows-1252").decode(buf);
            const res = await importBankCsv({ csv: text });
            if (res.ok) { toast.success(res.message); setOpen(false); router.refresh(); } else toast.error(res.error);
          })}>{t.payments.importButton}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RematchButton() {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button variant="ghost" size="sm" loading={pending} onClick={() => start(async () => { const r = await rematchTransactions({}); if (r.ok) { toast.success(`${r.data?.suggested ?? 0} ${t.payments.matchSuggestions}`); router.refresh(); } })}>
      {!pending && <RefreshCw />} {t.payments.matchSuggestions}
    </Button>
  );
}

export function TransactionActions({ tx, suggestion, openPayments }: {
  tx: { id: string; match_status: string };
  suggestion: { id: string; label: string } | null;
  openPayments: { id: string; label: string }[];
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [manual, setManual] = useState("");
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => start(async () => { const r = await fn(); if (r.ok) router.refresh(); else toast.error(r.error ?? t.common.error); });

  if (tx.match_status === "matched") return <Badge variant="success"><Check /> {t.payments.matched}</Badge>;
  if (tx.match_status === "ignored") return <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => ignoreTransaction({ transaction_id: tx.id, ignore: false }))}><Undo2 /> {t.payments.ignored}</Button>;
  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {suggestion ? (
        <Button size="sm" variant="brand" disabled={pending} onClick={() => run(() => confirmMatch({ transaction_id: tx.id, payment_id: suggestion.id }))}><Check /> {t.payments.accept}</Button>
      ) : (
        <>
          <select value={manual} onChange={(e) => setManual(e.target.value)} className="h-8 max-w-48 rounded-md border bg-card px-2 text-[12.5px]" aria-label={t.payments.matchSuggestions}>
            <option value="">— {t.common.tenant} / {t.payments.period} —</option>
            {openPayments.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <Button size="sm" variant="outline" disabled={!manual || pending} onClick={() => run(() => confirmMatch({ transaction_id: tx.id, payment_id: manual }))}><CirclePlus /> {t.payments.accept}</Button>
        </>
      )}
      <Button size="icon-sm" variant="ghost" disabled={pending} onClick={() => run(() => ignoreTransaction({ transaction_id: tx.id, ignore: true }))} aria-label={t.payments.ignore}><EyeOff className="text-muted-foreground" /></Button>
    </div>
  );
}
