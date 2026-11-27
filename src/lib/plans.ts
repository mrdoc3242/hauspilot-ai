export type PlanId = "free" | "starter" | "pro" | "business";

export const PLANS: Record<PlanId, { price: number; apartments: number; paid: boolean }> = {
  free: { price: 0, apartments: 2, paid: false },
  starter: { price: 19, apartments: 3, paid: true },
  pro: { price: 49, apartments: 15, paid: true },
  business: { price: 99, apartments: 50, paid: true },
};

export const PAID_PLANS = ["starter", "pro", "business"] as const;

/** Same rule as public.org_apartment_limit() in the database. */
export function effectivePlan(sub: { plan: string; status: string } | null | undefined): PlanId {
  if (!sub) return "free";
  if ((sub.status === "active" || sub.status === "trialing") && sub.plan in PLANS) return sub.plan as PlanId;
  return "free";
}

export function priceIdFor(plan: (typeof PAID_PLANS)[number]) {
  const map = {
    starter: process.env.STRIPE_PRICE_STARTER,
    pro: process.env.STRIPE_PRICE_PRO,
    business: process.env.STRIPE_PRICE_BUSINESS,
  };
  return map[plan];
}

export function planForPriceId(priceId: string | null | undefined): PlanId | null {
  if (!priceId) return null;
  if (priceId === process.env.STRIPE_PRICE_STARTER) return "starter";
  if (priceId === process.env.STRIPE_PRICE_PRO) return "pro";
  if (priceId === process.env.STRIPE_PRICE_BUSINESS) return "business";
  return null;
}
