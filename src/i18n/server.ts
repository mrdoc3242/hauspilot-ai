import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { DEFAULT_LOCALE, LOCALE_COOKIE, getDictionaryFor, isSupportedLocale } from ".";
import type { Locale } from "@/lib/utils";

export const getLocale = cache(async (): Promise<Locale> => {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isSupportedLocale(c)) return c;
  const accept = (await headers()).get("accept-language") ?? "";
  if (/^en\b/i.test(accept)) return "en";
  return DEFAULT_LOCALE;
});

export async function getI18n() {
  const locale = await getLocale();
  return { locale, t: getDictionaryFor(locale) };
}
