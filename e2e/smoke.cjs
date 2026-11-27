const { chromium } = require("playwright");
(async () => {
const BASE = process.env.BASE ?? "http://localhost:3000";
const email = `smoke${Date.now()}@test.local`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => m.type() === "error" && errors.push("console: " + m.text()));
const step = async (name, fn) => { try { await fn(); console.log("✓", name); } catch (e) { console.log("✗", name, e.message.split("\n")[0]); await page.screenshot({ path: `e2e/fail-${name.replace(/\W+/g, "_")}.png` }); throw e; } };

await step("register", async () => {
  await page.goto(BASE + "/register");
  await page.fill("#full_name", "Anna Huber");
  await page.fill("#company_name", "Huber Immobilien");
  await page.fill("#email", email);
  await page.fill("#password", "Passwort123!");
  await page.click("button[type=submit]");
  await page.waitForURL("**/dashboard", { timeout: 30000 });
});
await step("create property", async () => {
  await page.getByRole("button", { name: /Erstes Objekt anlegen|Add first property/ }).click();
  const d = page.getByRole("dialog");
  await d.locator("input[name=name]").fill("Wohnhaus Gumpendorfer Straße");
  await d.locator("input[name=address]").fill("Gumpendorfer Straße 42");
  await d.locator("input[name=postal_code]").fill("1060");
  await d.locator("input[name=city]").fill("Wien");
  await d.locator("input[name=construction_year]").fill("1965");
  await d.getByRole("button", { name: /Speichern|Save/ }).click();
  await page.waitForURL(/\/properties\/[0-9a-f-]{36}/, { timeout: 30000 });
});
await step("add apartment", async () => {
  await page.getByRole("button", { name: /Wohnung hinzufügen|Add apartment/ }).click();
  const d = page.getByRole("dialog");
  await d.locator("input[name=unit_number]").fill("Top 1");
  await d.locator("input[name=area_sqm]").fill("62.5");
  await d.locator("input[name=rooms]").fill("2");
  await d.locator("input[name=monthly_rent]").fill("850");
  await d.locator("input[name=operating_costs]").fill("180");
  await d.getByRole("button", { name: /Speichern|Save/ }).click();
  await page.getByRole("cell", { name: "Top 1" }).waitFor({ timeout: 15000 });
});
await step("create tenant with lease", async () => {
  await page.goto(BASE + "/tenants");
  await page.getByRole("button", { name: /Neuer Mieter|New tenant/ }).first().click();
  const d = page.getByRole("dialog");
  await d.locator("input[name=first_name]").fill("Max");
  await d.locator("input[name=last_name]").fill("Mustermann");
  await d.locator("input[name=email]").fill("max@example.com");
  await d.locator("select[name=apartment_id]").selectOption({ label: "Top 1" });
  await d.locator("input[name=start_date]").fill("2026-01-01");
  await d.locator("input[name=deposit]").fill("2550");
  await d.getByRole("button", { name: /Speichern|Save/ }).click();
  await page.waitForURL(/\/tenants\/[0-9a-f-]{36}/, { timeout: 30000 });
  await page.getByText("Top 1 · Wohnhaus").first().waitFor();
});
await step("dashboard stats", async () => {
  await page.goto(BASE + "/dashboard");
  await page.getByText(/Vermietet|Occupied/).first().waitFor();
  await page.screenshot({ path: "e2e/dashboard.png", fullPage: true });
});
console.log("errors:", errors.slice(0, 10));
await browser.close();

})().catch((e) => { console.error(e.message); process.exit(1); });
