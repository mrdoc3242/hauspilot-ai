import de, { type Dictionary } from "./de";
import en from "./en";
import type { Locale } from "@/lib/utils";

/**
 * To add Russian: create ru.ts typed as Dictionary, register it here and add
 * "ru" to SUPPORTED_LOCALES. The database already accepts 'ru' as profile locale.
 */
export const SUPPORTED_LOCALES = ["de", "en"] as const satisfies readonly Locale[];
export const DEFAULT_LOCALE: Locale = "de";
export const LOCALE_COOKIE = "hp_locale";

const dictionaries: Partial<Record<Locale, Dictionary>> = { de, en };

export function getDictionaryFor(locale: Locale): Dictionary {
  return dictionaries[locale] ?? de;
}

export function isSupportedLocale(v: string | undefined | null): v is Locale {
  return !!v && (SUPPORTED_LOCALES as readonly string[]).includes(v);
}

/** Replace {placeholders} in a translated string. */
export function fmt(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, k) => (k in values ? String(values[k]) : `{${k}}`));
}

export type { Dictionary };
