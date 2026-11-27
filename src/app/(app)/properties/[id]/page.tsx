import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, CalendarDays, DoorOpen, Euro, FileText, MapPin, Plus, Ruler, Wrench } from "lucide-react";
import { pageContext } from "@/lib/session";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { StatCard } from "@/components/app/stat-card";
import { StatusBadge } from "@/components/app/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApartmentDialog } from "@/components/forms/apartment-dialog";
import { getApartmentOptions, getTenantOptions, isLeaseCurrent, signedUrls } from "@/lib/queries";
import { formatCurrency, formatDate, formatNumber, isoDate, toNumber } from "@/lib/utils";
import { ApartmentRowActions, PropertyActions } from "./property-client";

export default async function PropertyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, t, locale } = await pageContext();
  const { data: p } = await supabase.from("properties").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();

  const today = isoDate();
  const [{ data: apartments }, { data: tickets }, { data: docs }, aptOptions, tenantOptions] = await Promise.all([
    supabase
      .from("apartments")
      .select("*, leases(id, status, start_date, end_date, tenant_id, tenants(id, first_name, last_name))")
      .eq("property_id", id)
      .order("unit_number"),
    supabase.from("maintenance_requests").select("id, title, status, priority, reported_at, actual_cost").eq("property_id", id).order("reported_at", { ascending: false }).limit(20),
    supabase.from("documents").select("id, name, category, created_at").eq("property_id", id).order("created_at", { ascending: false }).limit(20),
    getApartmentOptions(supabase),
    getTenantOptions(supabase),
  ]);
  const urls = p.image_path ? await signedUrls(supabase, "property-images", [p.image_path]) : {};
  const apts = (apartments ?? []).sort((a, b) => a.unit_number.localeCompare(b.unit_number, undefined, { numeric: true }));
  const occupied = apts.filter((a) => a.status === "occupied").length;
  const roll = apts.reduce((s, a) => s + toNumber(a.monthly_rent) + toNumber(a.operating_costs), 0);
  const area = apts.reduce((s, a) => s + toNumber(a.area_sqm), 0);
  const img = p.image_path ? urls[p.image_path] : null;

  return (
    <>
      <PageHeader
        title={p.name}
        description={<span className="inline-flex items-center gap-1"><MapPin className="size-3.5" /> {p.address}, {p.postal_code} {p.city} · {t.properties.countries[p.country as "AT"]}</span>}
        actions={<PropertyActions property={{ ...p, planned_units: p.planned_units, construction_year: p.construction_year } as never} />}
      >
        <Link href="/properties" className="mb-3 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" /> {t.properties.title}</Link>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:order-1">
          <StatCard label={t.properties.apartments} value={apts.length} icon={DoorOpen} hint={p.planned_units ? `${t.properties.plannedUnits}: ${p.planned_units}` : undefined} />
          <StatCard label={t.properties.occupancy} value={`${apts.length ? Math.round((occupied / apts.length) * 100) : 0}%`} icon={Building2} tone="success" hint={`${occupied} / ${apts.length}`} />
          <StatCard label={t.properties.rentRoll} value={formatCurrency(roll, locale, { compact: true })} icon={Euro} tone="brand" hint={t.common.perMonth} />
          <StatCard label="m²" value={formatNumber(area, locale, 1)} icon={Ruler} hint={area ? `${formatCurrency(roll / area, locale)} / m²` : undefined} />
        </div>
        <Card className="overflow-hidden lg:order-2 lg:row-span-2">
          <div className="h-44 bg-gradient-to-br from-slate-100 via-slate-50 to-indigo-50">
            {img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={img} alt={p.name} className="size-full object-cover" />
            ) : (
              <div className="flex size-full items-center justify-center"><Building2 className="size-12 text-slate-300" strokeWidth={1.25} /></div>
            )}
          </div>
          <CardContent className="grid gap-3 pt-4 text-sm">
            <Row label={t.properties.type} value={t.properties.types[p.property_type as "other"]} />
            <Row label={t.properties.constructionYear} value={p.construction_year ?? "—"} icon={CalendarDays} />
            <Row label={t.properties.plannedUnits} value={p.planned_units ?? "—"} />
            {p.notes && <div className="rounded-lg bg-subtle p-3 text-[13px] text-muted-foreground whitespace-pre-wrap">{p.notes}</div>}
          </CardContent>
        </Card>

        <div className="min-w-0 lg:order-3">
          <Tabs defaultValue="apartments">
            <TabsList>
              <TabsTrigger value="apartments"><DoorOpen /> {t.properties.apartments} <span className="text-muted-foreground">{apts.length}</span></TabsTrigger>
              <TabsTrigger value="maintenance"><Wrench /> {t.properties.maintenanceTab}</TabsTrigger>
              <TabsTrigger value="documents"><FileText /> {t.properties.documentsTab}</TabsTrigger>
            </TabsList>
            <TabsContent value="apartments">
              <Card>
                <CardHeader className="items-center">
                  <CardTitle>{t.properties.apartments}</CardTitle>
                  <ApartmentDialog propertyId={p.id} trigger={<Button size="sm"><Plus /> {t.apartments.new}</Button>} />
                </CardHeader>
                {apts.length === 0 ? (
                  <EmptyState compact icon={DoorOpen} title={t.apartments.emptyTitle} description={t.apartments.emptyBody} />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t.apartments.unitNumber}</TableHead>
                        <TableHead className="hidden md:table-cell">{t.apartments.floor}</TableHead>
                        <TableHead className="hidden md:table-cell">m² / {t.apartments.rooms}</TableHead>
                        <TableHead className="text-right">{t.apartments.totalRent}</TableHead>
                        <TableHead>{t.apartments.status}</TableHead>
                        <TableHead>{t.apartments.tenant}</TableHead>
                        <TableHead />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {apts.map((a) => {
                        const current = a.leases.find((l) => isLeaseCurrent(l, today));
                        return (
                          <TableRow key={a.id}>
                            <TableCell className="font-medium">{a.unit_number}</TableCell>
                            <TableCell className="hidden md:table-cell text-muted-foreground">{a.floor ?? "—"}</TableCell>
                            <TableCell className="hidden md:table-cell text-muted-foreground tabular">{a.area_sqm ? formatNumber(a.area_sqm, locale, 1) : "—"} · {a.rooms ?? "—"}</TableCell>
                            <TableCell className="text-right tabular">
                              <div className="font-medium">{formatCurrency(toNumber(a.monthly_rent) + toNumber(a.operating_costs), locale)}</div>
                              <div className="text-[11.5px] text-muted-foreground">{formatCurrency(a.monthly_rent, locale)} + {formatCurrency(a.operating_costs, locale)} BK</div>
                            </TableCell>
                            <TableCell><StatusBadge kind="apartment" value={a.status} /></TableCell>
                            <TableCell>
                              {current?.tenants ? (
                                <Link href={`/tenants/${current.tenants.id}`} className="font-medium hover:underline">{current.tenants.first_name} {current.tenants.last_name}</Link>
                              ) : <span className="text-muted-foreground">{t.apartments.noTenant}</span>}
                            </TableCell>
                            <TableCell>
                              <ApartmentRowActions
                                apartment={a as never}
                                propertyId={p.id}
                                hasTenant={!!current}
                                apartments={aptOptions}
                                tenants={tenantOptions}
                              />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </Card>
            </TabsContent>
            <TabsContent value="maintenance">
              <Card>
                {!tickets?.length ? <EmptyState compact icon={Wrench} title={t.maintenance.emptyTitle} /> : (
                  <ul className="divide-y">
                    {tickets.map((m) => (
                      <li key={m.id}>
                        <Link href={`/maintenance?ticket=${m.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-subtle">
                          <span className="min-w-0 flex-1 truncate text-sm font-medium">{m.title}</span>
                          <StatusBadge kind="priority" value={m.priority} />
                          <StatusBadge kind="maintenance" value={m.status} />
                          <span className="hidden w-24 text-right text-xs text-muted-foreground sm:block">{formatDate(m.reported_at, locale)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </TabsContent>
            <TabsContent value="documents">
              <Card>
                {!docs?.length ? <EmptyState compact icon={FileText} title={t.documents.emptyTitle} action={<Button asChild variant="outline" size="sm"><Link href="/documents">{t.documents.upload}</Link></Button>} /> : (
                  <ul className="divide-y">
                    {docs.map((d) => (
                      <li key={d.id}>
                        <Link href={`/documents?doc=${d.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-subtle">
                          <FileText className="size-4 text-muted-foreground" />
                          <span className="min-w-0 flex-1 truncate text-sm font-medium">{d.name}</span>
                          <span className="text-xs text-muted-foreground">{t.documents.categories[d.category as "other"]}</span>
                        </Link>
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

function Row({ label, value, icon: Icon }: { label: string; value: React.ReactNode; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="flex items-center gap-1.5 text-muted-foreground">{Icon && <Icon className="size-3.5" />}{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}
