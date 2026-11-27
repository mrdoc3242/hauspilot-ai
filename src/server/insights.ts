"use server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { getI18n } from "@/i18n/server";
import { getDashboardData } from "@/lib/dashboard";
import { aiErrorMessage, structuredCall } from "@/lib/ai/client";

const insightSchema = z.object({
  insights: z.array(
    z.object({
      tone: z.enum(["positive", "neutral", "warning"]),
      title: z.string(),
      detail: z.string(),
    }),
  ),
});
export type Insight = z.infer<typeof insightSchema>["insights"][number];

/** Generates insights from aggregated figures only (no personal data leaves the server). */
export async function generateInsights(): Promise<{ ok: true; insights: Insight[] } | { ok: false; error: string }> {
  const [session, { locale }] = await Promise.all([getSession(), getI18n()]);
  if (!session) return { ok: false, error: "Not signed in" };
  const data = await getDashboardData(session.supabase);
  const facts = {
    stats: data.stats,
    last12Months: data.series,
    leasesExpiringNext90Days: data.expiring.length,
    overduePaymentsListed: data.overdue.length,
    openMaintenanceByPriority: data.latestMaintenance.reduce<Record<string, number>>((a, m) => ((a[m.priority] = (a[m.priority] ?? 0) + 1), a), {}),
  };
  try {
    const out = await structuredCall({
      system:
        `You are an analyst for a property management SaaS used by landlords in Austria and Germany. ` +
        `Write 3 to 4 short, concrete insights in ${locale === "de" ? "German (Sie-Form)" : "English"} based ONLY on the JSON facts provided. ` +
        `Never invent numbers; every figure you mention must appear in or be directly computable from the facts. ` +
        `If data is sparse, say what is missing. No legal advice. Amounts are EUR.`,
      content: JSON.stringify(facts),
      schema: insightSchema,
      effort: "low",
      maxTokens: 4000,
    });
    return { ok: true, insights: out.insights.slice(0, 4) };
  } catch (e) {
    console.error("[insights]", e);
    return { ok: false, error: aiErrorMessage(e, locale) };
  }
}
