import Link from "next/link";
import type { Metadata } from "next";
import { Building2, MapPin, Plus } from "lucide-react";
import { pageContext } from "@/lib/session";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import { PropertyDialog } from "@/components/forms/property-dialog";
import { signedUrls } from "@/lib/queries";
import { formatCurrency, toNumber } from "@/lib/utils";
import { fmt } from "@/i18n";

export const metadata: Metadata = { title: "Objekte" };

export default async function PropertiesPage() {
  const { supabase, t, locale } = await pageContext();
  const { data: properties } = await supabase
    .from("properties")
    .select("*, apartments(id, status, monthly_rent, operating_costs)")
    .order("created_at", { ascending: false });
  const urls = await signedUrls(supabase, "property-images", (properties ?? []).map((p) => p.image_path ?? ""));

  const newBtn = <PropertyDialog trigger={<Button><Plus /> {t.properties.new}</Button>} />;

  return (
    <>
      <PageHeader title={t.properties.title} description={t.properties.subtitle} actions={newBtn} />
      {!properties?.length ? (
        <div className="rounded-xl border bg-card shadow-card">
          <EmptyState icon={Building2} title={t.properties.emptyTitle} description={t.properties.emptyBody} action={newBtn} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {properties.map((p) => {
            const total = p.apartments.length;
            const occ = p.apartments.filter((a) => a.status === "occupied").length;
            const roll = p.apartments.reduce((s, a) => s + toNumber(a.monthly_rent) + toNumber(a.operating_costs), 0);
            const pct = total ? Math.round((occ / total) * 100) : 0;
            const img = p.image_path ? urls[p.image_path] : null;
            return (
              <Link key={p.id} href={`/properties/${p.id}`} className="group overflow-hidden rounded-xl border bg-card shadow-card transition-all hover:-translate-y-0.5 hover:shadow-elevated">
                <div className="relative h-36 overflow-hidden bg-gradient-to-br from-slate-100 via-slate-50 to-indigo-50">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt={p.name} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                  ) : (
                    <div className="flex size-full items-center justify-center"><Building2 className="size-10 text-slate-300" strokeWidth={1.25} /></div>
                  )}
                  <span className="absolute left-3 top-3 rounded-md bg-white/90 px-2 py-0.5 text-[11px] font-medium shadow-sm backdrop-blur">
                    {t.properties.types[p.property_type as keyof typeof t.properties.types]}
                  </span>
                </div>
                <div className="p-4">
                  <h3 className="truncate font-semibold tracking-tight">{p.name}</h3>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-[13px] text-muted-foreground">
                    <MapPin className="size-3.5 shrink-0" /> {p.address}, {p.postal_code} {p.city}
                  </p>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-[12px]">
                    <div><div className="text-muted-foreground">{t.properties.apartments}</div><div className="mt-0.5 text-sm font-semibold tabular">{total}</div></div>
                    <div><div className="text-muted-foreground">{t.properties.occupancy}</div><div className="mt-0.5 text-sm font-semibold tabular">{pct}%</div></div>
                    <div><div className="text-muted-foreground">{t.properties.rentRoll}</div><div className="mt-0.5 text-sm font-semibold tabular">{formatCurrency(roll, locale, { compact: true })}</div></div>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-2 text-[11.5px] text-muted-foreground">{fmt(t.properties.units, { count: total })} · {occ} {t.apartments.statuses.occupied.toLowerCase()}</p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
