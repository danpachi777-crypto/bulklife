const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");

async function verify(browser, width, height, mode) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const button = name => page.getByRole("button", { name });
  await page.goto(process.env.BULK_PREVIEW || "http://127.0.0.1:5178");
  await button(/新しく始める/).click();
  await button(mode === "world" ? /世界制覇/ : /日本制覇/).click();
  await button(/選手作成へ/).click();
  const ready = page.locator(".registration-set[data-stage=ready]");
  await ready.waitFor();
  assert(await page.locator(".registration-header .club-wordmark").isVisible());
  const story = page.getByText("経歴と挑戦について");
  await story.click();
  assert(await page.locator(".origin-card").isVisible());
  await story.click();
  await button("もう一度抽選").click();
  await ready.waitFor();
  assert.match(await page.locator(".registration-route").innerText(), mode === "world" ? /40回/ : /20回/);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.mouse.move(0, 0);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `docs/qa/athlete-registration/${width}x${height}.jpg`, quality:92, fullPage:true });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const name = page.getByLabel("選手名");
  await name.fill(" ");
  assert(await button(/この選手と挑戦を始める/).isDisabled());
  await name.fill("検証用選手");
  await button(/この選手と挑戦を始める/).click();
  await page.locator(".choice-card").first().waitFor();
  await page.reload();
  await button(/つづきから/).waitFor();
  assert(await page.locator(".club-player").getByText("検証用選手").isVisible());
  assert.deepEqual(errors, []);
  console.log(width, height, mode, "passed");
  await page.close();
}

(async () => {
  fs.mkdirSync("docs/qa/athlete-registration", {recursive:true});
  const browser = await chromium.launch({channel:"chrome", args:["--enable-unsafe-swiftshader"]});
  try {
    await verify(browser,1440,900,"japan");
    await verify(browser,390,844,"world");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
