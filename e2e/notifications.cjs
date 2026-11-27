const { chromium } = require("playwright");
const { execSync } = require("child_process");
const { BASE, mkStep, register, createPropertyWithApartment, createTenantWithLease, collectErrors } = require("./lib.cjs");
const sql = (q) => execSync(`docker exec -i supabase_db_hauspilot psql -U postgres -d postgres -tA`, { input: q }).toString().trim();
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = collectErrors(page);
  const step = mkStep(page);
  const email = `notif${Date.now()}@test.local`;
  await step("setup", async () => {
    await register(page, email);
    await createPropertyWithApartment(page);
    await createTenantWithLease(page, { start: "2026-09-01" });
  });
  await step("prepare data (lease ending, ticket, task)", async () => {
    const org = sql(`select m.organization_id from organization_members m join auth.users u on u.id=m.user_id where u.email='${email}'`);
    sql(`update leases set end_date = current_date + 30 where organization_id='${org}'`);
    sql(`insert into maintenance_requests (organization_id, property_id, title, category, priority, status, reported_at) select '${org}', id, 'Heizung ausgefallen', 'heating', 'high', 'new', now() - interval '3 days' from properties where organization_id='${org}' limit 1`);
    sql(`insert into tasks (organization_id, title, due_date, priority, status) values ('${org}', 'Versicherung kündigen', current_date, 'high', 'open')`);
  });
  await step("trigger notifies on new ticket", async () => {
    const n = sql(`select count(*) from notifications n join auth.users u on u.id=n.user_id where u.email='${email}' and type='maintenance_new'`);
    if (n !== "1") throw new Error("maintenance_new count " + n);
  });
  await step("cron creates notifications, idempotent", async () => {
    const run = async () => (await page.request.get(BASE + "/api/cron/daily", { headers: { Authorization: "Bearer local-dev-cron-secret" } })).json();
    await run();
    const second = await run();
    const types = sql(`select string_agg(type, ',' order by type) from notifications n join auth.users u on u.id=n.user_id where u.email='${email}'`);
    for (const ty of ["lease_expiring", "maintenance_unassigned", "rent_overdue", "task_due"]) if (!types.includes(ty)) throw new Error("missing " + ty + " in " + types);
    const dup = sql(`select count(*) - count(distinct dedupe_key) from notifications n join auth.users u on u.id=n.user_id where u.email='${email}'`);
    if (dup !== "0") throw new Error("duplicates " + dup);
    if (!second.ok) throw new Error("second run failed");
  });
  await step("bell shows unread count + page lists them", async () => {
    await page.goto(BASE + "/dashboard");
    await page.getByRole("button", { name: "Benachrichtigungen" }).click();
    await page.getByText(/Mietvertrag endet am/).first().waitFor();
    await page.keyboard.press("Escape");
    await page.goto(BASE + "/notifications");
    await page.getByText("Miete überfällig: Max Mustermann").first().waitFor();
    await page.getByText("Aufgabe fällig: Versicherung kündigen").waitFor();
    await page.screenshot({ path: "e2e/notifications.png" });
  });
  await step("mark all read", async () => {
    await page.getByRole("button", { name: "Alle als gelesen markieren" }).click();
    await page.getByRole("button", { name: "Alle als gelesen markieren" }).waitFor({ state: "detached" });
    const unread = sql(`select count(*) from notifications n join auth.users u on u.id=n.user_id where u.email='${email}' and read_at is null`);
    if (unread !== "0") throw new Error("unread " + unread);
  });
  console.log("errors:", errors.filter((e) => !/style=\{\{\}\}/.test(e)).slice(0, 10));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
