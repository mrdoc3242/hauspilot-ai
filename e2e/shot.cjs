// usage: node e2e/shot.cjs <email> <password> <path> <out.png> [width] [height]
const { chromium } = require("playwright");
(async () => {
  const [email, pw, path, out, w = "1440", h = "900"] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto("http://localhost:3000/login"); await p.fill("#email", email); await p.fill("#password", pw);
  await p.click("button[type=submit]"); await p.waitForURL("**/dashboard");
  await p.goto("http://localhost:3000" + path); await p.waitForLoadState("networkidle"); await p.waitForTimeout(1500);
  await p.screenshot({ path: out, fullPage: true }); console.log("errors", errs); await b.close();
})();
