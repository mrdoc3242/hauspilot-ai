import type { Metadata } from "next";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { pageContext } from "@/lib/session";
import { integrations } from "@/lib/env";
import { PLANS, PAID_PLANS, effectivePlan } from "@/lib/plans";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { Card } from "@/components/ui/card";
import { fmt } from "@/i18n";
import { cn, formatDate } from "@/lib/utils";
import { ManageButton, PlanButton } from "./billing-client";

export const metadata: Metadata = { title: "Abonnement" };

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
  const sp = await searchParams;
  const { supabase, t, locale, subscription, role, organization } = await pageContext();
  const demo = Boolean(organization.is_demo);
  const { count } = await supabase.from("apartments").select("id", { count: "exact", head: true });
  const plan = effectivePlan(subscription);
  const limit = demo ? 50 : PLANS[plan].apartments;
  const used = count ?? 0;
  const stripeOk = integrations.stripe();
  const canManage = role !== "member" && !demo;
  const hasPaidSub = !!subscription?.stripe_subscription_id && ["active", "trialing", "past_due"].includes(subscription.status);
  const features = [t.plans.features.core, t.plans.features.ai, t.plans.features.csv, t.plans.features.email];

  return (
    <>
      <PageHeader title={t.billing.title} description={t.billing.subtitle} />
      {sp.checkout === "success" && (
        plan !== "free"
          ? <Banner tone="success" icon={CheckCircle2}>{t.plans[plan].name}: {t.billing.statuses.active}</Banner>
          : <Banner tone="info" icon={Info}>{t.billing.successPending}</Banner>
      )}
      {sp.checkout === "canceled" && <Banner tone="info" icon={Info}>{t.billing.canceled}</Banner>}
      {demo && <Banner tone="info" icon={Info}>Demo-Organisation: Es findet keine Abrechnung statt. / Demo organization: no billing.</Banner>}
      {!stripeOk && <Banner tone="warning" icon={AlertTriangle}>{t.billing.stripeNotConfigured}</Banner>}
      {subscription?.status === "past_due" && <Banner tone="warning" icon={AlertTriangle}>{t.billing.statuses.past_due}</Banner>}

      <Card className="mb-6 gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[12.5px] font-medium uppercase tracking-wide text-muted-foreground">{t.billing.currentPlan}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="text-xl font-semibold">{t.plans[plan].name}</span>
            <StatusBadge kind="subscription" value={subscription?.status ?? "free"} />
          </div>
          {subscription?.current_period_end && hasPaidSub && (
            <p className="mt-1 text-[13px] text-muted-foreground">
              {fmt(subscription.cancel_at_period_end ? t.billing.cancels : t.billing.renews, { date: formatDate(subscription.current_period_end, locale) })}
            </p>
          )}
        </div>
        <div className="min-w-56">
          <div className="mb-1 flex justify-between text-[13px]"><span className="text-muted-foreground">{t.billing.usage}</span><span className="font-medium tabular-nums">{used} / {limit}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={used} aria-valuemax={limit} aria-label={t.billing.usage}>
            <div className={cn("h-full rounded-full", used >= limit ? "bg-amber-500" : "bg-brand")} style={{ width: `${Math.min(100, (used / Math.max(1, limit)) * 100)}%` }} />
          </div>
          {canManage && subscription?.stripe_customer_id && stripeOk && <div className="mt-3 flex justify-end"><ManageButton /></div>}
        </div>
      </Card>

      <h2 className="mb-3 font-semibold">{t.billing.choosePlan}</h2>
      <div className="grid gap-4 md:grid-cols-3">
        {PAID_PLANS.map((p) => {
          const current = plan === p;
          return (
            <Card key={p} className={cn("gap-4 p-5", p === "pro" && "border-brand ring-1 ring-brand/30")}>
              <div className="flex items-center justify-between">
                <span className="font-semibold">{t.plans[p].name}</span>
                {p === "pro" && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand">{t.plans.popular}</span>}
              </div>
              <p className="text-[13px] text-muted-foreground">{t.plans[p].desc}</p>
              <div className="flex items-baseline gap-1"><span className="text-3xl font-semibold tracking-tight">€{PLANS[p].price}</span><span className="text-sm text-muted-foreground">{t.common.perMonth}</span></div>
              <p className="text-[13.5px] font-medium">{fmt(t.plans.upTo, { count: PLANS[p].apartments })}</p>
              <ul className="grid gap-1.5 text-[13px] text-muted-foreground">
                {features.map((f) => <li key={f} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" /> {f}</li>)}
                {p === "business" && <li className="flex gap-2"><CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" /> {t.plans.features.support}</li>}
              </ul>
              <div className="mt-auto">
                <PlanButton plan={p} current={current} disabled={!stripeOk || !canManage} label={current ? t.billing.current : hasPaidSub ? t.billing.manage : t.billing.subscribe} />
              </div>
              {used > PLANS[p].apartments && !current && <p className="text-[12px] text-amber-700">{used} / {PLANS[p].apartments}</p>}
            </Card>
          );
        })}
      </div>
      {!canManage && <p className="mt-3 text-[13px] text-muted-foreground">{t.settings.adminOnly}</p>}
    </>
  );
}

function Banner({ tone, icon: Icon, children }: { tone: "success" | "info" | "warning"; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  const cls = { success: "border-emerald-200 bg-emerald-50 text-emerald-900", info: "border-blue-200 bg-blue-50 text-blue-900", warning: "border-amber-200 bg-amber-50 text-amber-900" }[tone];
  return <div className={cn("mb-4 flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-[13.5px]", cls)} role="status"><Icon className="mt-0.5 size-4 shrink-0" /> <span>{children}</span></div>;
}
