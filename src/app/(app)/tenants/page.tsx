import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Users } from "lucide-react";
import { pageContext } from "@/lib/session";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { ListToolbar } from "@/components/app/list-toolbar";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TenantDialog } from "@/components/forms/tenant-dialog";
import { getApartmentOptions, isLeaseCurrent } from "@/lib/queries";
import { formatCurrency, formatDate, initials, isoDate, toNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Mieter" };

export default async function TenantsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const sp = await searchParams;
  const { supabase, t, locale } = await pageContext();
  let query = supabase
    .from("tenants")
    .select("*, leases(id, status, start_date, end_date, monthly_rent, operating_costs, apartments(unit_number, properties(name))), payments(amount_due, amount_paid, status)")
    .order("last_name");
  const q = sp.q?.replace(/[,()%*\\]/g, " ").trim();
  if (q) query = query.or(`first_name.ilike.%${q}%,last_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
  const [{ data: tenants }, apartments] = await Promise.all([query, getApartmentOptions(supabase)]);
  const today = isoDate();

  let rows = (tenants ?? []).map((x) => {
    const current = x.leases.find((l) => isLeaseCurrent(l, today));
    const balance = x.payments
      .filter((p) => p.status === "overdue" || p.status === "partially_paid")
      .reduce((s, p) => s + toNumber(p.amount_due) - toNumber(p.amount_paid), 0);
    return { ...x, current, balance };
  });
  if (sp.status === "active") rows = rows.filter((r) => r.current);
  if (sp.status === "inactive") rows = rows.filter((r) => !r.current);
  if (sp.status === "arrears") rows = rows.filter((r) => r.balance > 0);

  const newBtn = <TenantDialog apartments={apartments} trigger={<Button><Plus /> {t.tenants.new}</Button>} />;
  const hasAny = (tenants?.length ?? 0) > 0 || !!q;

  return (
    <>
      <PageHeader title={t.tenants.title} description={t.tenants.subtitle} actions={newBtn} />
      {!hasAny ? (
        <Card><EmptyState icon={Users} title={t.tenants.emptyTitle} description={t.tenants.emptyBody} action={newBtn} /></Card>
      ) : (
        <>
          <ListToolbar
            placeholder={t.common.search}
            filters={[{ name: "status", label: t.common.status, options: [
              { value: "active", label: t.contracts.statuses.active },
              { value: "inactive", label: t.tenants.noApartment },
              { value: "arrears", label: t.tenants.balance },
            ] }]}
          />
          <Card className="overflow-hidden">
            {rows.length === 0 ? <EmptyState compact icon={Users} title={t.common.noResults} /> : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.common.name}</TableHead>
                    <TableHead className="hidden md:table-cell">{t.tenants.contact}</TableHead>
                    <TableHead>{t.tenants.apartment}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t.tenants.leaseStart} – {t.tenants.leaseEnd}</TableHead>
                    <TableHead className="text-right">{t.tenants.monthlyRent}</TableHead>
                    <TableHead className="text-right">{t.tenants.balance}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((x) => (
                    <TableRow key={x.id} className="cursor-pointer">
                      <TableCell>
                        <Link href={`/tenants/${x.id}`} className="flex items-center gap-3">
                          <Avatar className="size-8"><AvatarFallback>{initials(`${x.first_name} ${x.last_name}`)}</AvatarFallback></Avatar>
                          <span className="font-medium hover:underline">{x.first_name} {x.last_name}</span>
                        </Link>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-muted-foreground">
                        <div className="text-[13px]">{x.email ?? "—"}</div>
                        <div className="text-[12px]">{x.phone ?? ""}</div>
                      </TableCell>
                      <TableCell>
                        {x.current?.apartments ? (
                          <span><span className="font-medium">{x.current.apartments.unit_number}</span> <span className="text-muted-foreground">· {x.current.apartments.properties?.name}</span></span>
                        ) : <StatusBadge kind="lease" value="expired" />}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-muted-foreground tabular">
                        {x.current ? `${formatDate(x.current.start_date, locale)} – ${x.current.end_date ? formatDate(x.current.end_date, locale) : t.tenants.unlimited}` : "—"}
                      </TableCell>
                      <TableCell className="text-right tabular">{x.current ? formatCurrency(toNumber(x.current.monthly_rent) + toNumber(x.current.operating_costs), locale) : "—"}</TableCell>
                      <TableCell className={`text-right tabular font-medium ${x.balance > 0 ? "text-red-600" : "text-muted-foreground"}`}>{formatCurrency(x.balance, locale)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </>
      )}
    </>
  );
}
