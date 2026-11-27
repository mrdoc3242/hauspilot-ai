"use client";
import { useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, Info, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { generateInsights, type Insight } from "@/server/insights";
import { cn } from "@/lib/utils";

export function InsightsCard({ aiEnabled, ruleInsights }: { aiEnabled: boolean; ruleInsights: Insight[] }) {
  const { t, locale } = useI18n();
  const [insights, setInsights] = useState<Insight[] | null>(null);
  const [pending, start] = useTransition();
  const list = insights ?? ruleInsights;
  const icon = { positive: CheckCircle2, warning: AlertTriangle, neutral: Info };
  const tone = { positive: "text-emerald-600 bg-emerald-50", warning: "text-amber-600 bg-amber-50", neutral: "text-blue-600 bg-blue-50" };
  return (
    <Card className="relative overflow-hidden">
      <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-brand/10 blur-3xl" />
      <CardHeader>
        <div>
          <CardTitle className="flex items-center gap-1.5"><Sparkles className="size-4 text-brand" /> {t.dashboard.aiInsights}</CardTitle>
          <CardDescription>
            {insights ? t.dashboard.aiInsightsDesc : locale === "de" ? "Regelbasierte Hinweise aus Ihren Daten" : "Rule-based hints from your data"}
          </CardDescription>
        </div>
        {aiEnabled && (
          <Button size="sm" variant="outline" loading={pending} onClick={() => start(async () => {
            const res = await generateInsights();
            if (res.ok) setInsights(res.insights); else toast.error(res.error);
          })}>
            <Sparkles className="text-brand" /> {t.dashboard.generateInsights}
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-2.5">
        {list.map((i, idx) => {
          const Icon = icon[i.tone];
          return (
            <div key={idx} className="flex gap-3 rounded-lg border bg-card/80 p-3">
              <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg", tone[i.tone])}><Icon className="size-3.5" /></span>
              <div className="min-w-0">
                <div className="text-[13px] font-medium">{i.title}</div>
                <div className="mt-0.5 text-[12.5px] leading-relaxed text-muted-foreground">{i.detail}</div>
              </div>
            </div>
          );
        })}
        {!aiEnabled && <p className="pt-1 text-[11.5px] text-muted-foreground">{t.ai.notConfigured}</p>}
      </CardContent>
    </Card>
  );
}
