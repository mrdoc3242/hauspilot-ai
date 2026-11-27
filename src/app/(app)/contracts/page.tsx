import Link from "next/link";
import type { Metadata } from "next";
import { FileSignature, Paperclip, Plus } from "lucide-react";
import { pageContext } from "@/lib/session";
import { integrations } from "@/lib/env";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { ListToolbar } from "@/components/app/list-toolbar";
import { StatusBadge } from "@/components/app/status-badge";
import { DocumentOpenButtons } from "@/components/app/document-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LeaseDialog } from "@/components/forms/lease-dialog";
import { getApartmentOptions, getTenantOptions } from "@/lib/queries";
import { addDays, formatCurrency, formatDate, isoDate, toNumber } from "@/lib/utils";
import { fmt } from "@/i18n";
import { ContractUpload } from "./contract-upload";
import { LeaseRowActions } from "./lease-row-actions";

export const metadata: Metadata = { title: "Mietverträge" };

export default async function ContractsPage({ searchParams }: { searchParams: Promise<{ status?: string; expiring?: string; q?: string }> }) {
  const sp = await searchParams;
  const { supabase, t, locale } = await pageContext();
  let query = supabase
    .from("leases")
    .select("*, tenants(id, first_name, last_name), apartments(unit_number, properties(name)), documents!leases_document_id_organization_id_fkey(id, name)")
    .order("start_date", { ascending: false });
  if (sp.status) query = query.eq("status", sp.status);
  if (sp.expiring) query = query.eq("status", "active").gte("end_date", isoDate()).lte("end_date", isoDate(addDays(new Date(), Number(sp.expiring) || 90)));
  const [{ data: leases, error }, apartments, tenants] = await Promise.all([query, getApartmentOptions(supabase), getTenantOptions(supabase)]);
  if (error) console.error(error);
  const q = sp.q?.toLowerCase().trim();
  const rows = (leases ?? []).filter((l) => !q || `${l.tenants?.first_name} ${l.tenants?.last_name} ${l.apartments?.unit_number} ${l.apartments?.properties?.name}`.toLowerCase().includes(q));
  const today = new Date(new Date().toDateString());

  const actions = (
    <>
      <LeaseDialog apartments={apartments} tenants={tenants} trigger={<Button variant="outline"><Plus /> {t.contracts.new}</Button>} />
      <ContractUpload aiEnabled={integrations.anthropic()} apartments={apartments} tenants={tenants} />
    </>
  );

  return (
    <>
      <PageHeader title={t.contracts.title} description={t.contracts.subtitle} actions={actions} />
      <ListToolbar
        placeholder={t.common.search}
        filters={[
          { name: "status", label: t.contracts.status, options: (["active", "draft", "terminated", "expired"] as const).map((s) => ({ value: s, label: t.contracts.statuses[s] })) },
          { name: "expiring", label: t.dashboard.expiringContracts, options: [{ value: "30", label: "30 " + t.common.days }, { value: "90", label: "90 " + t.common.days }, { value: "180", label: "180 " + t.common.days }] },
        ]}
      />
      <Card className="overflow-hidden">
        {!rows.length ? (
          <EmptyState icon={FileSignature} title={leases?.length ? t.common.noResults : t.contracts.emptyTitle} description={leases?.length ? undefined : t.contracts.emptyBody} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.contracts.tenant}</TableHead>
                <TableHead>{t.contracts.apartment}</TableHead>
                <TableHead>{t.contracts.start}</TableHead>
                <TableHead>{t.contracts.end}</TableHead>
                <TableHead className="text-right">{t.contracts.rent}</TableHead>
                <TableHead className="hidden lg:table-cell text-right">{t.contracts.deposit}</TableHead>
                <TableHead>{t.contracts.status}</TableHead>
                <TableHead>{t.contracts.document}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((l) => {
                const daysLeft = l.end_date ? Math.round((new Date(l.end_date + "T00:00:00").getTime() - today.getTime()) / 86400000) : null;
                const doc = l.documents;
                return (
                  <TableRow key={l.id}>
                    <TableCell><Link href={`/tenants/${l.tenants?.id}`} className="font-medium hover:underline">{l.tenants?.first_name} {l.tenants?.last_name}</Link></TableCell>
                    <TableCell>{l.apartments?.unit_number} <span className="text-muted-foreground">· {l.apartments?.properties?.name}</span></TableCell>
                    <TableCell className="tabular">{formatDate(l.start_date, locale)}</TableCell>
                    <TableCell className="tabular">
                      {l.end_date ? formatDate(l.end_date, locale) : <span className="text-muted-foreground">{t.tenants.unlimited}</span>}
                      {l.status === "active" && daysLeft !== null && daysLeft >= 0 && daysLeft <= 90 && <div className="text-[11.5px] font-medium text-amber-600">{fmt(t.contracts.expiresIn, { days: daysLeft })}</div>}
                    </TableCell>
                    <TableCell className="text-right tabular">{formatCurrency(toNumber(l.monthly_rent) + toNumber(l.operating_costs), locale)}</TableCell>
                    <TableCell className="hidden lg:table-cell text-right tabular text-muted-foreground">{formatCurrency(l.deposit, locale)}</TableCell>
                    <TableCell><StatusBadge kind="lease" value={l.status} /></TableCell>
                    <TableCell>{doc ? <span className="flex items-center gap-1"><Paperclip className="size-3.5 text-muted-foreground" /><DocumentOpenButtons id={doc.id} /></span> : <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell><LeaseRowActions lease={{ ...l, important_clauses: (l.important_clauses as string[]) ?? [] } as never} apartments={apartments} tenants={tenants} /></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>
    </>
  );
}
