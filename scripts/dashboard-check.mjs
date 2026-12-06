import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await page.goto("http://127.0.0.1:3001");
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
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [360, 800],
]) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(150);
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
  await page.screenshot({
    path: `artifacts/dashboard-polish-${width}.png`,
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
  "PASS: loaded Manrope, live workspace metric totals, real Today/Week/Month controls, task detail opening without mutation, five viewport bounds, no runtime errors.",
);
await browser.close();
