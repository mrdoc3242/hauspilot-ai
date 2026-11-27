import type { Metadata } from "next";
import { FolderOpen, Upload } from "lucide-react";
import { pageContext } from "@/lib/session";
import { integrations } from "@/lib/env";
import { PageHeader } from "@/components/app/page-header";
import { ListToolbar } from "@/components/app/list-toolbar";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DocumentUploadDialog } from "@/components/forms/document-upload";
import { DOCUMENT_CATEGORIES } from "@/lib/validation/schemas";
import { fmt } from "@/i18n";
import { DocumentsTable, type DocRow } from "./documents-client";

export const metadata: Metadata = { title: "Dokumente" };

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; property?: string; tenant?: string; doc?: string }> }) {
  const sp = await searchParams;
  const { supabase, t } = await pageContext();
  let query = supabase
    .from("documents")
    .select("*, properties(name), apartments(unit_number), tenants(first_name, last_name), maintenance_requests(title)")
    .order("created_at", { ascending: false })
    .limit(500);
  if (sp.category && (DOCUMENT_CATEGORIES as readonly string[]).includes(sp.category)) query = query.eq("category", sp.category);
  if (sp.property) query = query.eq("property_id", sp.property);
  if (sp.tenant) query = query.eq("tenant_id", sp.tenant);
  if (sp.q) query = query.ilike("name", `%${sp.q.replace(/[%*\\,()]/g, "")}%`);

  const [{ data: docs }, { data: props }, { data: tenants }, { count: total }] = await Promise.all([
    query,
    supabase.from("properties").select("id, name").order("name"),
    supabase.from("tenants").select("id, first_name, last_name").order("last_name"),
    supabase.from("documents").select("id", { count: "exact", head: true }),
  ]);
  const properties = (props ?? []).map((p) => ({ id: p.id, label: p.name }));
  const tenantOpts = (tenants ?? []).map((x) => ({ id: x.id, label: `${x.last_name}, ${x.first_name}` }));
  const rows: DocRow[] = (docs ?? []).map((d) => ({
    id: d.id,
    name: d.name,
    category: d.category as DocRow["category"],
    mime_type: d.mime_type,
    size_bytes: d.size_bytes,
    created_at: d.created_at,
    property_id: d.property_id,
    tenant_id: d.tenant_id,
    ai_extraction: d.ai_extraction as DocRow["ai_extraction"],
    links: [
      d.properties && { href: `/properties/${d.property_id}`, label: d.properties.name + (d.apartments ? ` · ${d.apartments.unit_number}` : "") },
      d.tenants && { href: `/tenants/${d.tenant_id}`, label: `${d.tenants.first_name} ${d.tenants.last_name}` },
      d.lease_id && { href: `/contracts`, label: t.nav.contracts },
      d.maintenance_requests && { href: `/maintenance`, label: d.maintenance_requests.title },
    ].filter(Boolean) as DocRow["links"],
  }));

  const upload = <DocumentUploadDialog properties={properties} tenants={tenantOpts} trigger={<Button><Upload /> {t.documents.upload}</Button>} />;

  return (
    <>
      <PageHeader title={t.documents.title} description={`${t.documents.subtitle} ${fmt(t.documents.count, { count: total ?? 0 })}`} actions={upload} />
      {!total ? (
        <Card><EmptyState icon={FolderOpen} title={t.documents.emptyTitle} description={t.documents.emptyBody} action={upload} /></Card>
      ) : (
        <>
          <ListToolbar
            placeholder={t.common.search}
            filters={[
              { name: "category", label: t.documents.category, options: DOCUMENT_CATEGORIES.map((c) => ({ value: c, label: t.documents.categories[c] })) },
              { name: "property", label: t.common.property, options: properties.map((p) => ({ value: p.id, label: p.label })) },
              { name: "tenant", label: t.common.tenant, options: tenantOpts.map((p) => ({ value: p.id, label: p.label })) },
            ]}
          />
          <DocumentsTable rows={rows} properties={properties} tenants={tenantOpts} aiEnabled={integrations.anthropic()} initialDoc={sp.doc ?? null} />
        </>
      )}
    </>
  );
}
