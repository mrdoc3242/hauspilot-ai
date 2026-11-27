// Password reset through the real Supabase auth flow; the e-mail is read from local Mailpit.
const { chromium } = require("playwright");
const { BASE, mkStep, register, collectErrors } = require("./lib.cjs");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = collectErrors(page);
  const step = mkStep(page);
  const email = `reset${Date.now()}@test.local`;
  await step("register + logout", async () => { await register(page, email); await page.context().clearCookies(); });
  await step("request reset (no account enumeration message)", async () => {
    await page.goto(BASE + "/forgot-password");
    await page.fill("#email", email);
    await page.click("button[type=submit]");
    await page.getByText(/Falls ein Konto existiert/).waitFor();
  });
  let link;
  await step("reset e-mail delivered", async () => {
    for (let i = 0; i < 20 && !link; i++) {
      const list = await (await fetch(`http://127.0.0.1:54324/api/v1/search?query=to:${encodeURIComponent(email)}`)).json();
      if (list.messages?.length) {
        const msg = await (await fetch(`http://127.0.0.1:54324/api/v1/message/${list.messages[0].ID}`)).json();
        link = (msg.Text.match(/https?:\/\/\S+/) || [])[0];
      } else await new Promise((r) => setTimeout(r, 500));
    }
    if (!link) throw new Error("no reset link");
  });
  await step("set new password via link", async () => {
    await page.goto(link.replace(/&amp;/g, "&"));
    await page.waitForURL(/\/reset-password/, { timeout: 20000 });
    await page.fill("input[type=password]", "NeuesPasswort456!");
    await page.click("button[type=submit]");
    await page.getByText(/Passwort wurde aktualisiert/).waitFor();
  });
  await step("login with new password", async () => {
    await page.context().clearCookies();
    await page.goto(BASE + "/login"); await page.fill("#email", email); await page.fill("#password", "NeuesPasswort456!");
    await page.click("button[type=submit]"); await page.waitForURL("**/dashboard");
  });
  console.log("errors:", errors.filter((e) => !/style=\{\{\}\}/.test(e)).slice(0, 10));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
