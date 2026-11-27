import type { Metadata } from "next";
import { AlertTriangle, Banknote, CircleDollarSign, Info, Plus, Receipt } from "lucide-react";
import { pageContext } from "@/lib/session";
import { PageHeader } from "@/components/app/page-header";
import { ListToolbar } from "@/components/app/list-toolbar";
import { StatCard } from "@/components/app/stat-card";
import { EmptyState } from "@/components/app/empty-state";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency, formatDate, formatMonth, toNumber } from "@/lib/utils";
import { PAYMENT_STATUSES } from "@/lib/validation/schemas";
import Link from "next/link";
import {
  CsvImportDialog, GeneratePaymentsButton, ReceiptsDialog, RecordPaymentDialog, ReminderButton, RematchButton, TransactionActions,
} from "./payments-client";

export const metadata: Metadata = { title: "Zahlungen" };

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ month?: string; status?: string; q?: string; tab?: string }> }) {
  const sp = await searchParams;
  const { supabase, t, locale } = await pageContext();

  const month = sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : "";
  let pq = supabase
    .from("payments")
    .select("*, tenants(id, first_name, last_name), apartments(unit_number, properties(name))")
    .order("period_month", { ascending: false })
    .order("due_date", { ascending: true })
    .limit(500);
  if (month) pq = pq.eq("period_month", `${month}-01`);
  if (sp.status && (PAYMENT_STATUSES as readonly string[]).includes(sp.status)) pq = pq.eq("status", sp.status);

  const [{ data: payments }, { data: months }, { data: txs }, { data: openAll }, { count: leaseCount }] = await Promise.all([
    pq,
    supabase.from("payments").select("period_month").order("period_month", { ascending: false }).limit(1000),
    supabase.from("bank_transactions").select("*").order("booking_date", { ascending: false }).limit(300),
    supabase.from("payments").select("id, period_month, amount_due, amount_paid, tenants(first_name, last_name), apartments(unit_number)").neq("status", "paid").order("period_month"),
    supabase.from("leases").select("id", { count: "exact", head: true }).eq("status", "active"),
  ]);

  const q = (sp.q ?? "").trim().toLowerCase();
  const rows = (payments ?? []).filter((p) => !q || `${p.tenants?.first_name} ${p.tenants?.last_name} ${p.apartments?.unit_number} ${p.apartments?.properties?.name}`.toLowerCase().includes(q));
  const totalDue = rows.reduce((s, p) => s + toNumber(p.amount_due), 0);
  const totalPaid = rows.reduce((s, p) => s + toNumber(p.amount_paid), 0);
  const overdue = rows.filter((p) => p.status === "overdue");

  const monthOptions = [...new Set((months ?? []).map((m) => m.period_month.slice(0, 7)))].map((m) => ({ value: m, label: formatMonth(`${m}-01`, locale, "long") }));
  const openOptions = (openAll ?? []).map((p) => ({
    id: p.id,
    label: `${p.tenants?.last_name ?? ""} ${p.apartments?.unit_number ? `(${p.apartments.unit_number})` : ""} · ${formatMonth(p.period_month, locale)} · ${formatCurrency(toNumber(p.amount_due) - toNumber(p.amount_paid), locale)}`,
  }));
  const openById = new Map(openOptions.map((o) => [o.id, o]));
  const unmatchedCount = (txs ?? []).filter((x) => x.match_status === "unmatched" || x.match_status === "suggested").length;

  return (
    <>
      <PageHeader
        title={t.payments.title}
        description={t.payments.subtitle}
        actions={<div className="flex flex-wrap gap-2"><CsvImportDialog /><GeneratePaymentsButton /></div>}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t.payments.totalDue} value={formatCurrency(totalDue, locale)} icon={Receipt} />
        <StatCard label={t.payments.totalPaid} value={formatCurrency(totalPaid, locale)} icon={CircleDollarSign} tone="success" />
        <StatCard label={t.payments.totalOutstanding} value={formatCurrency(Math.max(0, totalDue - totalPaid), locale)} icon={Banknote} tone="warning" />
        <StatCard label={t.payments.overdueCount} value={overdue.length} icon={AlertTriangle} tone="danger" />
      </div>

      <Tabs defaultValue={sp.tab === "bank" ? "bank" : "payments"}>
        <TabsList className="mb-3">
          <TabsTrigger value="payments">{t.payments.title}</TabsTrigger>
          <TabsTrigger value="bank">{t.payments.transactions}{unmatchedCount ? <Badge variant="warning" className="ml-1.5">{unmatchedCount}</Badge> : null}</TabsTrigger>
        </TabsList>

        <TabsContent value="payments">
          <ListToolbar
            placeholder={t.common.search}
            filters={[
              { name: "month", label: t.payments.period, options: monthOptions },
              { name: "status", label: t.common.status, options: PAYMENT_STATUSES.map((s) => ({ value: s, label: t.payments.statuses[s] })) },
            ]}
          />
          <Card className="overflow-hidden p-0">
            {!rows.length ? (
              <EmptyState
                icon={Receipt}
                title={t.payments.emptyTitle}
                description={leaseCount ? t.payments.emptyBody : t.contracts.emptyBody}
                action={!leaseCount ? <Button asChild variant="outline"><Link href="/contracts"><Plus /> {t.contracts.title}</Link></Button> : undefined}
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.common.tenant}</TableHead>
                    <TableHead className="hidden md:table-cell">{t.payments.period}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t.payments.dueDate}</TableHead>
                    <TableHead className="text-right">{t.payments.amountDue}</TableHead>
                    <TableHead className="hidden text-right lg:table-cell">{t.payments.amountPaid}</TableHead>
                    <TableHead>{t.common.status}</TableHead>
                    <TableHead className="text-right"><span className="sr-only">{t.common.actions}</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((p) => {
                    const outstanding = toNumber(p.amount_due) - toNumber(p.amount_paid);
                    return (
                      <TableRow key={p.id}>
                        <TableCell>
                          <Link href={`/tenants/${p.tenant_id}`} className="font-medium hover:underline">{p.tenants?.first_name} {p.tenants?.last_name}</Link>
                          <div className="text-[12px] text-muted-foreground">{p.apartments?.properties?.name} · {p.apartments?.unit_number}<span className="md:hidden"> · {formatMonth(p.period_month, locale)}</span></div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">{formatMonth(p.period_month, locale, "long")}</TableCell>
                        <TableCell className="hidden sm:table-cell tabular-nums">{formatDate(p.due_date, locale)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatCurrency(p.amount_due, locale)}</TableCell>
                        <TableCell className="hidden text-right tabular-nums lg:table-cell">{formatCurrency(p.amount_paid, locale)}</TableCell>
                        <TableCell>
                          <StatusBadge kind="payment" value={p.status} />
                          {p.last_reminder_at && <div className="mt-0.5 text-[11px] text-muted-foreground">{t.payments.remind}: {formatDate(p.last_reminder_at, locale)}</div>}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            {toNumber(p.amount_paid) > 0 && <ReceiptsDialog paymentId={p.id} />}
                            {p.status === "overdue" && <ReminderButton paymentId={p.id} />}
                            {outstanding > 0 && (
                              <RecordPaymentDialog
                                paymentId={p.id}
                                outstanding={outstanding}
                                label={`${p.tenants?.first_name} ${p.tenants?.last_name} · ${formatMonth(p.period_month, locale, "long")}`}
                                trigger={<Button size="sm" variant="outline"><Plus /> <span className="hidden sm:inline">{t.payments.record}</span></Button>}
                              />
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="bank">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-[13px] text-muted-foreground"><Info className="size-4 shrink-0" /> {t.payments.noBankIntegration}</p>
            {unmatchedCount > 0 && <RematchButton />}
          </div>
          <Card className="overflow-hidden p-0">
            {!txs?.length ? (
              <EmptyState icon={Banknote} title={t.payments.noTransactions} description={t.payments.importHint} action={<CsvImportDialog />} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.payments.booking}</TableHead>
                    <TableHead>{t.payments.counterparty}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t.payments.reference}</TableHead>
                    <TableHead className="text-right">{t.common.amount}</TableHead>
                    <TableHead className="text-right">{t.payments.matchSuggestions}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {txs.map((x) => {
                    const sug = x.suggested_payment_id && x.match_status === "suggested" ? openById.get(x.suggested_payment_id) ?? null : null;
                    return (
                      <TableRow key={x.id}>
                        <TableCell className="tabular-nums">{formatDate(x.booking_date, locale)}</TableCell>
                        <TableCell>
                          <div className="max-w-56 truncate font-medium">{x.counterparty ?? "—"}</div>
                          <div className="max-w-56 truncate text-[12px] text-muted-foreground lg:hidden">{x.reference}</div>
                          {sug && <div className="mt-1 text-[12px] text-brand">{t.payments.suggested}: {sug.label} <span className="text-muted-foreground">({t.payments.score} {x.match_score})</span></div>}
                        </TableCell>
                        <TableCell className="hidden max-w-72 truncate text-muted-foreground lg:table-cell" title={x.reference ?? ""}>{x.reference ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatCurrency(x.amount, locale)}</TableCell>
                        <TableCell className="text-right">
                          <TransactionActions tx={x} suggestion={sug} openPayments={openOptions} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
