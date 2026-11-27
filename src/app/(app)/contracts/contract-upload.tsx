"use client";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { AlertTriangle, FileText, Loader2, Sparkles, UploadCloud, UserPlus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/i18n/client";
import { uploadDocument } from "@/server/documents";
import { extractContract, type ContractExtraction } from "@/server/contracts-ai";
import { createTenant } from "@/server/tenants";
import { LeaseForm, type ApartmentOption, type TenantOption } from "@/components/forms/lease-dialog";
import { formatCurrency, formatDate } from "@/lib/utils";

type Step = "upload" | "analyzing" | "review";

function norm(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim();
}

export function ContractUpload({ aiEnabled, apartments, tenants: initialTenants }: { aiEnabled: boolean; apartments: ApartmentOption[]; tenants: TenantOption[] }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("upload");
  const [docId, setDocId] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [extraction, setExtraction] = useState<ContractExtraction | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [tenants, setTenants] = useState(initialTenants);
  const [tenantId, setTenantId] = useState<string>("");
  const [formKey, setFormKey] = useState(0);
  const [pending, start] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = () => { setStep("upload"); setDocId(null); setExtraction(null); setAiError(null); setTenantId(""); setFileName(""); };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (file.type !== "application/pdf") return toast.error(t.documents.badType);
    if (file.size > 20 * 1024 * 1024) return toast.error(t.documents.tooLarge);
    setFileName(file.name);
    const fd = new FormData();
    fd.set("file", file);
    fd.set("category", "rental_agreement");
    start(async () => {
      const up = await uploadDocument(fd);
      if (!up.ok || !up.data) return void toast.error(up.ok ? t.common.error : up.error);
      setDocId(up.data.id);
      if (!aiEnabled) { setStep("review"); return; }
      setStep("analyzing");
      const res = await extractContract({ document_id: up.data.id });
      if (res.ok && res.data) {
        const ex = res.data;
        setExtraction(ex);
        // Suggest an existing tenant whose name matches the contract.
        const names = ex.tenant_names.map(norm);
        const match = tenants.find((x) => {
          const [last, first] = x.label.split(", ");
          const full = norm(`${first} ${last}`);
          return names.some((n) => n === full || (n.includes(norm(last ?? "")) && n.includes(norm(first ?? ""))));
        });
        if (match) setTenantId(match.id);
      } else if (!res.ok) setAiError(res.error);
      setStep("review");
      setFormKey((k) => k + 1);
    });
  };

  const createTenantFromExtraction = () => {
    const name = extraction?.tenant_names[0];
    if (!name) return;
    const parts = name.trim().split(/\s+/);
    const last = parts.pop() ?? name;
    const first = parts.join(" ") || "-";
    start(async () => {
      const res = await createTenant({ first_name: first, last_name: last, email: extraction?.tenant_email ?? "", phone: extraction?.tenant_phone ?? "" });
      if (res.ok && res.data) {
        const opt = { id: res.data.id, label: `${last}, ${first}` };
        setTenants((x) => [...x, opt]);
        setTenantId(opt.id);
        setFormKey((k) => k + 1);
        toast.success(t.tenants.created);
      } else if (!res.ok) toast.error(res.error);
    });
  };

  const ex = extraction;
  const unitMatch = ex?.apartment_number ? apartments.find((a) => norm(a.label) === norm(ex.apartment_number!) || norm(a.label).endsWith(norm(ex.apartment_number!))) : undefined;

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild><Button variant="brand"><Sparkles /> {t.contracts.upload}</Button></DialogTrigger>
      <DialogContent wide className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{step === "review" ? t.contracts.reviewTitle : t.contracts.upload}</DialogTitle>
          <DialogDescription>{step === "review" ? t.contracts.reviewHint : t.contracts.uploadHint}</DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <>
            {!aiEnabled && <p className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-800"><AlertTriangle className="size-4 shrink-0" />{t.contracts.aiNotConfigured}</p>}
            <button
              type="button"
              disabled={pending}
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); handleFile(e.dataTransfer.files?.[0]); }}
              className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-14 text-center transition hover:border-brand/50 hover:bg-brand-soft/40"
            >
              {pending ? <Loader2 className="mb-3 size-7 animate-spin text-brand" /> : <UploadCloud className="mb-3 size-7 text-muted-foreground" />}
              <span className="text-sm font-medium">{pending ? t.common.uploading : "Mietvertrag (PDF) hierher ziehen oder klicken"}</span>
              <span className="mt-1 text-xs text-muted-foreground">PDF, max. 20 MB</span>
            </button>
            <input ref={inputRef} type="file" accept="application/pdf" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
          </>
        )}

        {step === "analyzing" && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="relative mb-5">
              <div className="absolute inset-0 animate-ping rounded-full bg-brand/20" />
              <div className="relative flex size-12 items-center justify-center rounded-full bg-brand-soft"><Sparkles className="size-5 text-brand" /></div>
            </div>
            <p className="font-medium">{t.contracts.analyzing}</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><FileText className="size-3.5" />{fileName}</p>
          </div>
        )}

        {step === "review" && (
          <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
            <aside className="space-y-3 rounded-xl border bg-subtle p-4 text-[13px]">
              <div className="flex items-center gap-1.5 font-medium"><Sparkles className="size-3.5 text-brand" /> {ex ? "KI-Extraktion" : fileName}</div>
              {aiError && <p className="rounded-md border border-red-200 bg-red-50 p-2 text-red-700">{aiError}</p>}
              {!ex && !aiError && <p className="text-muted-foreground">{t.contracts.aiNotConfigured}</p>}
              {ex && (
                <>
                  <Info label={t.contracts.extractedTenant} value={ex.tenant_names.join(", ") || "—"} />
                  {!tenantId && ex.tenant_names.length > 0 && (
                    <Button type="button" size="sm" variant="outline" className="w-full" loading={pending} onClick={createTenantFromExtraction}><UserPlus /> {t.contracts.createTenantFromExtraction}</Button>
                  )}
                  <Info label={t.contracts.extractedAddress} value={ex.property_address ?? "—"} />
                  <Info label={t.contracts.extractedUnit} value={ex.apartment_number ?? "—"} />
                  <Info label={`${t.contracts.start} / ${t.contracts.end}`} value={`${formatDate(ex.start_date, locale)} – ${ex.end_date ? formatDate(ex.end_date, locale) : t.tenants.unlimited}`} />
                  <Info label={t.contracts.rent} value={ex.monthly_rent !== null ? formatCurrency(ex.monthly_rent, locale) : "—"} />
                  <Info label={t.contracts.deposit} value={ex.deposit !== null ? formatCurrency(ex.deposit, locale) : "—"} />
                  {ex.important_clauses.length > 0 && (
                    <div><div className="mb-1 text-muted-foreground">{t.contracts.clauses}</div><ul className="list-disc space-y-1 pl-4">{ex.important_clauses.map((c, i) => <li key={i}>{c}</li>)}</ul></div>
                  )}
                  {ex.notes.length > 0 && (
                    <div className="rounded-md border border-amber-200 bg-amber-50 p-2 text-amber-800"><div className="mb-1 font-medium">{t.contracts.confidence}</div><ul className="list-disc space-y-0.5 pl-4">{ex.notes.map((c, i) => <li key={i}>{c}</li>)}</ul></div>
                  )}
                  <Badge variant="warning" className="whitespace-normal">{t.contracts.reviewHint}</Badge>
                </>
              )}
            </aside>
            <div className="[&_[data-slot=card]]:shadow-none">
              <LeaseForm
                key={formKey}
                apartments={apartments}
                tenants={tenants}
                defaults={{
                  tenant_id: tenantId,
                  apartment_id: unitMatch?.id ?? "",
                  start_date: ex?.start_date ?? undefined,
                  end_date: ex?.end_date ?? null,
                  monthly_rent: ex?.monthly_rent ?? unitMatch?.monthly_rent,
                  operating_costs: ex?.operating_costs ?? unitMatch?.operating_costs ?? 0,
                  deposit: ex?.deposit ?? 0,
                  payment_due_day: ex?.payment_due_day && ex.payment_due_day >= 1 && ex.payment_due_day <= 28 ? ex.payment_due_day : 3,
                  important_clauses: ex?.important_clauses ?? [],
                  document_id: docId,
                  status: "active",
                }}
                onDone={() => { setOpen(false); reset(); }}
              />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div><div className="text-muted-foreground">{label}</div><div className="font-medium">{value}</div></div>;
}
