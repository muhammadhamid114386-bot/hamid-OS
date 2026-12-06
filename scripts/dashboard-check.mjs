import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await page.goto(process.env.OVERVIEW_TEST_BASE ?? "http://127.0.0.1:3001");
await page.locator(".briefing-panel").waitFor();
await page.evaluate(() => document.fonts.ready);
assert.match(
  await page.locator("body").evaluate((el) => getComputedStyle(el).fontFamily),
  /Manrope/i,
);
const snapshot = await page.evaluate(() =>
  JSON.parse(localStorage.getItem("hamid-os.workspace.v1")),
);
const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Karachi",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
const tasks = snapshot.tasks.filter((task) => task.due === today),
  done = tasks.filter((task) => task.status === "Done").length;
assert.match(
  await page.locator(".metric-tasks strong").innerText(),
  new RegExp(`${done}\\s*/\\s*${tasks.length}`),
);
assert.equal(
  await page.locator(".metric-productivity strong").innerText(),
  `${tasks.length ? Math.round((done / tasks.length) * 100) : 0}%`,
);
for (const period of ["Week", "Month", "Today"]) {
  await page.getByRole("button", { name: period, exact: true }).click();
  assert.equal(
    await page
      .getByRole("button", { name: period, exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  assert.match(
    await page.locator(".productivity-chart").getAttribute("aria-label"),
    new RegExp(`^${period} task completion:`),
  );
}
for (const [width, height] of [
  [1920, 1080],
  [1536, 864],
  [1440, 900],
  [1366, 768],
  [1280, 720],
  [1366, 640],
  [1280, 650],
  [1280, 600],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [360, 800],
]) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(450);
  assert.equal(
    await page.locator("body").evaluate((el) => el.scrollWidth > innerWidth),
    false,
    `page overflow at ${width}`,
  );
  assert.equal(
    await page
      .locator(".polished-overview")
      .evaluate((el) => el.scrollWidth > el.clientWidth),
    false,
    `overview overflow at ${width}`,
  );
  if (width > 1000) {
    assert.ok(
      await page
        .getByRole("navigation", { name: "Main navigation" })
        .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
      "all desktop navigation entries fit without internal scroll",
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollHeight <= innerHeight + 1,
      ),
      `desktop overview needs no vertical scroll at ${width}×${height}`,
    );
    for (const selector of [
      ".greeting",
      ".briefing-panel",
      ".focus-trail",
      ".distribution-card",
      ".momentum-card",
      ".polished-overview",
      ".active-project",
      ".activity-card",
      ".footer-quote",
      ".voice-trigger",
    ]) {
      const box = await page.locator(selector).boundingBox();
      assert.ok(
        box &&
          box.y >= 0 &&
          box.y + box.height <= height + 1 &&
          box.x >= 0 &&
          box.x + box.width <= width + 1,
        `${selector} is fully on-screen at ${width}×${height}`,
      );
    }
    const ticks = await page
      .locator(".bar-chart .recharts-yAxis .recharts-cartesian-axis-tick-value")
      .evaluateAll((elements) =>
        elements
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { y: r.y, bottom: r.bottom };
          })
          .sort((a, b) => a.y - b.y),
      );
    for (let i = 1; i < ticks.length; i++)
      assert.ok(
        ticks[i].y >= ticks[i - 1].bottom - 1,
        "weekly chart scale remains readable",
      );
  } else {
    const overview = await page.locator(".polished-overview").boundingBox(),
      trail = await page.locator(".focus-trail").boundingBox();
    assert.ok(
      overview.y < trail.y,
      "mobile daily metrics precede forest tasks",
    );
    assert.ok(
      overview.width > width - (width <= 700 ? 50 : 140),
      "mobile cards use the available width",
    );
    if (width <= 700) {
      const voice = await page.locator(".voice-trigger").boundingBox(),
        nav = await page
          .getByRole("navigation", { name: "Main navigation" })
          .boundingBox();
      assert.ok(
        voice.y >= nav.y && voice.y + voice.height <= nav.y + nav.height,
        "mobile voice is inside the navigation bar",
      );
      await page
        .getByRole("button", { name: /Daily briefing.*reminders/ })
        .click();
      await page
        .locator(".briefing-panel .smart-reminders")
        .waitFor({ state: "visible" });
      await page
        .getByRole("button", { name: /Daily briefing.*reminders/ })
        .click();
    }
  }
  await page.screenshot({
    path: `artifacts/dashboard-polish-${width}-${height}.png`,
    fullPage: true,
  });
}
await page.locator(".today-focus").click();
await page.getByRole("dialog").waitFor();
assert.equal(
  await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("hamid-os.workspace.v1")).tasks.length,
  ),
  snapshot.tasks.length,
);
assert.deepEqual(errors, []);
console.log(
  "PASS: loaded Manrope, real metrics/period controls, every desktop block and navigation entry fits without scrolling at nine desktop/laptop sizes down to 1280×600, readable chart scales, mobile card order/widths, expandable briefing, integrated voice navigation, task opening without mutation, no runtime errors.",
);
await browser.close();
