import "server-only";

/** Server-side feature flags. Never import this file from client components. */
export const integrations = {
  anthropic: () => Boolean(process.env.ANTHROPIC_API_KEY),
  stripe: () =>
    Boolean(
      process.env.STRIPE_SECRET_KEY &&
        process.env.STRIPE_PRICE_STARTER &&
        process.env.STRIPE_PRICE_PRO &&
        process.env.STRIPE_PRICE_BUSINESS,
    ),
  stripeWebhook: () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET),
  resend: () => Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL),
};

export function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export const AI_MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";
