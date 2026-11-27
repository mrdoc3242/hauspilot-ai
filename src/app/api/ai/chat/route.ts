import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { getI18n } from "@/i18n/server";
import { AI_MODEL } from "@/lib/env";
import { AiNotConfiguredError, FALLBACK_BETA, aiErrorMessage, getAnthropic } from "@/lib/ai/client";
import { assistantSystemPrompt, buildAssistantTools, type Proposal } from "@/lib/ai/assistant-tools";

export const runtime = "nodejs";
export const maxDuration = 120;

const bodySchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(8000) }))
    .min(1)
    .max(40)
    .refine((m) => m[m.length - 1].role === "user", "Last message must be from the user"),
});

// Very small per-instance rate limit (per user): 20 requests / 5 minutes.
const hits = new Map<string, number[]>();
function rateLimited(userId: string) {
  const now = Date.now();
  const arr = (hits.get(userId) ?? []).filter((t) => now - t < 5 * 60_000);
  arr.push(now);
  hits.set(userId, arr);
  return arr.length > 20;
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { locale, t } = await getI18n();
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  if (rateLimited(session.user.id)) return NextResponse.json({ error: locale === "de" ? "Zu viele Anfragen. Bitte kurz warten." : "Too many requests. Please wait a moment." }, { status: 429 });

  // Merge consecutive same-role turns so the conversation strictly alternates.
  const messages: { role: "user" | "assistant"; content: string }[] = [];
  for (const m of parsed.data.messages) {
    const last = messages[messages.length - 1];
    if (last && last.role === m.role) last.content += "\n\n" + m.content;
    else messages.push({ ...m });
  }
  if (messages[0].role !== "user") messages.shift();

  const proposals: Proposal[] = [];
  const toolLog: string[] = [];
  try {
    const anthropic = getAnthropic();
    const runner = anthropic.beta.messages.toolRunner({
      model: AI_MODEL,
      max_tokens: 8000,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      thinking: { type: "adaptive" },
      output_config: { effort: "medium" },
      system: assistantSystemPrompt(session, locale),
      tools: buildAssistantTools(session, proposals, toolLog),
      messages,
      max_iterations: 8,
      thread: false,
    });
    const final = await runner.runUntilDone();
    if (final.stop_reason === "refusal") return NextResponse.json({ error: aiErrorMessage(new Error("AI_REFUSED"), locale) }, { status: 422 });
    let text = final.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("\n").trim();
    if (final.stop_reason === "max_tokens") text += locale === "de" ? "\n\n_(Antwort gekürzt)_" : "\n\n_(response truncated)_";
    if (final.stop_reason === "tool_use") text ||= locale === "de" ? "Die Anfrage war zu umfangreich. Bitte stellen Sie eine konkretere Frage." : "The request needed too many steps. Please ask a more specific question.";
    return NextResponse.json({ text, proposals, tools: [...new Set(toolLog)] });
  } catch (e) {
    console.error("[ai/chat]", e);
    const status = e instanceof AiNotConfiguredError ? 503 : 502;
    return NextResponse.json({ error: e instanceof AiNotConfiguredError ? t.ai.notConfigured : aiErrorMessage(e, locale) }, { status });
  }
}
