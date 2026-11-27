import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { AI_MODEL, integrations } from "@/lib/env";

export class AiNotConfiguredError extends Error {
  constructor() {
    super("ANTHROPIC_API_KEY is not configured");
  }
}

let client: Anthropic | null = null;
export function getAnthropic() {
  if (!integrations.anthropic()) throw new AiNotConfiguredError();
  client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, baseURL: process.env.ANTHROPIC_API_BASE_URL || undefined });
  return client;
}

/** Server-side refusal fallback (routes declined requests to a fallback model). */
export const FALLBACK_BETA = "server-side-fallback-2026-07-01";

const ALLOWED_KEYS = new Set(["type", "properties", "required", "items", "enum", "description", "additionalProperties", "anyOf"]);

/** Convert a Zod schema into the JSON Schema subset accepted by structured outputs. */
export function toOutputSchema(schema: z.ZodType): Record<string, unknown> {
  const raw = z.toJSONSchema(schema, { target: "draft-7", io: "output" }) as Record<string, unknown>;
  const clean = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(clean);
    if (!node || typeof node !== "object") return node;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (!ALLOWED_KEYS.has(k)) continue;
      if (k === "properties") {
        out[k] = Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([pk, pv]) => [pk, clean(pv)]));
      } else out[k] = clean(v);
    }
    if (out.type === "object") {
      out.additionalProperties = false;
      out.required = Object.keys((out.properties as Record<string, unknown>) ?? {});
    }
    return out;
  };
  return clean(raw) as Record<string, unknown>;
}

type ContentBlocks = Anthropic.Beta.BetaContentBlockParam[];

/**
 * One structured-output call. The response is validated against the Zod schema
 * before being returned — never trust model output blindly.
 */
export async function structuredCall<S extends z.ZodType>(opts: {
  system: string;
  content: string | ContentBlocks;
  schema: S;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
}): Promise<z.infer<S>> {
  const anthropic = getAnthropic();
  const res = await anthropic.beta.messages.create({
    model: AI_MODEL,
    max_tokens: opts.maxTokens ?? 8000,
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    system: opts.system,
    output_config: { effort: opts.effort ?? "medium", format: { type: "json_schema", schema: toOutputSchema(opts.schema) } },
    messages: [{ role: "user", content: opts.content }],
  });
  if (res.stop_reason === "refusal") throw new Error("AI_REFUSED");
  if (res.stop_reason === "max_tokens") throw new Error("AI_TRUNCATED");
  const text = res.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("");
  return opts.schema.parse(JSON.parse(text));
}

export function aiErrorMessage(e: unknown, locale: "de" | "en" | "ru" = "de") {
  if (e instanceof AiNotConfiguredError) return locale === "de" ? "KI ist nicht konfiguriert (ANTHROPIC_API_KEY fehlt)." : "AI is not configured (ANTHROPIC_API_KEY missing).";
  if (e instanceof Anthropic.RateLimitError) return locale === "de" ? "KI ist gerade ausgelastet. Bitte später erneut versuchen." : "AI is rate limited. Please retry later.";
  if (e instanceof Anthropic.AuthenticationError) return locale === "de" ? "Ungültiger Anthropic-API-Schlüssel." : "Invalid Anthropic API key.";
  if (e instanceof Error && e.message === "AI_REFUSED") return locale === "de" ? "Die KI hat diese Anfrage abgelehnt." : "The AI declined this request.";
  return locale === "de" ? "Die KI-Anfrage ist fehlgeschlagen." : "The AI request failed.";
}
