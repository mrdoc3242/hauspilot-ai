import "server-only";
import { z } from "zod";
import { getSession, type Session } from "./session";
import { getI18n } from "@/i18n/server";
import type { Dictionary } from "@/i18n";

export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

type Ctx = Session & { t: Dictionary };

/**
 * Wraps a server action: requires an authenticated session, validates input with
 * Zod on the server (never trusting the client), and normalizes errors.
 */
export function action<S extends z.ZodType, T = undefined>(
  schema: S,
  handler: (input: z.infer<S>, ctx: Ctx) => Promise<ActionResult<T>>,
) {
  return async (raw: z.input<S>): Promise<ActionResult<T>> => {
    const [session, { t }] = await Promise.all([getSession(), getI18n()]);
    if (!session) return { ok: false, error: "Nicht angemeldet / Not signed in" };
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return { ok: false, error: Object.values(fieldErrors)[0] ?? t.common.error, fieldErrors };
    }
    try {
      return await handler(parsed.data, { ...session, t });
    } catch (e) {
      console.error("[action]", e);
      return { ok: false, error: mapDbError(e, t) };
    }
  };
}

export function mapDbError(e: unknown, t: Dictionary): string {
  const msg = typeof e === "object" && e && "message" in e ? String((e as { message: string }).message) : String(e);
  if (msg.includes("PLAN_LIMIT_REACHED")) {
    const m = msg.match(/of (\d+) apartments/);
    return t.apartments.planLimit.replace("{limit}", m?.[1] ?? "?");
  }
  if (msg.includes("leases_no_overlap")) return t.tenants.overlap;
  if (msg.includes("duplicate key") && msg.includes("unit_number")) return "Wohnungsnummer existiert bereits / Unit number already exists";
  return t.common.error;
}

/** Throw on Supabase error so `action` maps it. */
export function must<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw res.error;
  if (res.data === null || res.data === undefined) throw new Error("Not found");
  return res.data as NonNullable<T>;
}
