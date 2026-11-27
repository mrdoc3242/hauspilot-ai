import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { planForPriceId } from "@/lib/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUSES = new Set(["trialing", "active", "past_due", "canceled", "incomplete", "incomplete_expired", "unpaid", "paused"]);

/**
 * Stripe webhook. The signature is verified with STRIPE_WEBHOOK_SECRET before anything is read,
 * every event id is processed at most once (stripe_events), and older events never overwrite newer state.
 * This is the ONLY place where a subscription's plan/status changes.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  const payload = await req.text();
  let event: Stripe.Event;
  try {
    event = await getStripe().webhooks.constructEventAsync(payload, signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error: dupError } = await admin.from("stripe_events").insert({ id: event.id, type: event.type });
  if (dupError) {
    if (dupError.code === "23505") return NextResponse.json({ received: true, duplicate: true });
    console.error("[stripe] event log", dupError);
    return NextResponse.json({ error: "DB error" }, { status: 500 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object as Stripe.Checkout.Session;
        const orgId = s.metadata?.organization_id ?? s.client_reference_id;
        const customer = typeof s.customer === "string" ? s.customer : s.customer?.id;
        if (orgId && customer) {
          // Link the customer only. Plan/status come from customer.subscription.* events.
          await admin.from("subscriptions").update({ stripe_customer_id: customer }).eq("organization_id", orgId).is("stripe_customer_id", null);
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed": {
        await syncSubscription(admin, event.data.object as Stripe.Subscription, event.created, event.type === "customer.subscription.deleted");
        break;
      }
      default:
        break;
    }
  } catch (e) {
    console.error("[stripe] handler", event.type, e);
    // Allow Stripe to retry this event.
    await admin.from("stripe_events").delete().eq("id", event.id);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}

async function syncSubscription(admin: ReturnType<typeof createAdminClient>, sub: Stripe.Subscription, eventCreated: number, deleted: boolean) {
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  let orgId: string | null = sub.metadata?.organization_id ?? null;
  if (!orgId) {
    const { data } = await admin.from("subscriptions").select("organization_id").eq("stripe_customer_id", customer).maybeSingle();
    orgId = data?.organization_id ?? null;
  }
  if (!orgId) throw new Error(`No organization for customer ${customer}`);

  const { data: current } = await admin.from("subscriptions").select("last_event_at, stripe_subscription_id").eq("organization_id", orgId).single();
  const eventAt = new Date(eventCreated * 1000).toISOString();
  if (current?.last_event_at && current.last_event_at > eventAt) return; // stale event
  // Ignore events about an older, replaced subscription.
  if (current?.stripe_subscription_id && current.stripe_subscription_id !== sub.id && !["active", "trialing"].includes(sub.status)) return;

  const item = sub.items.data[0];
  const priceId = item?.price.id ?? null;
  const plan = planForPriceId(priceId);
  const status = deleted ? "canceled" : STATUSES.has(sub.status) ? sub.status : "incomplete";
  const { error } = await admin
    .from("subscriptions")
    .update({
      plan: deleted || !plan ? "free" : plan,
      status: deleted ? "canceled" : status,
      stripe_customer_id: customer,
      stripe_subscription_id: sub.id,
      stripe_price_id: priceId,
      current_period_end: item?.current_period_end ? new Date(item.current_period_end * 1000).toISOString() : null,
      cancel_at_period_end: sub.cancel_at_period_end,
      last_event_at: eventAt,
    })
    .eq("organization_id", orgId);
  if (error) throw error;
}
