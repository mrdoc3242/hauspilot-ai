import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAmount, parseBankCsv, parseDate } from "../src/lib/payments/csv";
import { findBestMatch, scoreMatch, type OpenPayment } from "../src/lib/payments/match";

test("parseAmount handles German and English formats", () => {
  assert.equal(parseAmount("1.234,56"), 1234.56);
  assert.equal(parseAmount("-850,00"), -850);
  assert.equal(parseAmount("850,00-"), -850);
  assert.equal(parseAmount("1,234.56"), 1234.56);
  assert.equal(parseAmount("€ 1.030,00"), 1030);
  assert.equal(parseAmount("abc"), null);
});

test("parseDate handles common bank formats", () => {
  assert.equal(parseDate("27.11.2026"), "2026-11-27");
  assert.equal(parseDate("3.1.26"), "2026-01-03");
  assert.equal(parseDate("2026-11-03"), "2026-11-03");
  assert.equal(parseDate("31.13.2026"), null);
});

test("parseBankCsv detects columns, skips outgoing", () => {
  const csv = `Buchungsdatum;Valuta;Auftraggeber/Empfänger;IBAN;Verwendungszweck;Betrag\n03.11.2026;03.11.2026;Max Mustermann;AT61 1904 3002 3457 3201;Miete November Top 1;1.030,00\n04.11.2026;04.11.2026;Wiener Netze;AT00;Strom;-120,50\nbad;;;;;x`;
  const r = parseBankCsv(csv);
  assert.equal(r.transactions.length, 1);
  assert.equal(r.skippedOutgoing, 1);
  assert.equal(r.invalidRows, 1);
  assert.deepEqual(r.transactions[0], { booking_date: "2026-11-03", amount: 1030, counterparty: "Max Mustermann", reference: "Miete November Top 1", iban: "AT611904300234573201" });
});

test("parseBankCsv throws if required columns are missing", () => {
  assert.throws(() => parseBankCsv("foo,bar\n1,2"), /CSV_COLUMNS_MISSING/);
});

const open: OpenPayment[] = [
  { id: "p1", period_month: "2026-11-01", due_date: "2026-11-03", amount_due: 1030, amount_paid: 0, tenant_first_name: "Max", tenant_last_name: "Mustermann", unit_number: "Top 1" },
  { id: "p2", period_month: "2026-11-01", due_date: "2026-11-03", amount_due: 1030, amount_paid: 0, tenant_first_name: "Eva", tenant_last_name: "Gruber", unit_number: "Top 2" },
  { id: "p3", period_month: "2026-11-01", due_date: "2026-11-05", amount_due: 845, amount_paid: 400, tenant_first_name: "Lukas", tenant_last_name: "Bauer", unit_number: "Whg. 3" },
];

test("matches by amount + name, not just amount", () => {
  const m = findBestMatch({ booking_date: "2026-11-02", amount: 1030, counterparty: "GRUBER EVA", reference: "Miete Nov" }, open);
  assert.equal(m?.payment_id, "p2");
  assert.ok(m!.score >= 80);
});

test("partial remainder matches outstanding amount", () => {
  const m = findBestMatch({ booking_date: "2026-11-06", amount: 445, counterparty: "Lukas Bauer", reference: "Rest Miete" }, open);
  assert.equal(m?.payment_id, "p3");
});

test("amount alone without name is not enough to auto-suggest ambiguous rows", () => {
  const { score } = scoreMatch({ booking_date: "2026-11-03", amount: 1030, counterparty: "Unbekannt", reference: "" }, open[0]!);
  assert.ok(score < 60);
});

test("claimed payments are not suggested twice", () => {
  const m = findBestMatch({ booking_date: "2026-11-02", amount: 1030, counterparty: "Max Mustermann", reference: "" }, open, new Set(["p1"]));
  assert.equal(m, null);
});
