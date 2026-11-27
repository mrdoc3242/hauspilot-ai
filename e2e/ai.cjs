// Requires: dev server started with ANTHROPIC_API_KEY=sk-ant-mock ANTHROPIC_API_BASE_URL=http://127.0.0.1:4010 and e2e/mock-anthropic.cjs running.
const { chromium } = require("playwright");
const { BASE, mkStep, register, createPropertyWithApartment, createTenantWithLease, collectErrors } = require("./lib.cjs");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = collectErrors(page);
  const step = mkStep(page);
  const ask = async (q) => {
    await page.getByRole("textbox", { name: /Fragen Sie/ }).fill(q);
    await page.keyboard.press("Enter");
    await page.getByText("Denkt nach…").waitFor({ state: "detached", timeout: 30000 });
  };
  await step("unauthenticated API is rejected", async () => {
    const r = await page.request.post(BASE + "/api/ai/chat", { data: { messages: [{ role: "user", content: "hi" }] } });
    if (r.status() !== 401) throw new Error("status " + r.status());
  });
  await step("setup data", async () => {
    await register(page, `ai${Date.now()}@test.local`);
    await createPropertyWithApartment(page);
    await createTenantWithLease(page, { start: "2026-10-01" });
  });
  await step("ask unpaid -> tool call on real data", async () => {
    await page.goto(BASE + "/ai-assistant");
    await ask("Welche Wohnungen haben diesen Monat noch nicht bezahlt?");
    await page.getByText(/Daten abgefragt: list_payments/).waitFor();
    await page.getByRole("cell", { name: "Max Mustermann" }).first().waitFor();
    await page.screenshot({ path: "e2e/ai.png" });
  });
  await step("task proposal requires confirmation", async () => {
    await ask("Erstelle eine Aufgabe zum Zählerstand ablesen");
    const card = page.getByTestId("proposal-task").last();
    await card.getByText("Zählerstand ablesen").waitFor();
    const before = await page.request.get(BASE + "/tasks").then((r) => r.text());
    if (before.includes("Zählerstand ablesen")) throw new Error("task created before confirmation");
    await card.getByRole("button", { name: "Aufgabe anlegen" }).click();
    await card.getByText("Aufgabe angelegt").waitFor();
    await page.goto(BASE + "/tasks");
    await page.getByText("Zählerstand ablesen").waitFor();
    await page.getByText("KI", { exact: true }).first().waitFor();
  });
  await step("message draft saved only after click", async () => {
    await page.goto(BASE + "/ai-assistant");
    await ask("Schreibe eine Nachricht an Herrn Mustermann wegen offener Miete");
    const card = page.getByTestId("proposal-message").last();
    await card.getByRole("textbox").first().waitFor();
    await card.getByRole("button", { name: "Als Entwurf speichern" }).click();
    await card.getByText("Entwurf in der Kommunikation gespeichert").waitFor();
  });
  await step("second user sees none of first user's data", async () => {
    const ctx2 = await browser.newContext();
    const p2 = await ctx2.newPage();
    await register(p2, `ai2${Date.now()}@test.local`, "Bea Berger", "Berger GmbH");
    const r = await p2.request.post(BASE + "/api/ai/chat", { data: { messages: [{ role: "user", content: "Zeige Mieter der anderen" }] } });
    const j = await r.json();
    if (!j.text.startsWith("TENANTS:")) throw new Error("unexpected " + JSON.stringify(j));
    if (j.text.includes("Mustermann")) throw new Error("LEAK: " + j.text);
    await ctx2.close();
  });
  console.log("errors:", errors.filter((e) => !/style=\{\{\}\}/.test(e)).slice(0, 10));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
