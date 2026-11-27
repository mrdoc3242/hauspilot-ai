import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CreditCard, FileSignature, FileText, Home, Mail, Phone, Plus, Upload, Wallet } from "lucide-react";
import { pageContext } from "@/lib/session";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { StatCard } from "@/components/app/stat-card";
import { StatusBadge } from "@/components/app/status-badge";
import { DocumentOpenButtons } from "@/components/app/document-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LeaseDialog } from "@/components/forms/lease-dialog";
import { DocumentUploadDialog } from "@/components/forms/document-upload";
import { getApartmentOptions, getTenantOptions, isLeaseCurrent } from "@/lib/queries";
import { formatCurrency, formatDate, formatMonth, initials, isoDate, toNumber } from "@/lib/utils";
import { TenantActions } from "./tenant-client";
import { LeaseRowActions } from "../../contracts/lease-row-actions";

export default async function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, t, locale } = await pageContext();
  const { data: tenant } = await supabase.from("tenants").select("*").eq("id", id).maybeSingle();
  if (!tenant) notFound();

  const [{ data: leases }, { data: payments }, { data: docs }, aptOptions, tenantOptions] = await Promise.all([
    supabase.from("leases").select("*, apartments(id, unit_number, property_id, properties(id, name, address, city))").eq("tenant_id", id).order("start_date", { ascending: false }),
    supabase.from("payments").select("*").eq("tenant_id", id).order("period_month", { ascending: false }).limit(36),
    supabase.from("documents").select("*").eq("tenant_id", id).order("created_at", { ascending: false }),
    getApartmentOptions(supabase),
    getTenantOptions(supabase),
  ]);
  const today = isoDate();
  const current = (leases ?? []).find((l) => isLeaseCurrent(l, today));
  const balance = (payments ?? []).filter((p) => p.status === "overdue" || p.status === "partially_paid").reduce((s, p) => s + toNumber(p.amount_due) - toNumber(p.amount_paid), 0);
  const paidTotal = (payments ?? []).reduce((s, p) => s + toNumber(p.amount_paid), 0);
  const name = `${tenant.first_name} ${tenant.last_name}`;

  return (
    <>
      <PageHeader title={<span className="flex items-center gap-3"><Avatar className="size-10"><AvatarFallback className="text-sm">{initials(name)}</AvatarFallback></Avatar>{name}</span>} actions={<TenantActions tenant={tenant} />}>
        <Link href="/tenants" className="mb-3 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" /> {t.tenants.title}</Link>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>{t.tenants.contact}</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center gap-2.5"><Mail className="size-4 text-muted-foreground" />{tenant.email ? <a className="hover:underline" href={`mailto:${tenant.email}`}>{tenant.email}</a> : <span className="text-muted-foreground">{t.common.notSet}</span>}</div>
              <div className="flex items-center gap-2.5"><Phone className="size-4 text-muted-foreground" />{tenant.phone ?? <span className="text-muted-foreground">{t.common.notSet}</span>}</div>
              {tenant.notes && <p className="rounded-lg bg-subtle p-3 text-[13px] text-muted-foreground whitespace-pre-wrap">{tenant.notes}</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{t.tenants.currentLease}</CardTitle></CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              {current ? (
                <>
                  <Link href={`/properties/${current.apartments?.property_id}`} className="flex items-start gap-2.5 rounded-lg border p-3 hover:bg-subtle">
                    <Home className="mt-0.5 size-4 text-muted-foreground" />
                    <span><span className="block font-medium">{current.apartments?.unit_number} · {current.apartments?.properties?.name}</span><span className="text-xs text-muted-foreground">{current.apartments?.properties?.address}, {current.apartments?.properties?.city}</span></span>
                  </Link>
                  <Row label={t.tenants.leaseStart} value={formatDate(current.start_date, locale)} />
                  <Row label={t.tenants.leaseEnd} value={current.end_date ? formatDate(current.end_date, locale) : t.tenants.unlimited} />
                  <Row label={t.tenants.monthlyRent} value={formatCurrency(current.monthly_rent, locale)} />
                  <Row label={t.tenants.operatingCosts} value={formatCurrency(current.operating_costs, locale)} />
                  <Row label={t.tenants.deposit} value={formatCurrency(current.deposit, locale)} />
                  <Row label={t.tenants.dueDay} value={`${current.payment_due_day}.`} />
                </>
              ) : (
                <div className="py-2 text-center">
                  <p className="mb-3 text-muted-foreground">{t.tenants.noApartment}</p>
                  <LeaseDialog apartments={aptOptions} tenants={tenantOptions} defaults={{ tenant_id: tenant.id }} trigger={<Button size="sm" variant="outline"><Plus /> {t.apartments.assignTenant}</Button>} />
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label={t.tenants.balance} value={formatCurrency(balance, locale)} icon={Wallet} tone={balance > 0 ? "danger" : "success"} />
            <StatCard label={t.payments.totalPaid} value={formatCurrency(paidTotal, locale)} icon={CreditCard} tone="brand" />
            <StatCard label={t.tenants.rentalHistory} value={leases?.length ?? 0} icon={FileSignature} />
          </div>
          <Tabs defaultValue="history">
            <TabsList>
              <TabsTrigger value="history"><FileSignature /> {t.tenants.rentalHistory}</TabsTrigger>
              <TabsTrigger value="payments"><CreditCard /> {t.tenants.paymentHistory}</TabsTrigger>
              <TabsTrigger value="documents"><FileText /> {t.tenants.documents}</TabsTrigger>
            </TabsList>
            <TabsContent value="history">
              <Card className="overflow-hidden">
                {!leases?.length ? <EmptyState compact icon={FileSignature} title={t.contracts.emptyTitle} /> : (
                  <Table>
                    <TableHeader><TableRow>
                      <TableHead>{t.contracts.apartment}</TableHead><TableHead>{t.contracts.start}</TableHead><TableHead>{t.contracts.end}</TableHead>
                      <TableHead className="text-right">{t.contracts.rent}</TableHead><TableHead>{t.contracts.status}</TableHead><TableHead />
                    </TableRow></TableHeader>
                    <TableBody>
                      {leases.map((l) => (
                        <TableRow key={l.id}>
                          <TableCell className="font-medium">{l.apartments?.unit_number} <span className="font-normal text-muted-foreground">· {l.apartments?.properties?.name}</span></TableCell>
                          <TableCell className="tabular">{formatDate(l.start_date, locale)}</TableCell>
                          <TableCell className="tabular">{l.end_date ? formatDate(l.end_date, locale) : t.tenants.unlimited}</TableCell>
                          <TableCell className="text-right tabular">{formatCurrency(toNumber(l.monthly_rent) + toNumber(l.operating_costs), locale)}</TableCell>
                          <TableCell><StatusBadge kind="lease" value={l.status} /></TableCell>
                          <TableCell><LeaseRowActions lease={{ ...l, important_clauses: (l.important_clauses as string[]) ?? [] } as never} apartments={aptOptions} tenants={tenantOptions} /></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </Card>
            </TabsContent>
            <TabsContent value="payments">
              <Card className="overflow-hidden">
                {!payments?.length ? <EmptyState compact icon={CreditCard} title={t.payments.emptyTitle} /> : (
                  <Table>
                    <TableHeader><TableRow>
                      <TableHead>{t.payments.period}</TableHead><TableHead>{t.payments.dueDate}</TableHead>
                      <TableHead className="text-right">{t.payments.amountDue}</TableHead><TableHead className="text-right">{t.payments.amountPaid}</TableHead><TableHead>{t.common.status}</TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {payments.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="font-medium">{formatMonth(p.period_month, locale, "long")}</TableCell>
                          <TableCell className="tabular text-muted-foreground">{formatDate(p.due_date, locale)}</TableCell>
                          <TableCell className="text-right tabular">{formatCurrency(p.amount_due, locale)}</TableCell>
                          <TableCell className="text-right tabular">{formatCurrency(p.amount_paid, locale)}</TableCell>
                          <TableCell><StatusBadge kind="payment" value={p.status} /></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </Card>
            </TabsContent>
            <TabsContent value="documents">
              <Card>
                <CardHeader className="items-center">
                  <CardTitle>{t.tenants.documents}</CardTitle>
                  <DocumentUploadDialog defaultCategory="tenant" links={{ tenant_id: tenant.id, lease_id: current?.id, apartment_id: current?.apartment_id }} trigger={<Button size="sm" variant="outline"><Upload /> {t.common.upload}</Button>} />
                </CardHeader>
                {!docs?.length ? <EmptyState compact icon={FileText} title={t.documents.emptyTitle} /> : (
                  <ul className="divide-y border-t">
                    {docs.map((d) => (
                      <li key={d.id} className="flex items-center gap-3 px-5 py-2.5">
                        <FileText className="size-4 text-muted-foreground" />
                        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{d.name}</span><span className="text-xs text-muted-foreground">{t.documents.categories[d.category as "other"]} · {formatDate(d.created_at, locale)}</span></span>
                        <DocumentOpenButtons id={d.id} />
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="flex justify-between gap-4"><span className="text-muted-foreground">{label}</span><span className="font-medium tabular">{value}</span></div>;
}
