// Verifies webhook signature checks, idempotency, ordering and plan activation.
// Requires dev server with STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET=whsec_test_secret, STRIPE_PRICE_PRO=price_pro.
const Stripe = require("stripe");
const { execSync } = require("child_process");
const { chromium } = require("playwright");
const { BASE, mkStep, register, collectErrors } = require("./lib.cjs");
const sql = (q) => execSync(`docker exec -i supabase_db_hauspilot psql -U postgres -d postgres -tA`, { input: q }).toString().trim();
const stripe = new Stripe("sk_test_mock");
const SECRET = "whsec_test_secret";
const RUN = Date.now().toString(36);
async function send(event, { badSig = false } = {}) {
  const payload = JSON.stringify(event);
  const header = badSig ? "t=1,v1=deadbeef" : stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET });
  const r = await fetch(BASE + "/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": header, "content-type": "application/json" } });
  return { status: r.status, body: await r.json() };
}
const subEvent = (id, type, org, { status = "active", price = "price_pro", created = Math.floor(Date.now() / 1000), cancel = false } = {}) => ({
  id, object: "event", type, created, api_version: "2026-11-18.endive",
  data: { object: { id: "sub_test_" + RUN, object: "subscription", customer: "cus_test_" + RUN, status, cancel_at_period_end: cancel, metadata: { organization_id: org },
    items: { object: "list", data: [{ id: "si_1", price: { id: price }, current_period_end: created + 30 * 86400 }] } } },
});
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = collectErrors(page);
  const step = mkStep(page);
  const email = `stripe${Date.now()}@test.local`;
  let org;
  await step("setup", async () => {
    await register(page, email);
    org = sql(`select m.organization_id from organization_members m join auth.users u on u.id=m.user_id where u.email='${email}'`);
    if (sql(`select plan||'/'||status||'/'||public.org_apartment_limit('${org}') from subscriptions where organization_id='${org}'`) !== "free/free/2") throw new Error("initial state");
  });
  await step("billing page shows free plan, no paid claim", async () => {
    await page.goto(BASE + "/settings/billing?checkout=success");
    await page.getByText(/wird aktiviert, sobald Stripe die Zahlung bestätigt/).waitFor();
    await page.getByText("0 / 2").waitFor();
  });
  await step("missing / invalid signature rejected", async () => {
    const r1 = await fetch(BASE + "/api/stripe/webhook", { method: "POST", body: "{}" });
    if (r1.status !== 400) throw new Error("no sig " + r1.status);
    const r2 = await send(subEvent("evt_bad", "customer.subscription.created", org), { badSig: true });
    if (r2.status !== 400) throw new Error("bad sig " + r2.status);
    if (sql(`select plan from subscriptions where organization_id='${org}'`) !== "free") throw new Error("changed by unsigned event");
  });
  await step("incomplete subscription does not unlock plan", async () => {
    const r = await send(subEvent("evt_" + Date.now() + "a", "customer.subscription.created", org, { status: "incomplete" }));
    if (r.status !== 200) throw new Error("status " + r.status);
    if (sql(`select public.org_apartment_limit('${org}')`) !== "2") throw new Error("limit unlocked while incomplete");
  });
  const now = Math.floor(Date.now() / 1000) + 5;
  const activeId = "evt_" + Date.now() + "b";
  await step("verified active subscription activates Pro", async () => {
    const r = await send(subEvent(activeId, "customer.subscription.updated", org, { created: now }));
    if (r.status !== 200) throw new Error("status " + r.status + JSON.stringify(r.body));
    const s = sql(`select plan||'/'||status||'/'||stripe_customer_id||'/'||public.org_apartment_limit('${org}') from subscriptions where organization_id='${org}'`);
    if (s !== `pro/active/cus_test_${RUN}/15`) throw new Error(s);
  });
  await step("duplicate event ignored", async () => {
    const r = await send(subEvent(activeId, "customer.subscription.updated", org, { created: now }));
    if (!r.body.duplicate) throw new Error(JSON.stringify(r.body));
  });
  await step("stale (older) event does not overwrite", async () => {
    await send(subEvent("evt_" + Date.now() + "c", "customer.subscription.updated", org, { status: "past_due", created: now - 100 }));
    if (sql(`select status from subscriptions where organization_id='${org}'`) !== "active") throw new Error("stale overwrite");
  });
  await step("billing page shows Pro + renewal date", async () => {
    await page.goto(BASE + "/settings/billing");
    await page.getByText(/Verlängert sich am/).waitFor();
    await page.getByText("0 / 15").waitFor();
    await page.screenshot({ path: "e2e/billing.png", fullPage: true });
  });
  await step("deleted subscription falls back to free", async () => {
    await send(subEvent("evt_" + Date.now() + "d", "customer.subscription.deleted", org, { status: "canceled", created: now + 10 }));
    const s = sql(`select plan||'/'||status||'/'||public.org_apartment_limit('${org}') from subscriptions where organization_id='${org}'`);
    if (s !== "free/canceled/2") throw new Error(s);
  });
  await step("users cannot write their own subscription", async () => {
    const r = await page.evaluate(async () => {
      const m = document.cookie; return m.length; // session cookie is httpOnly-free in supabase ssr; use REST via anon key below
    });
    const anonKey = execSync("grep NEXT_PUBLIC_SUPABASE_ANON_KEY .env.local | cut -d= -f2").toString().trim();
    const login = await fetch("http://127.0.0.1:54321/auth/v1/token?grant_type=password", { method: "POST", headers: { apikey: anonKey, "content-type": "application/json" }, body: JSON.stringify({ email, password: "Passwort123!" }) }).then((x) => x.json());
    const upd = await fetch(`http://127.0.0.1:54321/rest/v1/subscriptions?organization_id=eq.${org}`, { method: "PATCH", headers: { apikey: anonKey, Authorization: `Bearer ${login.access_token}`, "content-type": "application/json", Prefer: "return=representation" }, body: JSON.stringify({ plan: "business", status: "active" }) });
    const body = await upd.json();
    if (Array.isArray(body) && body.length) throw new Error("user could update subscription!");
    if (sql(`select plan from subscriptions where organization_id='${org}'`) !== "free") throw new Error("plan changed");
    void r;
  });
  await step("checkout without Stripe network shows error (no fake success)", async () => {
    await page.goto(BASE + "/settings/billing");
    await page.getByRole("button", { name: "Auswählen" }).first().click();
    await page.getByText(/Stripe-Fehler/).waitFor({ timeout: 30000 });
    if (sql(`select plan from subscriptions where organization_id='${org}'`) !== "free") throw new Error("plan changed");
  });
  console.log("errors:", errors.filter((e) => !/style=\{\{\}\}|Failed to load resource/.test(e)).slice(0, 10));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
