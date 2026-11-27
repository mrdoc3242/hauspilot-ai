const { chromium } = require("playwright");
const fs = require("fs");
const { BASE, mkStep, register, createPropertyWithApartment, createTenantWithLease, collectErrors } = require("./lib.cjs");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = collectErrors(page);
  const step = mkStep(page);
  await step("setup", async () => {
    await register(page, `pay${Date.now()}@test.local`);
    await createPropertyWithApartment(page);
    await createTenantWithLease(page, { start: "2026-09-01" });
  });
  for (const m of ["2026-09", "2026-10"]) {
    await step("generate " + m, async () => {
      await page.goto(BASE + "/payments");
      await page.getByRole("button", { name: /Soll-Stellungen erzeugen/ }).click();
      const d = page.getByRole("dialog");
      await d.locator("input[type=month]").fill(m);
      await d.getByRole("button", { name: /Erstellen|Anlegen|Create/ }).click();
      await page.getByText(/Soll-Stellungen erzeugt/).waitFor({ timeout: 15000 });
    });
  }
  await step("three payments, overdue", async () => {
    await page.reload();
    await page.getByRole("row").nth(3).waitFor();
    const n = await page.getByRole("row").count();
    if (n !== 4) throw new Error("expected 3 payment rows, got " + (n - 1));
    const overdue = await page.getByRole("cell").getByText("Überfällig").count();
    if (overdue < 2) throw new Error("expected ≥2 overdue, got " + overdue);
  });
  await step("record partial payment", async () => {
    const row = page.getByRole("row", { name: /November 2026/ });
    await row.getByRole("button", { name: /Zahlung erfassen/ }).click();
    const d = page.getByRole("dialog");
    await d.locator("input[name=amount]").fill("500");
    await d.getByRole("button", { name: /Speichern|Erfassen|Save/ }).click();
    await page.getByRole("row", { name: /November 2026/ }).getByText("Teilweise bezahlt").waitFor({ timeout: 15000 });
  });
  await step("csv import + suggestion", async () => {
    const csv = "Buchungsdatum;Betrag;Verwendungszweck;Auftraggeber;IBAN\n05.10.2026;1.030,00;Miete Oktober Top 1;Max Mustermann;AT611904300234573201\n07.10.2026;-45,90;Strom;Wien Energie;\n12.10.2026;12,00;Unbekannt;Hans Dampf;\n";
    const f = "/tmp/claude-0/test-bank.csv"; fs.writeFileSync(f, csv);
    await page.getByRole("button", { name: /CSV-Import/ }).first().click();
    await page.getByRole("dialog").locator("input[type=file]").setInputFiles(f);
    await page.getByRole("dialog").getByRole("button", { name: /Datei importieren/ }).click();
    await page.getByText(/2 Buchungen importiert, 0 Duplikate übersprungen, 1 Zuordnungen/).waitFor({ timeout: 15000 });
  });
  await step("duplicate import skipped", async () => {
    await page.getByRole("button", { name: /CSV-Import/ }).first().click();
    await page.getByRole("dialog").locator("input[type=file]").setInputFiles("/tmp/claude-0/test-bank.csv");
    await page.getByRole("dialog").getByRole("button", { name: /Datei importieren/ }).click();
    await page.getByText(/0 Buchungen importiert, 2 Duplikate/).waitFor({ timeout: 15000 });
  });
  await step("confirm match", async () => {
    await page.goto(BASE + "/payments?tab=bank");
    const row = page.getByRole("row", { name: /Max Mustermann/ });
    await row.getByRole("button", { name: "Bestätigen" }).click();
    await row.getByText("Zugeordnet").waitFor({ timeout: 15000 });
    await page.goto(BASE + "/payments");
    await page.getByRole("row", { name: /Oktober 2026/ }).getByText("Bezahlt", { exact: true }).waitFor({ timeout: 15000 });
  });
  await step("receipts dialog", async () => {
    await page.getByRole("row", { name: /Oktober 2026/ }).getByRole("button", { name: /Zahlungseingänge/ }).click();
    await page.getByRole("dialog").getByText("1.030,00").first().waitFor();
    await page.keyboard.press("Escape");
  });
  await step("filter overdue", async () => {
    await page.goto(BASE + "/payments?status=overdue");
    const n = await page.getByRole("row").count();
    if (n !== 2) throw new Error("expected 1 overdue row, got " + (n - 1));
    await page.screenshot({ path: "e2e/payments.png", fullPage: true });
  });
  await step("reminder draft", async () => {
    await page.getByRole("button", { name: /Erinnerung/ }).first().click();
    await page.waitForURL(/\/messages\?c=/, { timeout: 15000 });
  });
  console.log("errors:", errors.slice(0, 10));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
