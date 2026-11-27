"use client";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Download, ExternalLink, FileImage, FileText, Sparkles, Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDelete } from "@/components/app/confirm-delete";
import { useI18n } from "@/i18n/client";
import { DOCUMENT_CATEGORIES } from "@/lib/validation/schemas";
import { deleteDocument, getDocumentUrl, updateDocument } from "@/server/documents";
import { analyzeDocument, type DocumentAnalysis } from "@/server/contracts-ai";
import { formatCurrency, formatDate } from "@/lib/utils";

type Category = (typeof DOCUMENT_CATEGORIES)[number];
type Option = { id: string; label: string };
export type DocRow = {
  id: string;
  name: string;
  category: Category;
  mime_type: string;
  size_bytes: number;
  created_at: string;
  property_id: string | null;
  tenant_id: string | null;
  ai_extraction: (Partial<DocumentAnalysis> & { summary?: string }) | null;
  links: { href: string; label: string }[];
};

function size(b: number) {
  return b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
}

export function DocumentsTable({ rows, properties, tenants, aiEnabled, initialDoc }: { rows: DocRow[]; properties: Option[]; tenants: Option[]; aiEnabled: boolean; initialDoc: string | null }) {
  const { t, locale } = useI18n();
  const [openId, setOpenId] = useState<string | null>(initialDoc);
  const current = rows.find((r) => r.id === openId) ?? null;

  if (!rows.length) return <Card className="p-10 text-center text-sm text-muted-foreground">{t.common.noResults}</Card>;
  return (
    <>
      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t.documents.name}</TableHead>
              <TableHead className="hidden md:table-cell">{t.documents.category}</TableHead>
              <TableHead className="hidden lg:table-cell">{t.documents.linked}</TableHead>
              <TableHead className="hidden sm:table-cell">{t.documents.uploadedAt}</TableHead>
              <TableHead className="hidden text-right sm:table-cell">{t.documents.size}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((d) => {
              const Icon = d.mime_type.startsWith("image/") ? FileImage : FileText;
              return (
                <TableRow key={d.id} className="cursor-pointer" onClick={() => setOpenId(d.id)}>
                  <TableCell>
                    <button type="button" className="flex items-center gap-2.5 text-left" onClick={(e) => { e.stopPropagation(); setOpenId(d.id); }}>
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-subtle"><Icon className="size-4 text-muted-foreground" /></span>
                      <span className="min-w-0">
                        <span className="block max-w-72 truncate font-medium">{d.name}</span>
                        <span className="block text-[12px] text-muted-foreground md:hidden">{t.documents.categories[d.category]}</span>
                      </span>
                      {d.ai_extraction && <Sparkles className="size-3.5 shrink-0 text-violet-500" aria-label={t.documents.analysis} />}
                    </button>
                  </TableCell>
                  <TableCell className="hidden md:table-cell"><Badge variant="muted">{t.documents.categories[d.category]}</Badge></TableCell>
                  <TableCell className="hidden max-w-64 truncate text-[13px] text-muted-foreground lg:table-cell">{d.links.map((l) => l.label).join(" · ") || "—"}</TableCell>
                  <TableCell className="hidden tabular-nums sm:table-cell">{formatDate(d.created_at, locale)}</TableCell>
                  <TableCell className="hidden text-right tabular-nums text-muted-foreground sm:table-cell">{size(d.size_bytes)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
      <Sheet open={!!current} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-2xl">
          {current && <DocumentDetail key={current.id} doc={current} properties={properties} tenants={tenants} aiEnabled={aiEnabled} onClose={() => setOpenId(null)} />}
        </SheetContent>
      </Sheet>
    </>
  );
}

function DocumentDetail({ doc, properties, tenants, aiEnabled, onClose }: { doc: DocRow; properties: Option[]; tenants: Option[]; aiEnabled: boolean; onClose: () => void }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [url, setUrl] = useState<string | null>(null);
  const [urlError, setUrlError] = useState(false);
  const [analysis, setAnalysis] = useState(doc.ai_extraction);
  const [meta, setMeta] = useState({ name: doc.name, category: doc.category, property_id: doc.property_id ?? "", tenant_id: doc.tenant_id ?? "" });
  const [saving, startSave] = useTransition();
  const [analyzing, startAnalyze] = useTransition();
  const isImage = doc.mime_type.startsWith("image/") && doc.mime_type !== "image/heic";
  const isPdf = doc.mime_type === "application/pdf";
  const dirty = meta.name !== doc.name || meta.category !== doc.category || meta.property_id !== (doc.property_id ?? "") || meta.tenant_id !== (doc.tenant_id ?? "");

  useEffect(() => {
    let alive = true;
    getDocumentUrl({ id: doc.id }).then((r) => { if (!alive) return; if (r.ok && r.data) setUrl(r.data.url); else setUrlError(true); });
    return () => { alive = false; };
  }, [doc.id]);

  const download = async () => {
    const r = await getDocumentUrl({ id: doc.id, download: true });
    if (r.ok && r.data) window.location.href = r.data.url;
    else if (!r.ok) toast.error(r.error);
  };

  return (
    <div className="grid gap-5 p-1">
      <div className="pr-8">
        <SheetTitle className="break-words text-lg font-semibold">{doc.name}</SheetTitle>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{t.documents.categories[doc.category]} · {size(doc.size_bytes)} · {formatDate(doc.created_at, locale)}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={download}><Download /> {t.common.download}</Button>
        {url && <Button variant="outline" size="sm" asChild><a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink /> {t.common.open}</a></Button>}
        {aiEnabled && (isPdf || isImage) && (
          <Button variant="outline" size="sm" loading={analyzing} onClick={() => startAnalyze(async () => {
            const r = await analyzeDocument({ document_id: doc.id });
            if (r.ok && r.data) { setAnalysis(r.data); router.refresh(); } else if (!r.ok) toast.error(r.error);
          })}>{!analyzing && <Sparkles />} {t.documents.analyze}</Button>
        )}
        <ConfirmDelete
          onConfirm={() => deleteDocument({ id: doc.id })}
          successMessage={t.documents.deleted}
          onDone={() => { onClose(); router.refresh(); }}
          trigger={<Button variant="ghost" size="sm" className="text-destructive"><Trash2 /> {t.common.delete}</Button>}
        />
      </div>

      <div className="overflow-hidden rounded-xl border bg-subtle">
        {urlError ? (
          <p className="p-8 text-center text-sm text-muted-foreground">{t.common.error}</p>
        ) : !url ? (
          <Skeleton className="h-[420px] w-full rounded-none" />
        ) : isPdf ? (
          <iframe src={url} title={doc.name} className="h-[60vh] min-h-[420px] w-full bg-white" />
        ) : isImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={doc.name} className="mx-auto max-h-[60vh] object-contain" />
        ) : (
          <p className="p-8 text-center text-sm text-muted-foreground">{t.documents.noPreview}</p>
        )}
      </div>

      {analysis && (
        <Card className="gap-3 border-violet-200 bg-violet-50/50 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="size-4 text-violet-600" /> {t.documents.analysis}</div>
          <p className="text-[12px] text-muted-foreground">{t.documents.analysisHint}</p>
          {analysis.summary && <p className="text-sm leading-relaxed">{analysis.summary}</p>}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
            {analysis.vendor && <><dt className="text-muted-foreground">{t.documents.vendor}</dt><dd>{analysis.vendor}</dd></>}
            {analysis.invoice_number && <><dt className="text-muted-foreground">{t.documents.invoiceNumber}</dt><dd>{analysis.invoice_number}</dd></>}
            {analysis.invoice_date && <><dt className="text-muted-foreground">{t.documents.invoiceDate}</dt><dd>{analysis.invoice_date}</dd></>}
            {analysis.total_amount != null && <><dt className="text-muted-foreground">{t.documents.totalAmount}</dt><dd className="tabular-nums">{analysis.currency && analysis.currency !== "EUR" ? `${analysis.total_amount} ${analysis.currency}` : formatCurrency(analysis.total_amount, locale)}</dd></>}
          </dl>
          {!!analysis.line_items?.length && (
            <div>
              <p className="mb-1 text-[12px] font-medium text-muted-foreground">{t.documents.lineItems}</p>
              <ul className="divide-y rounded-lg border bg-card text-[13px]">
                {analysis.line_items.map((li, i) => (
                  <li key={i} className="flex justify-between gap-3 px-3 py-1.5"><span>{li.description}</span><span className="tabular-nums">{li.amount != null ? formatCurrency(li.amount, locale) : "—"}</span></li>
                ))}
              </ul>
            </div>
          )}
          {analysis.suggested_category && analysis.suggested_category !== meta.category && (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-card px-3 py-2 text-[13px]">
              <span>{t.documents.suggestedCategory}: <strong>{t.documents.categories[analysis.suggested_category]}</strong></span>
              <Button size="sm" variant="ghost" onClick={() => setMeta((m) => ({ ...m, category: analysis.suggested_category! }))}>{t.documents.applyCategory}</Button>
            </div>
          )}
        </Card>
      )}
      {!aiEnabled && <p className="text-[12px] text-muted-foreground">{t.documents.aiDisabled}</p>}

      <div className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2">
        <Field label={t.documents.name} className="sm:col-span-2"><Input value={meta.name} onChange={(e) => setMeta({ ...meta, name: e.target.value })} /></Field>
        <Field label={t.documents.category}>
          <Select value={meta.category} onChange={(e) => setMeta({ ...meta, category: e.target.value as Category })}>
            {DOCUMENT_CATEGORIES.map((c) => <option key={c} value={c}>{t.documents.categories[c]}</option>)}
          </Select>
        </Field>
        <Field label={t.common.property} optional={t.common.optional}>
          <Select value={meta.property_id} onChange={(e) => setMeta({ ...meta, property_id: e.target.value })}>
            <option value="">—</option>
            {properties.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </Select>
        </Field>
        <Field label={t.common.tenant} optional={t.common.optional}>
          <Select value={meta.tenant_id} onChange={(e) => setMeta({ ...meta, tenant_id: e.target.value })}>
            <option value="">—</option>
            {tenants.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </Select>
        </Field>
        <div className="flex items-end justify-end">
          <Button disabled={!dirty || !meta.name.trim()} loading={saving} onClick={() => startSave(async () => {
            const r = await updateDocument({ id: doc.id, ...meta });
            if (r.ok) { toast.success(t.common.saved); router.refresh(); } else toast.error(r.error);
          })}>{t.common.save}</Button>
        </div>
        {!!doc.links.length && (
          <div className="flex flex-wrap gap-1.5 sm:col-span-2">
            {doc.links.map((l) => <Link key={l.href + l.label} href={l.href} className="rounded-md bg-subtle px-2 py-1 text-[12px] hover:underline">{l.label}</Link>)}
          </div>
        )}
      </div>
    </div>
  );
}
