const { chromium } = require("playwright");
const { BASE, mkStep, register, createPropertyWithApartment, createTenantWithLease, collectErrors } = require("./lib.cjs");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = collectErrors(page);
  const step = mkStep(page);
  let propUrl;
  await step("setup", async () => {
    await register(page, `core${Date.now()}@test.local`);
    propUrl = await createPropertyWithApartment(page);
    await createTenantWithLease(page, { start: "2026-06-01" });
  });
  await step("plan limit blocks 3rd apartment on free plan", async () => {
    await page.goto(propUrl);
    await page.getByRole("button", { name: /Wohnung hinzufügen/ }).first().click();
    let d = page.getByRole("dialog");
    await d.locator("input[name=unit_number]").fill("Top 2");
    await d.locator("input[name=monthly_rent]").fill("700");
    await d.locator("input[name=operating_costs]").fill("150");
    await d.getByRole("button", { name: "Speichern" }).click();
    await page.getByRole("cell", { name: "Top 2" }).waitFor();
    await page.getByRole("button", { name: /Wohnung hinzufügen/ }).first().click();
    d = page.getByRole("dialog");
    await d.locator("input[name=unit_number]").fill("Top 3");
    await d.locator("input[name=monthly_rent]").fill("700");
    await d.locator("input[name=operating_costs]").fill("150");
    await d.getByRole("button", { name: "Speichern" }).click();
    await page.getByText(/Tariflimit|Limit|2 Wohnungen/).first().waitFor({ timeout: 15000 });
    await page.keyboard.press("Escape");
  });
  await step("edit apartment via row menu (menu closes)", async () => {
    await page.getByRole("row", { name: /Top 2/ }).getByRole("button", { name: "Aktionen" }).click();
    await page.getByRole("menuitem", { name: "Bearbeiten" }).click();
    await page.getByRole("dialog").locator("input[name=monthly_rent]").fill("720");
    await page.getByRole("dialog").getByRole("button", { name: "Speichern" }).click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    if (await page.getByRole("menu").count()) throw new Error("menu still open");
    await page.getByRole("row", { name: /Top 2/ }).getByText(/720/).waitFor();
  });
  await step("contractor + maintenance ticket", async () => {
    await page.goto(BASE + "/maintenance");
    await page.waitForLoadState("networkidle");
    await page.getByRole("tab", { name: "Handwerker" }).click();
    await page.getByRole("button", { name: /Handwerker hinzufügen|Neuer Handwerker/ }).first().click();
    const c = page.getByRole("dialog");
    await c.locator("input[name=name]").fill("Martin Berger");
    await c.locator("input[name=company]").fill("Installateur Berger");
    await c.getByRole("button", { name: "Speichern" }).click();
    await page.getByRole("cell", { name: "Martin Berger" }).waitFor();
    await page.getByRole("button", { name: "Neue Anfrage" }).first().click();
    const d = page.getByRole("dialog");
    await d.locator("input[name=title]").fill("Wasserhahn tropft");
    await d.locator("select[name=property_id]").selectOption({ index: 0 });
    await d.locator("select[name=category]").selectOption("plumbing");
    await d.locator("select[name=priority]").selectOption("high");
    await d.getByRole("button", { name: "Speichern" }).click();
    await page.getByRole("tab", { name: "Kanban" }).click();
    await page.getByText("Wasserhahn tropft").first().waitFor();
  });
  await step("move ticket via menu + comment + history", async () => {
    await page.getByRole("button", { name: "Verschieben nach" }).first().click();
    await page.getByRole("menuitem", { name: "In Bearbeitung" }).click();
    await page.waitForTimeout(1200);
    await page.getByText("Wasserhahn tropft").first().click();
    const sheet = page.getByRole("dialog");
    await sheet.getByPlaceholder(/Interne Notiz/).fill("Techniker kommt Dienstag");
    await sheet.getByRole("button", { name: "Kommentar hinzufügen" }).click();
    await sheet.getByText("Techniker kommt Dienstag").waitFor();
    await sheet.getByText(/In Bearbeitung/).first().waitFor();
    await page.keyboard.press("Escape");
  });
  await step("table view lists ticket", async () => {
    await page.getByRole("tab", { name: "Tabelle" }).click();
    await page.getByRole("cell", { name: /Wasserhahn tropft/ }).waitFor();
  });
  await step("contracts list + terminate", async () => {
    await page.goto(BASE + "/contracts");
    await page.getByRole("cell", { name: /Max Mustermann/ }).first().waitFor();
    await page.getByRole("button", { name: "Aktionen" }).first().click();
    await page.getByRole("menuitem", { name: /Kündigen|Beenden/ }).click();
    await page.getByRole("dialog").locator("input[type=date]").fill("2027-03-31");
    await page.getByRole("dialog").getByRole("button", { name: "Bestätigen" }).click();
    await page.getByText(/31\.03\.2027/).first().waitFor({ timeout: 15000 });
  });
  await step("dashboard reflects records", async () => {
    await page.goto(BASE + "/dashboard");
    await page.getByText("Wasserhahn tropft").first().waitFor();
  });
  await step("switch to English and back", async () => {
    await page.getByRole("button", { name: /AH|Profil/ }).last().click();
    await page.getByRole("menuitem", { name: /English/ }).click();
    await page.getByText(/Properties/).first().waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: /AH|Profile/ }).last().click();
    await page.getByRole("menuitem", { name: /Deutsch/ }).click();
    await page.getByText(/Objekte/).first().waitFor({ timeout: 15000 });
  });
  await step("global search", async () => {
    await page.getByPlaceholder(/suchen/).first().click();
    await page.keyboard.type("Muster");
    await page.getByText("Max Mustermann").first().waitFor({ timeout: 15000 });
    await page.keyboard.press("Escape");
  });
  await step("logout protects routes", async () => {
    await page.context().clearCookies();
    await page.goto(BASE + "/payments");
    await page.waitForURL(/\/login/);
  });
  console.log("errors:", errors.filter((e) => !/style=\{\{\}\}/.test(e)).slice(0, 10));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
