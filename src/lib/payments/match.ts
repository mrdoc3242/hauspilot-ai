export type OpenPayment = {
  id: string;
  period_month: string;
  due_date: string;
  amount_due: number;
  amount_paid: number;
  tenant_first_name: string;
  tenant_last_name: string;
  unit_number: string;
};

export type TxForMatch = { booking_date: string; amount: number; counterparty: string | null; reference: string | null };
export type MatchResult = { payment_id: string; score: number; reason: string } | null;

export const MATCH_THRESHOLD = 60;

const MONTHS_DE = ["jänner|januar|jan", "februar|feb", "märz|maerz|mar", "april|apr", "mai", "juni|jun", "juli|jul", "august|aug", "september|sep", "oktober|okt|oct", "november|nov", "dezember|dez|dec"];

export function normalize(s: string | null | undefined) {
  return (s ?? "")
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function daysBetween(a: string, b: string) {
  return Math.round((new Date(a + "T00:00:00Z").getTime() - new Date(b + "T00:00:00Z").getTime()) / 86400000);
}

export function scoreMatch(tx: TxForMatch, p: OpenPayment): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;
  const outstanding = Math.round((p.amount_due - p.amount_paid) * 100) / 100;
  const amt = Math.round(tx.amount * 100) / 100;

  if (amt === outstanding) { score += 50; reasons.push("Betrag = offener Betrag"); }
  else if (amt === p.amount_due) { score += 45; reasons.push("Betrag = Soll"); }
  else if (outstanding > 0 && Math.abs(amt - outstanding) / outstanding <= 0.01) { score += 25; reasons.push("Betrag ≈ offener Betrag"); }
  else if (amt < outstanding) { score += 10; reasons.push("Teilzahlung möglich"); }
  else return { score: 0, reasons: [] }; // pays more than owed for this month → not this payment

  const text = ` ${normalize(tx.counterparty)} ${normalize(tx.reference)} `;
  const last = normalize(p.tenant_last_name);
  const first = normalize(p.tenant_first_name);
  if (last.length >= 2 && text.includes(` ${last} `)) { score += 30; reasons.push("Nachname erkannt"); }
  else if (last.length >= 4 && text.includes(last)) { score += 20; reasons.push("Nachname teilweise erkannt"); }
  if (first.length >= 2 && text.includes(` ${first} `)) { score += 5; reasons.push("Vorname erkannt"); }

  const unit = normalize(p.unit_number);
  const unitDigits = unit.match(/\d+/)?.[0];
  if (unit && text.includes(` ${unit} `)) { score += 10; reasons.push("Wohnungsnummer erkannt"); }
  else if (unitDigits && new RegExp(`(top|whg|wohnung|tuer|apt)\\s*${unitDigits}\\b`).test(text)) { score += 10; reasons.push("Wohnungsnummer erkannt"); }

  const monthIdx = Number(p.period_month.slice(5, 7)) - 1;
  const monthRe = new RegExp(`\\b(${MONTHS_DE[monthIdx]})\\b|\\b0?${monthIdx + 1}[ /.-](20)?${p.period_month.slice(2, 4)}\\b`);
  if (monthRe.test(text)) { score += 5; reasons.push("Monat im Verwendungszweck"); }

  const delta = daysBetween(tx.booking_date, p.due_date);
  if (delta >= -10 && delta <= 25) { score += 5; reasons.push("Buchungsdatum passt"); }
  else if (Math.abs(delta) > 75) score -= 20;

  return { score, reasons };
}

/** Best candidate for one transaction (or null below threshold). Payments already claimed in this run are skipped. */
export function findBestMatch(tx: TxForMatch, open: OpenPayment[], claimed: Set<string> = new Set()): MatchResult {
  let best: MatchResult = null;
  for (const p of open) {
    if (claimed.has(p.id)) continue;
    const { score, reasons } = scoreMatch(tx, p);
    if (score >= MATCH_THRESHOLD && (!best || score > best.score)) best = { payment_id: p.id, score: Math.min(score, 100), reason: reasons.join(" · ") };
  }
  return best;
}
