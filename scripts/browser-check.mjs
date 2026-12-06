import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.log("BROWSER ERROR", e.message);
});
const base = "http://127.0.0.1:3001";
await page.goto(base);
await page.getByRole("heading", { name: /Good |quiet space/ }).waitFor();
await page.waitForTimeout(800);
const rail = page.getByRole("navigation", { name: "Main navigation" });
assert.ok((await rail.boundingBox()).width < 80, "sidebar starts collapsed");
await rail.hover();
assert.ok((await rail.boundingBox()).width > 170, "sidebar expands on hover");
await page.mouse.move(800, 90);
assert.ok(
  (await rail.boundingBox()).width < 80,
  "sidebar collapses after hover",
);
for (const mode of ["Plan", "Build", "Review", "Ship", "Focus"]) {
  const button = page
    .getByRole("group", { name: "Workflow stage" })
    .getByRole("button", { name: mode, exact: true });
  await button.click();
  assert.equal(await button.getAttribute("aria-pressed"), "true");
  await page.getByLabel(`${mode} task trail`, { exact: true }).waitFor();
}
assert.equal(
  await page.locator(".scene-current.scene-active").count(),
  1,
  "in-progress task is highlighted",
);
const quote = await page.locator(".footer-quote").boundingBox();
assert.ok(Math.abs(quote.x + quote.width / 2 - 720) < 2, "quote is centered");
await page.screenshot({ path: "artifacts/desktop.png", fullPage: true });
assert.equal(
  await page.locator("body").evaluate((e) => e.scrollWidth > innerWidth),
  false,
);
await page.getByRole("button", { name: "New task", exact: true }).click();
await page
  .getByLabel("Task name", { exact: true })
  .fill("Browser acceptance task");
await page
  .getByLabel("Description", { exact: true })
  .fill("Verify persistence, completion, and deletion.");
await page.getByRole("button", { name: "Create task", exact: true }).click();
await page.getByRole("link", { name: "Tasks", exact: true }).click();
await page
  .getByLabel("Search tasks", { exact: true })
  .fill("Browser acceptance task");
assert.equal(await page.locator(".task-row").count(), 1);
await page
  .getByRole("button", {
    name: "Complete Browser acceptance task",
    exact: true,
  })
  .click();
await page.reload();
await page.waitForTimeout(500);
await page
  .getByLabel("Search tasks", { exact: true })
  .fill("Browser acceptance task");
await page
  .getByRole("button", { name: "Reopen Browser acceptance task", exact: true })
  .waitFor();
await page
  .getByRole("button", { name: "Edit Browser acceptance task", exact: true })
  .click();
await page.getByRole("button", { name: "Duplicate task", exact: true }).click();
assert.equal(await page.locator(".task-row").count(), 2);
await page
  .getByRole("button", { name: "Edit Browser acceptance task", exact: true })
  .click();
await page
  .getByRole("button", { name: "Delete task", exact: true })
  .first()
  .click();
await page
  .locator(".inline-confirm")
  .getByRole("button", { name: "Delete task", exact: true })
  .click();
assert.equal(await page.locator(".task-row").count(), 1);
await page
  .getByRole("button", {
    name: "Edit Browser acceptance task (copy)",
    exact: true,
  })
  .click();
await page
  .getByRole("button", { name: "Delete task", exact: true })
  .first()
  .click();
await page
  .locator(".inline-confirm")
  .getByRole("button", { name: "Delete task", exact: true })
  .click();
await page.getByLabel("Search tasks").fill("");
await page.getByRole("button", { name: "Board view", exact: true }).click();
assert.equal(await page.locator(".kanban>section").count(), 5);
await page.keyboard.press("Control+k");
await page.getByPlaceholder("Where would you like to go?").fill("Portfolio");
assert.ok((await page.locator(".command-results>button").count()) > 0);
await page.keyboard.press("Escape");
for (const route of [
  "/today",
  "/projects",
  "/projects/project-1",
  "/planner",
  "/analytics",
  "/goals",
  "/assistant",
  "/settings",
  "/activity",
]) {
  console.log("Checking", route);
  await page.goto(base + route);
  await page.locator(".workspace-page").waitFor();
  await page.waitForTimeout(150);
  assert.equal(
    await page.locator("body").evaluate((e) => e.scrollWidth > innerWidth),
    false,
    `desktop overflow: ${route}`,
  );
}
await page.goto(base + "/settings");
await page.locator(".settings-page").waitFor();
await page.getByLabel("Time of day", { exact: true }).selectOption("morning");
await page.getByLabel("Weather", { exact: true }).selectOption("rainy");
await page.locator(".mood-morning.weather-rainy").waitFor();
await page.getByLabel("Weather", { exact: true }).selectOption("live");
await page.getByLabel("Time of day", { exact: true }).selectOption("auto");
await page.setViewportSize({ width: 768, height: 1024 });
await page.goto(base);
await page.locator(".dashboard").waitFor();
await page.waitForTimeout(400);
await page.screenshot({ path: "artifacts/tablet.png", fullPage: true });
assert.equal(
  await page.locator("body").evaluate((e) => e.scrollWidth > innerWidth),
  false,
  "tablet overflow",
);
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(base);
await page.locator(".dashboard").waitFor();
await page.waitForTimeout(400);
await page.screenshot({ path: "artifacts/mobile.png", fullPage: true });
for (const route of [
  "/",
  "/today",
  "/tasks",
  "/projects",
  "/projects/project-1",
  "/planner",
  "/analytics",
  "/goals",
  "/assistant",
  "/settings",
]) {
  console.log("Checking", route);
  await page.goto(base + route);
  await page
    .locator(route === "/" ? ".dashboard" : ".workspace-page")
    .waitFor();
  assert.equal(
    await page.locator("body").evaluate((e) => e.scrollWidth > innerWidth),
    false,
    `mobile overflow: ${route}`,
  );
}
await page
  .getByRole("button", { name: "Open navigation", exact: true })
  .click();
await page
  .locator(".mobile-nav-dialog")
  .getByRole("link", { name: "AI Assistant" })
  .click();
await page.locator(".assistant-page").waitFor();
await page.screenshot({
  path: "artifacts/mobile-assistant.png",
  fullPage: true,
});
assert.deepEqual(errors, []);
console.log(
  "PASS: task CRUD, persistence, board, command search, all routes, atmosphere settings, desktop/tablet/mobile overflow, navigation, and no browser runtime errors.",
);
await browser.close();
