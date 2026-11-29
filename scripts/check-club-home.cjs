const { chromium } = require("playwright");
const fs = require("node:fs"),
  assert = require("node:assert/strict");
(async () => {
  const out = "docs/qa/club-home";
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      serviceWorkers: "block",
      viewport: { width: 960, height: 720 },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text());
    });
    await page.goto(process.env.BULK_PREVIEW || "http://127.0.0.1:5178/");
    await page.locator(".club canvas").waitFor();
    await page.locator(".club-player img").waitFor({ timeout: 90000 });
    await page.locator(".club-wordmark").waitFor();
    await page.screenshot({
      path: out + "/" + (process.argv[2] || "desktop") + ".jpg",
      type: "jpeg",
      quality: 87,
    });
    if (process.argv[2] !== "final") return;
    await page.addStyleTag({
      content: ".club{--face:MissingClubFont, sans-serif}",
    });
    await page.screenshot({
      path: out + "/fallback.jpg",
      type: "jpeg",
      quality: 82,
    });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      960,
    );
    await page.reload();
    await page.locator(".club-player img").waitFor({ timeout: 90000 });
    const btn = (s) => page.getByRole("button", { name: s });
    console.log("title verified");
    const close = () => page.keyboard.press("Escape");
    for (const label of [/図鑑/, /実績/, /オプション/, /大会モード/]) {
      await btn(label).first().click();
      await page.getByRole("dialog").waitFor();
      await close();
    }
    for (const mode of [/世界挑戦 · 40回/, /日本挑戦 · 20回/]) {
      await btn(/新しく始める/).click();
      await btn(mode).click();
      if (mode.source.includes("世界")) await btn("タイトルへ").click();
    }
    console.log("both modes verified");
    await btn("この選手と挑戦を始める").click();
    await page.locator(".choice-card").first().waitFor();
    await btn(/中断.*タイトル/).click();
    await page.locator(".club").waitFor();
    await page.reload();
    await page.locator(".club-player img").waitFor({ timeout: 90000 });
    console.log("save restored");
    for (const label of [
      "トレーニング",
      "食事",
      "睡眠",
      "学業",
      "財政",
      "設定",
    ]) {
      await btn(label).first().click();
      await page.getByRole("dialog").waitFor();
      await close();
    }
    await btn(/大会モード/).click();
    await page.locator(".season-calendar").first().waitFor();
    await btn(/中断.*タイトル/).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator(".club-mobile-stats summary").click();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      390,
    );
    await page.screenshot({
      path: out + "/mobile.jpg",
      fullPage: true,
      type: "jpeg",
      quality: 85,
    });
    await page.setViewportSize({ width: 1440, height: 810 });
    assert.ok(await page.locator(".club-stats .club-goal").evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
    await page.screenshot({
      path: out + "/wide.jpg",
      type: "jpeg",
      quality: 85,
    });
    await btn(/つづきから/).click();
    await page.locator(".choice-card").first().waitFor();
    await page.locator(".choice-card").first().click();
    await page.locator(".advance-bar button").click();
    await page.locator(".last-decision").waitFor({timeout:120000});
    await btn(/中断.*タイトル/).click();
    await page.locator(".club-player img").waitFor();
    const expected=await page.evaluate(async()=>{
      const records=await new Promise((resolve,reject)=>{
        const q=indexedDB.open("bulk-life-challenges-v1");
        q.onsuccess=()=>{const db=q.result,read=db.transaction("runs").objectStore("runs").getAll();
          read.onsuccess=()=>{db.close();resolve(read.result)};read.onerror=()=>reject(read.error)};
        q.onerror=()=>reject(q.error);
      });
      const run=records[0],b=run.career.athlete.body;
      const kg=Object.values(b.muscle).reduce((n,x)=>n+x,0)+b.otherLean+b.fat+b.waterDelta;
      return {decisions:run.records.length,kg:kg.toFixed(1),ffm:(kg-b.fat).toFixed(1)};
    });
    assert.equal(expected.decisions,1);
    const values=await page.locator(".club-stats dd").allTextContents();
    assert.equal(parseFloat(values[1]).toFixed(1),expected.kg);
    assert.equal(parseFloat(values[3]).toFixed(1),expected.ffm);
    fs.writeFileSync(out+"/saved-body.json",JSON.stringify(expected,null,2));
    assert.deepEqual(errors, []);
    console.log("desktop, mobile, modes, save, navigation passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
