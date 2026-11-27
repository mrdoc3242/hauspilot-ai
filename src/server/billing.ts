"use server";
import { z } from "zod";
import { action } from "@/lib/actions";
import { getStripe, StripeNotConfiguredError } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { PAID_PLANS, priceIdFor } from "@/lib/plans";
import { appUrl, integrations } from "@/lib/env";

/** Returns the org's Stripe customer id, creating the customer on first use. */
async function ensureCustomer(orgId: string, orgName: string, email: string, existing: string | null | undefined) {
  if (existing) return existing;
  const stripe = getStripe();
  const customer = await stripe.customers.create({ name: orgName, email, metadata: { organization_id: orgId } });
  // subscriptions are not writable by users (RLS); the service role stores the customer id.
  const admin = createAdminClient();
  await admin.from("subscriptions").update({ stripe_customer_id: customer.id }).eq("organization_id", orgId);
  return customer.id;
}

/**
 * Starts a Stripe Checkout session. The plan is NOT changed here: it is only
 * activated by the verified webhook (`/api/stripe/webhook`) once Stripe confirms payment.
 */
export const createCheckoutSession = action(z.object({ plan: z.enum(PAID_PLANS) }), async ({ plan }, { orgId, organization, user, role, subscription }) => {
  if (role === "member") return { ok: false, error: "Nur Inhaber/Admins können das Abonnement ändern. / Only owners or admins can change billing." };
  if (!integrations.stripe()) return { ok: false, error: "STRIPE_NOT_CONFIGURED" };
  const price = priceIdFor(plan)!;
  try {
    const stripe = getStripe();
    const customer = await ensureCustomer(orgId, organization.name, user.email ?? "", subscription?.stripe_customer_id);
    // Existing paid subscription → plan changes, payment method and cancellation go through the customer portal.
    if (subscription?.stripe_subscription_id && ["active", "trialing", "past_due"].includes(subscription.status)) {
      const portal = await stripe.billingPortal.sessions.create({ customer, return_url: `${appUrl()}/settings/billing` });
      return { ok: true, data: { url: portal.url } };
    }
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer,
      line_items: [{ price, quantity: 1 }],
      client_reference_id: orgId,
      metadata: { organization_id: orgId, plan },
      subscription_data: { metadata: { organization_id: orgId } },
      allow_promotion_codes: true,
      billing_address_collection: "required",
      tax_id_collection: { enabled: true },
      customer_update: { address: "auto", name: "auto" },
      success_url: `${appUrl()}/settings/billing?checkout=success`,
      cancel_url: `${appUrl()}/settings/billing?checkout=canceled`,
    });
    return { ok: true, data: { url: session.url! } };
  } catch (e) {
    if (e instanceof StripeNotConfiguredError) return { ok: false, error: "STRIPE_NOT_CONFIGURED" };
    console.error("[checkout]", e);
    return { ok: false, error: "Stripe-Fehler / Stripe error" };
  }
});

export const createPortalSession = action(z.object({}), async (_i, { role, subscription }) => {
  if (role === "member") return { ok: false, error: "Nur Inhaber/Admins. / Owners or admins only." };
  if (!subscription?.stripe_customer_id) return { ok: false, error: "Kein Stripe-Kunde vorhanden. / No Stripe customer yet." };
  try {
    const portal = await getStripe().billingPortal.sessions.create({ customer: subscription.stripe_customer_id, return_url: `${appUrl()}/settings/billing` });
    return { ok: true, data: { url: portal.url } };
  } catch (e) {
    console.error("[portal]", e);
    return { ok: false, error: e instanceof StripeNotConfiguredError ? "STRIPE_NOT_CONFIGURED" : "Stripe-Fehler / Stripe error" };
  }
});
