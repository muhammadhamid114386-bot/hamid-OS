import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";
fs.mkdirSync("artifacts", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
const page = await context.newPage(),
  errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const now = new Date().toISOString();
await page.route("**/api/weather/current", (route) =>
  route.fulfill({
    json: {
      location: "Islamabad",
      timezone: "Asia/Karachi",
      temperatureC: 18,
      feelsLikeC: 18,
      conditionCode: 1000,
      conditionText: "Sunny",
      category: "clear",
      humidity: 50,
      windKph: 8,
      cloudCover: 0,
      precipitationMm: 0,
      isDay: true,
      observedAt: now,
      fetchedAt: now,
      source: "weatherapi",
      isStale: false,
      dataStatus: "live",
    },
  }),
);
await page.goto("http://127.0.0.1:3001");
await page.locator(".briefing-panel").waitFor();
const box = await page.locator(".briefing-panel").boundingBox(),
  charts = await page.locator(".bottom-panels").boundingBox();
assert.ok(
  box.y + box.height < charts.y,
  "briefing has its own space above charts",
);
const marker = await page.locator(".scene-priority").boundingBox();
assert.ok(
  marker.y >= box.y + box.height,
  "forest task markers must stay below the briefing",
);
const rail = page.getByRole("navigation", { name: "Main navigation" }),
  home = await rail.boundingBox();
assert.ok(home.height <= 900 - 148, "sidebar fits viewport");
await page.screenshot({
  path: "artifacts/forest-briefing-desktop.png",
  fullPage: true,
});
await page.getByRole("link", { name: "Tasks", exact: true }).click();
await page.locator(".workspace-page").waitFor();
const tasks = await rail.boundingBox();
assert.equal(
  tasks.height,
  home.height,
  "long Tasks page must not stretch the rail",
);
assert.equal(tasks.y, home.y);
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
const afterScroll = await rail.boundingBox();
assert.equal(afterScroll.y, home.y, "sidebar remains fixed on scroll");
assert.equal(afterScroll.height, home.height);
await page.mouse.move(1000, 90);
await page.screenshot({
  path: "artifacts/forest-long-tasks.png",
  fullPage: false,
});
await page.getByRole("link", { name: "Settings", exact: true }).click();
await page.getByLabel("Time of day", { exact: true }).selectOption("morning");
for (const [weather, scene] of [
  ["clear", "sunny"],
  ["cloudy", "cloudy"],
  ["rainy", "rain"],
  ["foggy", "fog"],
  ["stormy", "storm"],
  ["snowy", "snow"],
]) {
  await page.getByLabel("Weather", { exact: true }).selectOption(weather);
  await page.locator(`.forest-current[data-image-scene='${scene}']`).waitFor();
  await page.waitForFunction(() => {
    const image = document.querySelector(".forest-current img");
    return image?.complete && image.naturalWidth > 0;
  });
  const src = await page.locator(".forest-current img").getAttribute("src");
  assert.ok(
    src.endsWith(`/weather/${scene}.webp`),
    "condition selects a different real image",
  );
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await page.screenshot({
    path: `artifacts/forest-${scene}-desktop.png`,
    fullPage: true,
  });
  await page.getByRole("link", { name: "Settings", exact: true }).click();
}
await page.getByLabel("Time of day", { exact: true }).selectOption("night");
await page.getByLabel("Weather", { exact: true }).selectOption("clear");
await page.locator('.forest-current[data-image-scene="night"]').waitFor();
assert.ok(
  (await page.locator(".forest-current img").getAttribute("src")).endsWith(
    "forest-reference.webp",
  ),
  "clear nights use the moonlit forest",
);
await page.getByRole("link", { name: "Overview", exact: true }).click();
for (const [width, height] of [
  [1366, 768],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [360, 800],
]) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(150);
  assert.equal(
    await page.locator("body").evaluate((e) => e.scrollWidth > innerWidth),
    false,
    `page overflow at ${width}`,
  );
  const panel = await page.locator(".briefing-panel").boundingBox(),
    chart = await page.locator(".bottom-panels").boundingBox();
  assert.ok(panel.y + panel.height < chart.y, `briefing overlap at ${width}`);
  if (width > 700) {
    const nav = await rail.boundingBox();
    assert.ok(
      nav.y + nav.height <= height - 25,
      `sidebar viewport bounds at ${width}`,
    );
  }
  await page.screenshot({
    path: `artifacts/forest-briefing-${width}.png`,
    fullPage: true,
  });
}
assert.deepEqual(errors, []);
console.log(
  "PASS: six weather images + night scene, loaded assets, briefing/chart separation, fixed sidebar on long pages and scroll, six viewport sizes, no runtime errors.",
);
await browser.close();
