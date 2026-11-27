const { chromium } = require("playwright");
(async () => {
  const [path, out, w = "1440", h = "900", full = "1"] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h } });
  await p.goto("http://localhost:3000" + path); await p.waitForTimeout(1500);
  await p.screenshot({ path: out, fullPage: full === "1" }); await b.close();
})();
