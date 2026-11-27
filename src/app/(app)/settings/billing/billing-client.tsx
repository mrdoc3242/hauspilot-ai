"use client";
import { useTransition } from "react";
import { toast } from "sonner";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { createCheckoutSession, createPortalSession } from "@/server/billing";
import type { PAID_PLANS } from "@/lib/plans";

export function PlanButton({ plan, current, disabled, label }: { plan: (typeof PAID_PLANS)[number]; current: boolean; disabled: boolean; label: string }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  return (
    <Button
      className="w-full"
      variant={current ? "outline" : plan === "pro" ? "brand" : "default"}
      disabled={disabled || current}
      loading={pending}
      onClick={() => start(async () => {
        const r = await createCheckoutSession({ plan });
        if (r.ok && r.data) window.location.assign(r.data.url);
        else if (!r.ok) toast.error(r.error === "STRIPE_NOT_CONFIGURED" ? t.billing.stripeNotConfigured : r.error);
      })}
    >
      {label}
    </Button>
  );
}

export function ManageButton() {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  return (
    <Button variant="outline" size="sm" loading={pending} onClick={() => start(async () => {
      const r = await createPortalSession({});
      if (r.ok && r.data) window.location.assign(r.data.url);
      else if (!r.ok) toast.error(r.error === "STRIPE_NOT_CONFIGURED" ? t.billing.stripeNotConfigured : r.error);
    })}>
      {!pending && <ExternalLink />} {t.billing.manage}
    </Button>
  );
}
