const assert = require("node:assert/strict");
const { chromium, devices } = require("playwright");

const address = process.env.BULK_PREVIEW || "https://danpachi777-crypto.github.io/bulklife/";
async function play(browser, mobile) {
  const context = await browser.newContext(mobile
    ? { ...devices["Pixel 7"], viewport: {width:393,height:852}, deviceScaleFactor:1 }
    : { viewport: {width:1440,height:900} });
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", r => { if(r.url().startsWith(address) && r.status()>=400) errors.push(r.status()+" "+r.url()); });
  const button = name => page.getByRole("button", {name,exact:typeof name==="string"}).first();
  const press = locator => mobile ? locator.tap() : locator.click();
  const log = message => console.log(mobile ? "mobile" : "desktop", message);
  try {
    const response = await page.goto(address);
    assert.equal(response.status(),200);
    await page.locator(".club-player img").waitFor();
    assert(await page.locator(".club-world canvas").isVisible());
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    log("anonymous home + rendered athlete");
    await press(button(/新しく始める/));
    await page.locator(".press-sheet[data-stage=ready]").waitFor();
    await press(button(mobile ? /世界制覇/ : /日本制覇/));
    await page.locator(".registration-set[data-stage=ready]").waitFor();
    await page.getByLabel("選手名").fill(mobile ? "公開確認スマホ" : "公開確認PC");
    await press(button(/この選手と挑戦を始める/));
    await page.locator(".choice-card").first().waitFor();
    log("career created");
    await press(button("身体を詳しく見る"));
    await page.getByRole("dialog").waitFor();
    await press(button("今回の出来事に戻る"));
    await press(page.locator(".choice-card").first());
    await press(button("トレーニング"));
    await page.getByRole("dialog").waitFor();
    await press(button("調整を終えて戻る"));
    const advance=page.locator(".advance-bar button");
    await press(advance);
    if(await advance.filter({hasText:"初期費用"}).isVisible()) await press(advance);
    await page.locator(".last-decision").waitFor({timeout:180000});
    log("body + training + first decision completed");
    await press(button("キャリア記録"));
    await page.locator(".challenge-nav [aria-current=page]").filter({hasText:"キャリア記録"}).waitFor();
    await press(button("大会"));
    await page.locator(".season-calendar").first().waitFor();
    await page.reload();
    await page.locator(".club-player img").waitFor();
    assert.match(await page.locator(".club-player").innerText(), /公開確認/);
    await press(button(/つづきから/));
    await page.locator(".last-decision").waitFor();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    log("records + contest + reload and resume verified");
  } finally { await context.close(); }
}
(async()=>{
  const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
  try { await play(browser,false); await play(browser,true); }
  finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
