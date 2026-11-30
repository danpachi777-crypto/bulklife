const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const ctx = await b.newContext({
        viewport: { width: 390, height: 844 },
        reducedMotion: "reduce",
      }),
      p = await ctx.newPage();
    p.setDefaultTimeout(120000);
    await p.goto(process.env.BULK_PREVIEW || "http://127.0.0.1:4191/");
    await p.locator(".club-player img").waitFor();
    assert.equal(
      await p.evaluate(
        async () => !!(await navigator.serviceWorker.getRegistration()),
      ),
      false,
    );
    await p.getByRole("button", { name: /オプション/ }).click();
    await p
      .getByRole("button", { name: "オフライン用データを保存する" })
      .click();
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, {
      timeout: 120000,
    });
    await p.keyboard.press("Escape");
    await ctx.setOffline(true);
    await p.reload();
    await p.locator(".club-player img").waitFor();
    await p.getByRole("button", { name: /新しく始める/ }).click();
    await p.getByRole("button", { name: /世界挑戦 · 40回/ }).click();
    await p.getByRole("button", { name: "この選手と挑戦を始める" }).click();
    await p.locator(".choice-card").first().click();
    await p.locator(".plan-forecast dd").first().waitFor();
    fs.writeFileSync(
      "docs/qa/integrated/offline.json",
      JSON.stringify(
        {
          initialRegistration: false,
          offline: true,
          worldMode: true,
          forecast: await p.locator(".plan-forecast").innerText(),
        },
        null,
        2,
      ),
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
