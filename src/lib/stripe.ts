import "server-only";
import Stripe from "stripe";
import { integrations } from "./env";

export class StripeNotConfiguredError extends Error {
  constructor() {
    super("Stripe is not configured");
  }
}

let stripe: Stripe | null = null;
export function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new StripeNotConfiguredError();
  stripe ??= new Stripe(process.env.STRIPE_SECRET_KEY, { appInfo: { name: "HausPilot AI" } });
  return stripe;
}

export function stripeReady() {
  return integrations.stripe();
}
