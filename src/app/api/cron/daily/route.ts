import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Daily scheduled job (Vercel Cron sends `Authorization: Bearer $CRON_SECRET`).
 * Updates lease/apartment/payment statuses, creates the current month's rent schedule
 * and generates deduplicated in-app notifications. All logic lives in public.run_daily_jobs().
 */
export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("run_daily_jobs");
  if (error) {
    console.error("[cron/daily]", error);
    return NextResponse.json({ error: "Job failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, result: data });
}
