const { chromium } = require("playwright");
const { BASE, mkStep, register, createPropertyWithApartment, createTenantWithLease, collectErrors } = require("./lib.cjs");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = collectErrors(page);
  const step = mkStep(page);
  await step("setup", async () => {
    await register(page, `doc${Date.now()}@test.local`);
    await createPropertyWithApartment(page);
    await createTenantWithLease(page);
  });
  await step("documents empty state", async () => {
    await page.goto(BASE + "/documents");
    await page.getByText("Noch keine Dokumente").waitFor();
  });
  await step("upload pdf", async () => {
    await page.getByRole("button", { name: "Dokument hochladen" }).first().click();
    const d = page.getByRole("dialog");
    await d.locator("input[type=file]").setInputFiles("e2e/fixtures-invoice.pdf");
    await d.locator("input[name=name]").fill("Rechnung Berger 2026-117");
    await d.locator("select[name=category]").selectOption("invoice");
    await d.locator("select[name=property_id]").selectOption({ index: 1 });
    await d.getByRole("button", { name: "Hochladen" }).click();
    await page.getByRole("cell", { name: /Rechnung Berger 2026-117/ }).waitFor({ timeout: 20000 });
  });
  await step("preview sheet with pdf iframe", async () => {
    await page.getByRole("cell", { name: /Rechnung Berger/ }).click();
    const frame = page.locator("iframe[title='Rechnung Berger 2026-117']");
    await frame.waitFor({ timeout: 15000 });
    const src = await frame.getAttribute("src");
    const res = await page.request.get(src);
    if (res.status() !== 200) throw new Error("signed url status " + res.status());
    if (!(await res.body()).subarray(0, 5).toString().startsWith("%PDF")) throw new Error("not a pdf");
    await page.screenshot({ path: "e2e/documents.png" });
  });
  await step("edit category + tenant link", async () => {
    const sheet = page.getByRole("dialog");
    await sheet.locator("select").nth(0).selectOption("maintenance");
    await sheet.locator("select").nth(2).selectOption({ index: 1 });
    await sheet.getByRole("button", { name: "Speichern" }).click();
    await page.getByText("Gespeichert").first().waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("row", { name: /Rechnung Berger/ }).locator("[data-slot=badge]", { hasText: "Wartung & Reparatur" }).waitFor();
    await page.getByRole("row", { name: /Rechnung Berger/ }).getByText(/Max Mustermann/).waitFor();
  });
  await step("filter by category", async () => {
    await page.goto(BASE + "/documents?category=invoice");
    await page.getByText("Keine Ergebnisse gefunden.").waitFor();
    await page.goto(BASE + "/documents?q=berger");
    await page.getByRole("cell", { name: /Rechnung Berger/ }).waitFor();
  });
  await step("anon cannot fetch storage object", async () => {
    // the bucket is private: public URL must not work
    const r = await page.request.get("http://127.0.0.1:54321/storage/v1/object/public/documents/x");
    if (r.status() === 200) throw new Error("public access");
  });
  await step("delete document", async () => {
    await page.getByRole("cell", { name: /Rechnung Berger/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Löschen" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Löschen" }).click();
    await page.getByText("Noch keine Dokumente").waitFor({ timeout: 15000 });
  });
  await step("create tasks", async () => {
    await page.goto(BASE + "/tasks");
    await page.getByText("Keine Aufgaben").waitFor();
    for (const [title, due] of [["Rauchmelder prüfen", "2026-11-01"], ["Heizkostenabrechnung erstellen", "2027-01-15"], ["Hausordnung aktualisieren", ""]]) {
      await page.getByRole("button", { name: "Neue Aufgabe" }).first().click();
      const d = page.getByRole("dialog");
      await d.locator("input[name=title]").fill(title);
      if (due) await d.locator("input[name=due_date]").fill(due);
      await d.getByRole("button", { name: "Speichern" }).click();
      await page.getByText(title).waitFor({ timeout: 15000 });
    }
    await page.getByRole("region", { name: "Überfällig" }).getByText("Rauchmelder prüfen").waitFor();
    await page.getByRole("region", { name: "Anstehend" }).getByText("Heizkostenabrechnung").waitFor();
    await page.getByRole("region", { name: "Ohne Datum" }).getByText("Hausordnung").waitFor();
  });
  await step("validation error on empty title", async () => {
    await page.getByRole("button", { name: "Neue Aufgabe" }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Speichern" }).click();
    await page.getByRole("dialog").getByText(/Pflichtfeld|Too small|mindestens/i).first().waitFor();
    await page.keyboard.press("Escape");
  });
  await step("complete task", async () => {
    await page.getByRole("region", { name: "Überfällig" }).getByRole("button", { name: "Erledigt" }).click();
    await page.getByRole("region", { name: "Erledigt" }).getByText("Rauchmelder prüfen").waitFor({ timeout: 15000 });
    await page.screenshot({ path: "e2e/tasks.png", fullPage: true });
  });
  await step("edit + delete task", async () => {
    const item = page.getByTestId("task-item").filter({ hasText: "Hausordnung" });
    await item.getByRole("button", { name: "Aktionen" }).click();
    await page.getByRole("menuitem", { name: "Bearbeiten" }).click();
    await page.getByRole("dialog").locator("input[name=title]").fill("Hausordnung 2027 aktualisieren");
    await page.getByRole("dialog").getByRole("button", { name: "Speichern" }).click();
    await page.getByText("Hausordnung 2027 aktualisieren").waitFor();
    await page.getByTestId("task-item").filter({ hasText: "Hausordnung 2027" }).getByRole("button", { name: "Aktionen" }).click();
    await page.getByRole("menuitem", { name: "Löschen" }).click();
    await page.getByText("Hausordnung 2027 aktualisieren").waitFor({ state: "detached", timeout: 15000 });
  });
  console.log("errors:", errors.filter((e) => !/style=\{\{\}\}/.test(e)).slice(0, 10));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
