import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type Locale = "de" | "en" | "ru";

const intlLocale: Record<Locale, string> = { de: "de-AT", en: "en-GB", ru: "ru-RU" };

export function formatCurrency(value: number | string | null | undefined, locale: Locale = "de", opts?: { compact?: boolean }) {
  const n = typeof value === "string" ? Number(value) : value ?? 0;
  return new Intl.NumberFormat(intlLocale[locale], {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: opts?.compact ? 0 : 2,
    minimumFractionDigits: opts?.compact ? 0 : 2,
  }).format(Number.isFinite(n) ? n : 0);
}

export function formatNumber(value: number | string | null | undefined, locale: Locale = "de", digits = 0) {
  const n = typeof value === "string" ? Number(value) : value ?? 0;
  return new Intl.NumberFormat(intlLocale[locale], { maximumFractionDigits: digits }).format(n);
}

export function formatDate(value: string | Date | null | undefined, locale: Locale = "de", opts?: Intl.DateTimeFormatOptions) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value.length === 10 ? value + "T00:00:00" : value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(intlLocale[locale], opts ?? { day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}

export function formatMonth(value: string | Date, locale: Locale = "de", style: "short" | "long" = "short") {
  const d = typeof value === "string" ? new Date(value.length === 10 ? value + "T00:00:00" : value) : value;
  return new Intl.DateTimeFormat(intlLocale[locale], { month: style, year: style === "long" ? "numeric" : "2-digit" }).format(d);
}

export function relativeTime(value: string | Date, locale: Locale = "de") {
  const d = typeof value === "string" ? new Date(value) : value;
  const diff = (d.getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(intlLocale[locale], { numeric: "auto" });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(Math.round(diff), "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  return formatDate(d, locale);
}

/** ISO date (YYYY-MM-DD) in local time. */
export function isoDate(d: Date = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function monthStart(d: Date = new Date()) {
  return isoDate(new Date(d.getFullYear(), d.getMonth(), 1));
}

export function addDays(d: Date, days: number) {
  const n = new Date(d);
  n.setDate(n.getDate() + days);
  return n;
}

export function initials(name: string | null | undefined) {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function toNumber(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}
