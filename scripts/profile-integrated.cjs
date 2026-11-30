const { chromium } = require("playwright"),
  fs = require("node:fs");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const samples = [];
  try {
    for (const [width, height] of [
      [960, 720],
      [390, 844],
    ]) {
      const p = await b.newPage({ viewport: { width, height } });
      p.setDefaultTimeout(120000);
      const start = Date.now();
      await p.goto("http://127.0.0.1:5178/?render-stats");
      await p.locator(".club-player img").waitFor();
      const ready = Date.now() - start;
      await p.waitForTimeout(1600);
      const home = await p.locator(".render-probe").innerText();
      await p.getByRole("button", { name: /新しく始める/ }).click();
      await p.getByRole("button", { name: /日本挑戦 · 20回/ }).click();
      await p.getByRole("button", { name: "この選手と挑戦を始める" }).click();
      await p.locator(".play-avatar").waitFor();
      await p.waitForTimeout(2200);
      const play = await p.locator(".render-probe").innerText();
      const assets = await p.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .filter((r) => r.name.includes(".glb"))
          .map((r) => ({
            file: new URL(r.name).pathname,
            bytes: r.encodedBodySize,
          })),
      );
      samples.push({ width, height, readyMs: ready, home, play, assets });
      await p.close();
    }
    fs.writeFileSync(
      "docs/qa/integrated/performance.json",
      JSON.stringify(samples, null, 2),
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
