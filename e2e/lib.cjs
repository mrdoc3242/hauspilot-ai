// Shared helpers for e2e scripts.
const BASE = process.env.BASE ?? "http://localhost:3000";
function mkStep(page, results) {
  return async (name, fn) => {
    try { await fn(); console.log("✓", name); results?.push({ name, ok: true }); }
    catch (e) { console.log("✗", name, e.message.split("\n")[0]); results?.push({ name, ok: false, error: e.message.split("\n")[0] }); await page.screenshot({ path: `e2e/fail-${name.replace(/\W+/g, "_")}.png` }).catch(() => {}); throw e; }
  };
}
async function register(page, email, name = "Anna Huber", company = "Huber Immobilien") {
  await page.goto(BASE + "/register");
  await page.fill("#full_name", name);
  await page.fill("#company_name", company);
  await page.fill("#email", email);
  await page.fill("#password", "Passwort123!");
  await page.click("button[type=submit]");
  await page.waitForURL("**/dashboard", { timeout: 30000 });
}
async function login(page, email, pw = "Passwort123!") {
  await page.goto(BASE + "/login"); await page.fill("#email", email); await page.fill("#password", pw);
  await page.click("button[type=submit]"); await page.waitForURL("**/dashboard", { timeout: 30000 });
}
async function createPropertyWithApartment(page, { name = "Wohnhaus Gumpendorfer Straße", unit = "Top 1", rent = "850", costs = "180" } = {}) {
  await page.goto(BASE + "/properties");
  await page.getByRole("button", { name: /Objekt anlegen|Neues Objekt|Add first property|New property/ }).first().click();
  const d = page.getByRole("dialog");
  await d.locator("input[name=name]").fill(name);
  await d.locator("input[name=address]").fill("Gumpendorfer Straße 42");
  await d.locator("input[name=postal_code]").fill("1060");
  await d.locator("input[name=city]").fill("Wien");
  await d.getByRole("button", { name: /Speichern|Save/ }).click();
  await page.waitForURL(/\/properties\/[0-9a-f-]{36}/, { timeout: 30000 });
  await page.getByRole("button", { name: /Wohnung hinzufügen|Add apartment/ }).first().click();
  const a = page.getByRole("dialog");
  await a.locator("input[name=unit_number]").fill(unit);
  await a.locator("input[name=monthly_rent]").fill(rent);
  await a.locator("input[name=operating_costs]").fill(costs);
  await a.getByRole("button", { name: /Speichern|Save/ }).click();
  await page.getByRole("cell", { name: unit }).waitFor({ timeout: 15000 });
  return page.url();
}
async function createTenantWithLease(page, { first = "Max", last = "Mustermann", email = "max@example.com", unit = "Top 1", start = "2026-09-01" } = {}) {
  await page.goto(BASE + "/tenants");
  await page.getByRole("button", { name: /Neuer Mieter|New tenant|Ersten Mieter/ }).first().click();
  const d = page.getByRole("dialog");
  await d.locator("input[name=first_name]").fill(first);
  await d.locator("input[name=last_name]").fill(last);
  await d.locator("input[name=email]").fill(email);
  await d.locator("select[name=apartment_id]").selectOption({ label: unit });
  await d.locator("input[name=start_date]").fill(start);
  await d.getByRole("button", { name: /Speichern|Save/ }).click();
  await page.waitForURL(/\/tenants\/[0-9a-f-]{36}/, { timeout: 30000 });
  return page.url();
}
function collectErrors(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/caret-color|Download the React DevTools/.test(m.text())) errors.push("console: " + m.text()); });
  return errors;
}
module.exports = { BASE, mkStep, register, login, createPropertyWithApartment, createTenantWithLease, collectErrors };
