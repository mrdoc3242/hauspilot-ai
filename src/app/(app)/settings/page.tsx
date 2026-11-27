import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, CircleDashed, CreditCard } from "lucide-react";
import { pageContext } from "@/lib/session";
import { integrations } from "@/lib/env";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { OrganizationForm, PasswordForm, ProfileForm } from "./settings-client";

export const metadata: Metadata = { title: "Einstellungen" };

export default async function SettingsPage() {
  const { supabase, t, locale, profile, organization, orgId, role, user } = await pageContext();
  const { data: members } = await supabase.rpc("org_member_directory", { p_org: orgId });
  const integ = [
    { label: t.settings.ai, ok: integrations.anthropic(), env: "ANTHROPIC_API_KEY" },
    { label: t.settings.payments, ok: integrations.stripe() && integrations.stripeWebhook(), env: "STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_*" },
    { label: t.settings.email, ok: integrations.resend(), env: "RESEND_API_KEY, RESEND_FROM_EMAIL" },
    { label: t.settings.cron, ok: Boolean(process.env.CRON_SECRET), env: "CRON_SECRET" },
  ];
  return (
    <>
      <PageHeader title={t.settings.title} description={t.settings.subtitle} actions={<Button variant="outline" asChild><Link href="/settings/billing"><CreditCard /> {t.billing.title}</Link></Button>} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Section title={t.settings.profile}>
          <ProfileForm defaults={{ full_name: profile?.full_name ?? "", phone: profile?.phone ?? "", locale: (profile?.locale === "en" ? "en" : "de") }} email={user.email ?? ""} />
        </Section>
        <Section title={t.settings.organization}>
          <OrganizationForm defaults={{ name: organization.name, country: organization.country as "AT", sender_email: organization.sender_email ?? "" }} canEdit={role !== "member"} />
        </Section>
        <Section title={t.settings.security}>
          <PasswordForm />
        </Section>
        <Section title={t.settings.integrations} description={t.settings.integrationsHint}>
          <ul className="divide-y rounded-lg border">
            {integ.map((i) => (
              <li key={i.label} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-[13.5px] font-medium">{i.label}</p>
                  <p className="truncate font-mono text-[11.5px] text-muted-foreground">{i.env}</p>
                </div>
                {i.ok ? <Badge variant="success"><CheckCircle2 /> {t.settings.configured}</Badge> : <Badge variant="muted"><CircleDashed /> {t.settings.notConfigured}</Badge>}
              </li>
            ))}
          </ul>
        </Section>
        <Section title={t.settings.members} description={t.settings.membersHint} className="lg:col-span-2">
          <ul className="divide-y rounded-lg border">
            {(members ?? []).map((m) => (
              <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-[13.5px]">
                <span className="min-w-0"><span className="font-medium">{m.full_name ?? m.email}</span> <span className="text-muted-foreground">{m.email}</span></span>
                <span className="flex items-center gap-3 text-[12px] text-muted-foreground">
                  {t.settings.joined} {formatDate(m.joined_at, locale)}
                  <Badge variant={m.role === "owner" ? "info" : "muted"}>{t.settings.roles[m.role as "owner"]}</Badge>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  );
}

function Section({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <Card className={`gap-4 p-5 ${className ?? ""}`}>
      <div>
        <h2 className="font-semibold">{title}</h2>
        {description && <p className="text-[13px] text-muted-foreground">{description}</p>}
      </div>
      {children}
    </Card>
  );
}
