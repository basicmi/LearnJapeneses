const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"));
const server = http.createServer((req, res) => {
  if (req.url === "/LearnJapeneses/" || req.url === "/LearnJapeneses/index.html") {
    res.writeHead(200, {"Content-Type":"text/html; charset=utf-8"});
    res.end(html);
  } else { res.writeHead(404); res.end(); }
});
(async () => {
  let browser;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch({ headless: true });
    for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
      const context = await browser.newContext({viewport});
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", err => { errors.push(err.stack || err.message); console.error("Browser runtime error:", err.stack || err.message); });
      // The core flow must work without external stroke or audio services.
      await page.route(/^https?:\/\//, route => new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort());
      const response = await page.goto("http://127.0.0.1:"+server.address().port+"/LearnJapeneses/", {waitUntil:"domcontentloaded"});
      assert.equal(response.status(), 200);
      assert.deepEqual(errors, [], "Application startup must not throw");
      await page.locator("#dashboardMetrics .dashboard-metric").last().waitFor({state:"visible", timeout:5000});
      assert.equal(await page.locator("#dashboardMetrics .dashboard-metric").count(), 4);
      // First visit from the default home page, without clicking another mode.
      await page.locator('#nav details').first().locator("summary").click();
      await page.locator('#nav button[data-page="chart"]').click();
      await page.locator("#chartTable td.cell:not(.empty)").last().waitFor({state:"visible"});
      const kana = page.locator("#chartTable td.cell:not(.empty) .kana");
      assert.equal(await kana.count(), 46, "First visit must render all 46 basic kana");
      assert.equal(await kana.first().textContent(), "あ");
      assert.equal(await kana.last().textContent(), "ん");
      await kana.nth(1).click();
      assert.equal(await page.locator("#detailChar").textContent(), "い");
      await page.locator('#scriptToggle button[data-script="kata"]').click();
      assert.equal(await kana.count(), 46);
      assert.equal(await kana.first().textContent(), "ア");
      assert.equal(await kana.last().textContent(), "ン");
      await page.locator('#typeToggle button[data-type="voiced"]').click();
      assert.ok(await page.locator("#extraCards .mini").count() >= 20);
      await page.locator('#scriptToggle button[data-script="hira"]').click();
      assert.equal(await page.locator("#extraCards .kana").first().textContent(), "が");
      await page.locator('#typeToggle button[data-type="yoon"]').click();
      assert.ok(await page.locator("#extraCards .mini").count() >= 20);
      await page.locator('#typeToggle button[data-type="basic"]').click();
      assert.equal(await kana.count(), 46);
      await page.locator("#markMaster").click();
      await page.locator('#nav button[data-page="home"]').click();
      await page.locator("#dashboardResume").click();
      assert.equal(await kana.count(), 46, "Returning to the chart must retain the complete grid");
      await page.reload();
      await page.locator("#dashboardResume").click();
      assert.equal(await kana.count(), 46, "Resume after reload must render the complete grid");
      assert.deepEqual(errors, [], "No uncaught browser errors");
      console.log("Passed chart lifecycle and learning data save at "+viewport.width+"x"+viewport.height);
      await context.close();
    }
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(err => { console.error(err); process.exitCode=1; });
