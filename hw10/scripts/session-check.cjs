// Run with Playwright Core available and CHROME_PATH pointing at a Chromium binary.
const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");
const { resolve } = require("node:path");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
  });
  try {
    const url =
      process.env.LAB_URL ||
      pathToFileURL(resolve(__dirname, "../docs/index.html")).href;
    const context = await browser.newContext();
    const errors = [];
    context.on("page", (p) =>
      p.on("pageerror", (err) => errors.push(err.message)),
    );
    let page = await context.newPage();
    const click = (selector) =>
      page.locator(selector).first().click({ timeout: 3500 });
    const text = (selector) =>
      page.locator(selector).textContent({ timeout: 3000 });
    await page.goto(url);
    await click("[data-dialog=settings]");
    await page.fill("#stations", "12");
    await page.fill("#seed", "177");
    await click("#settings .close");
    await page.reload();
    await click("[data-dialog=settings]");
    assert.equal(await page.inputValue("#stations"), "12");
    assert.equal(await page.inputValue("#seed"), "177");
    await click("#config .primary");
    await page.reload();
    assert.equal(await text("#count"), "0 次事件");
    assert.match(await text("#summary"), /12 台裝置.*177/);
    await page.selectOption("#speed", "2");
    await click("[data-dialog=batch]");
    await page.fill("#events", "523");
    await click("#batchForm button");
    const rows = await text("#rows");
    const metrics = await text("#metrics");
    assert.equal(await text("#count"), "523 次事件");
    await click("[data-view=compare]");
    await page.fill("#samples", "500");
    await page.fill("#repeats", "2");
    await click("#sweepBtn");
    await page.locator("#results").waitFor({ timeout: 6000 });
    const sweep = await text("#sweepRows");
    await page.close();
    page = await context.newPage();
    await page.goto(url);
    assert.ok(await page.isVisible("#compare"));
    assert.equal(await text("#sweepRows"), sweep);
    await click("[data-view=lab]");
    assert.equal(await text("#rows"), rows);
    assert.equal(await text("#metrics"), metrics);
    assert.equal(await page.inputValue("#speed"), "2");
    assert.equal(await text("#count"), "523 次事件");
    assert.match(await text("#state"), /已暫停/);
    await click("#step");
    await page.reload();
    assert.equal(await text("#count"), "524 次事件");
    await click("[data-dialog=settings]");
    await page.fill("#stations", "55");
    await click("#discard");
    assert.equal(await page.inputValue("#stations"), "12");
    assert.deepEqual(errors, []);
    console.log(
      "PASS drafts, config, batch, tab close and reopen, comparison, metrics, station states, speed, next step",
    );
  } finally {
    await browser.close();
  }
})();
