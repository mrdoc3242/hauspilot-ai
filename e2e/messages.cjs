// Requires the dev server with RESEND_BASE_URL/ANTHROPIC_API_BASE_URL pointing to e2e/mock-anthropic.cjs.
const { chromium } = require("playwright");
const { BASE, mkStep, register, createPropertyWithApartment, createTenantWithLease, collectErrors } = require("./lib.cjs");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = collectErrors(page);
  const step = mkStep(page);
  await step("setup", async () => {
    await register(page, `msg${Date.now()}@test.local`);
    await createPropertyWithApartment(page);
    await createTenantWithLease(page, { email: "max.tenant@example.com" });
  });
  await step("new conversation creates draft", async () => {
    await page.goto(BASE + "/messages");
    await page.getByText("Noch keine Unterhaltungen").waitFor();
    await page.getByRole("button", { name: "Neue Unterhaltung" }).first().click();
    const d = page.getByRole("dialog");
    await d.locator("select[name=tenant_id]").selectOption({ index: 1 });
    await d.locator("select[name=category]").selectOption("maintenance");
    await d.locator("input[name=subject]").fill("Termin Heizungswartung");
    await d.locator("textarea[name=body]").fill("Sehr geehrter Herr Mustermann,\n\nam 3. Dezember kommt der Techniker.\n\nMit freundlichen Grüßen");
    await d.getByRole("button", { name: "Als Entwurf speichern" }).click();
    await page.waitForURL(/\/messages\?c=/);
    await page.getByTestId("message-draft").waitFor();
  });
  await step("edit draft", async () => {
    await page.getByTestId("message-draft").getByRole("button", { name: "Bearbeiten" }).click();
    await page.getByTestId("message-draft").getByRole("textbox", { name: "Nachricht" }).fill("Sehr geehrter Herr Mustermann,\n\nam 4. Dezember kommt der Techniker.");
    await page.getByTestId("message-draft").getByRole("button", { name: "Speichern" }).click();
    await page.getByText("am 4. Dezember kommt").waitFor();
  });
  await step("send requires confirmation, then sends via provider", async () => {
    await page.getByTestId("message-draft").getByRole("button", { name: "Per E-Mail senden" }).click();
    await page.getByRole("alertdialog").getByText("max.tenant@example.com").waitFor();
    await page.getByRole("alertdialog").getByRole("button", { name: "Senden" }).click();
    await page.getByTestId("message-sent").waitFor({ timeout: 15000 });
    const emails = await (await fetch("http://127.0.0.1:4010/_emails")).json();
    const e = emails[emails.length - 1];
    if (JSON.stringify(e.to) !== JSON.stringify(["max.tenant@example.com"])) throw new Error("wrong recipient " + JSON.stringify(e.to));
    if (!e.from.includes("Huber Immobilien")) throw new Error("from " + e.from);
  });
  await step("log inbound + internal note", async () => {
    await page.getByRole("tab", { name: "Eingehende Nachricht erfassen" }).click();
    await page.getByRole("textbox", { name: "Nachricht" }).last().fill("Danke, der 4. passt mir gut.");
    await page.getByRole("button", { name: "Speichern" }).last().click();
    await page.getByText("Danke, der 4. passt mir gut.").waitFor();
    await page.getByRole("tab", { name: "Interne Notiz" }).click();
    await page.getByRole("textbox", { name: "Nachricht" }).last().fill("Techniker: Firma Berger, 08:00");
    await page.getByRole("button", { name: "Speichern" }).last().click();
    await page.getByText("Techniker: Firma Berger, 08:00").waitFor();
  });
  await step("auto-categorize + category filter", async () => {
    await page.getByRole("button", { name: "Automatisch kategorisieren" }).click();
    await page.waitForTimeout(800);
    await page.goto(BASE + "/messages?category=payment");
    await page.getByText("Keine Ergebnisse gefunden.").waitFor();
    await page.goto(BASE + "/messages?category=maintenance");
    await page.getByText("Termin Heizungswartung").waitFor();
    await page.screenshot({ path: "e2e/messages.png" });
  });
  await step("payment reminder from payments page", async () => {
    await page.goto(BASE + "/payments");
    await page.getByRole("button", { name: /Soll-Stellungen erzeugen/ }).click();
    await page.getByRole("dialog").locator("input[type=month]").fill("2026-10");
    await page.getByRole("dialog").getByRole("button", { name: "Erstellen" }).click();
    await page.getByText(/Soll-Stellungen erzeugt/).waitFor();
    await page.reload();
    await page.getByRole("button", { name: /Erinnerung/ }).first().click();
    await page.waitForURL(/\/messages\?c=/);
    await page.getByText(/Zahlungserinnerung Miete (Oktober|November) 2026/).first().waitFor();
    await page.getByText(/1\.030,00/).first().waitFor();
  });
  await step("mobile layout", async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await page.getByRole("link", { name: "Zurück" }).waitFor();
    await page.screenshot({ path: "e2e/messages-mobile.png" });
  });
  console.log("errors:", errors.filter((e) => !/style=\{\{\}\}/.test(e)).slice(0, 10));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
