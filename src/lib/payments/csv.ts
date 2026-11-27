import Papa from "papaparse";

export type ParsedTransaction = {
  booking_date: string; // YYYY-MM-DD
  amount: number; // positive = incoming
  counterparty: string | null;
  reference: string | null;
  iban: string | null;
};

export type CsvParseResult = { transactions: ParsedTransaction[]; skippedOutgoing: number; invalidRows: number; columns: Record<string, string | null> };

const SYNONYMS = {
  date: ["buchungsdatum", "buchungstag", "datum", "booking date", "date", "valuta", "valutadatum", "wertstellung", "transaction date", "buchung"],
  amount: ["betrag", "betrag (eur)", "betrag eur", "amount", "amount (eur)", "umsatz", "betrag in eur", "soll/haben"],
  reference: ["verwendungszweck", "zahlungsreferenz", "buchungstext", "reference", "payment reference", "beschreibung", "text", "description", "zweck", "details"],
  counterparty: ["auftraggeber/empfänger", "auftraggeber / empfänger", "auftraggeber", "empfänger", "zahlungspflichtiger", "name", "partner", "partnername", "payee", "counterparty", "beguenstigter/zahlungspflichtiger", "begünstigter/zahlungspflichtiger", "name zahlungsbeteiligter"],
  iban: ["iban", "partner iban", "iban zahlungsbeteiligter", "kontonummer/iban", "kontonummer", "iban auftraggeber"],
} as const;

function norm(h: string) {
  return h.toLowerCase().replace(/^﻿/, "").replace(/["']/g, "").replace(/\s+/g, " ").trim();
}

function findColumn(headers: string[], key: keyof typeof SYNONYMS): string | null {
  const normalized = headers.map((h) => [h, norm(h)] as const);
  for (const syn of SYNONYMS[key]) {
    const exact = normalized.find(([, n]) => n === syn);
    if (exact) return exact[0];
  }
  for (const syn of SYNONYMS[key]) {
    const partial = normalized.find(([, n]) => n.includes(syn));
    if (partial) return partial[0];
  }
  return null;
}

/** Parses German ("1.234,56", "-850,00") and English ("1,234.56") amounts. */
export function parseAmount(raw: string | undefined | null): number | null {
  if (raw === undefined || raw === null) return null;
  let s = String(raw).replace(/[€\sEUR]/gi, "").replace(/ /g, "");
  if (!s) return null;
  let negative = false;
  if (s.endsWith("-")) { negative = true; s = s.slice(0, -1); }
  if (s.startsWith("(") && s.endsWith(")")) { negative = true; s = s.slice(1, -1); }
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return Math.round((negative ? -n : n) * 100) / 100;
}

/** Parses DD.MM.YYYY, DD.MM.YY, YYYY-MM-DD, DD/MM/YYYY. */
export function parseDate(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const s = String(raw).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{2,4})$/);
  if (m) {
    const y = m[3]!.length === 2 ? `20${m[3]}` : m[3]!;
    const d = m[1]!.padStart(2, "0");
    const mo = m[2]!.padStart(2, "0");
    if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) return null;
    return `${y}-${mo}-${d}`;
  }
  return null;
}

export function parseBankCsv(text: string): CsvParseResult {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    delimitersToGuess: [";", ",", "\t", "|"],
    transformHeader: (h) => h.trim(),
  });
  const headers = parsed.meta.fields ?? [];
  const columns = {
    date: findColumn(headers, "date"),
    amount: findColumn(headers, "amount"),
    reference: findColumn(headers, "reference"),
    counterparty: findColumn(headers, "counterparty"),
    iban: findColumn(headers, "iban"),
  };
  if (!columns.date || !columns.amount) {
    throw new Error(`CSV_COLUMNS_MISSING: found [${headers.join(", ")}]`);
  }
  const transactions: ParsedTransaction[] = [];
  let skippedOutgoing = 0;
  let invalidRows = 0;
  for (const row of parsed.data) {
    const booking_date = parseDate(row[columns.date]);
    const amount = parseAmount(row[columns.amount]);
    if (!booking_date || amount === null) { invalidRows++; continue; }
    if (amount <= 0) { skippedOutgoing++; continue; }
    const clean = (v: string | undefined) => (v ? v.trim().replace(/\s+/g, " ").slice(0, 500) || null : null);
    transactions.push({
      booking_date,
      amount,
      reference: columns.reference ? clean(row[columns.reference]) : null,
      counterparty: columns.counterparty ? clean(row[columns.counterparty]) : null,
      iban: columns.iban ? clean(row[columns.iban])?.replace(/\s/g, "") ?? null : null,
    });
  }
  return { transactions, skippedOutgoing, invalidRows, columns };
}
