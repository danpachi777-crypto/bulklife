const { chromium } = require("playwright"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 960, height: 720 },
      reducedMotion: "reduce",
      serviceWorkers: "block",
    });
    page.setDefaultTimeout(90000);
    const dir = "docs/qa/integrated";
    fs.mkdirSync(dir, { recursive: true });
    const pass = process.argv[2] || "final",
      base = process.env.BULK_PREVIEW || "http://127.0.0.1:5178/";
    await page.addInitScript(() => {
      const prior = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = (a) =>
        a instanceof Uint32Array && a.length === 1
          ? ((a[0] = 231), a)
          : prior(a);
    });
    const start = Date.now(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base);
    const btn = (name) => page.getByRole("button", { name });
    await page.locator(".club-player img").waitFor();
    const homeMs = Date.now() - start;
    await page.screenshot({
      path: dir + "/home-" + pass + ".jpg",
      type: "jpeg",
      quality: 82,
    });
    await btn(/新しく始める/).click();
    await btn(/日本挑戦 · 20回/).click();
    await btn("この選手と挑戦を始める").click();
    await page.locator(".choice-card").nth(1).click();
    await page.locator(".plan-forecast dd").first().waitFor();
    await page.locator(".play-avatar").waitFor();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: dir + "/play-" + pass + ".jpg",
      type: "jpeg",
      quality: 86,
    });
    if (pass !== "final") return;
    const forecast = await page.locator(".plan-forecast").innerText();
    await page.locator(".rival-link").click();
    const rival = await page.locator(".rival-scores").innerText();
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: dir + "/mobile.jpg",
      type: "jpeg",
      fullPage: true,
      quality: 80,
    });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      390,
    );
    await page.locator(".advance-bar button").click();
    await page.locator(".last-decision").waitFor();
    const reply = await page.locator(".last-decision").innerText();
    await page.reload();
    await btn(/つづきから/).click();
    await page.locator(".last-decision").waitFor();
    assert.equal(await page.locator(".last-decision").innerText(), reply);
    assert.deepEqual(errors, []);
    fs.writeFileSync(
      dir + "/screen.json",
      JSON.stringify({ homeMs, forecast, rival, reply, errors }, null, 2),
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
