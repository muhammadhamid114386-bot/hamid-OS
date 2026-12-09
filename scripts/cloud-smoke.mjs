import { chromium } from "@playwright/test";
import { readFile, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const base = process.env.HAMID_BASE_URL ?? "http://127.0.0.1:3001";
const file = await readFile(".hamid-founder-login.txt", "utf8");
const email = file.match(/^Email: (.+)$/m)?.[1],
  password = file.match(/^Password: (.+)$/m)?.[1];
assert.ok(email && password, "Private founder credentials must exist locally");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1366, height: 768 },
  reducedMotion: "reduce",
});
const page = await context.newPage(),
  errors = [];
page.setDefaultNavigationTimeout(60000);
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto(base + "/tasks", { waitUntil: "domcontentloaded" });
  await page.waitForURL(/\/login/);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Enter your workspace" }).click();
  await page.waitForURL(base + "/tasks", { timeout: 60000 });
  await page.goto(base);
  await page
    .getByRole("heading", { name: /Good / })
    .waitFor({ timeout: 60000 });
  const response = await context.request.get(base + "/api/workspace");
  assert.equal(response.status(), 200);
  const workspace = await response.json();
  assert.ok(workspace.identity?.workspaceId);
  assert.ok(Number.isInteger(workspace.revision));
  assert.ok(response.headers()["cache-control"].includes("no-store"));
  const release = await context.request.get(base + "/api/mobile/release");
  assert.equal(release.status(), 200);
  assert.ok(release.headers()["content-type"].includes("application/json"));
  assert.ok(release.headers()["cache-control"].includes("no-store"));
  const android = (await release.json()).android;
  assert.match(android.version, /^\d+\.\d+\.\d+$/);
  assert.ok(Number.isInteger(android.build) && android.build > 0);
  const installUrl = new URL(android.installUrl);
  assert.equal(installUrl.protocol, "https:");
  assert.equal(installUrl.hostname, "appdistribution.firebase.google.com");
  const releaseValidation = await context.request.post(
    base + "/api/mobile/release",
    { headers: { origin: base }, data: {} },
  );
  assert.equal(releaseValidation.status(), 422);
  const speech = await context.request.get(base + "/api/speech/status");
  assert.equal(speech.status(), 200);
  // Exercise the deployed nested route without registering a device.
  const deviceValidation = await context.request.post(
    base + "/api/mobile/devices",
    {
      headers: { origin: base },
      data: {},
    },
  );
  assert.equal(deviceValidation.status(), 422);
  assert.ok(
    deviceValidation.headers()["content-type"].includes("application/json"),
  );
  await mkdir("artifacts", { recursive: true });
  await page.screenshot({ path: "artifacts/cloud-desktop.png" });
  for (const path of [
    "tasks",
    "projects",
    "planner",
    "analytics",
    "goals",
    "settings",
    "assistant",
  ]) {
    await page.goto(base + "/" + path);
    await page.locator("main").waitFor();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  await page.getByRole("heading", { name: /Good / }).waitFor();
  await page.screenshot({ path: "artifacts/cloud-mobile.png", fullPage: true });
  assert.equal(
    await page.locator("body").evaluate((e) => e.scrollWidth > innerWidth),
    false,
  );
  await context.request.post(base + "/api/auth/logout", {
    headers: { origin: base },
    data: {},
  });
  const privateResponse = await context.request.get(base + "/api/workspace");
  assert.equal(privateResponse.status(), 401);
  assert.equal(
    (await context.request.get(base + "/api/mobile/release")).status(),
    401,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Cloud smoke passed: protected routes, founder sign in, workspace read, speech gate, mobile release access, mobile device route validation, all pages, mobile width, logout. No records created.",
  );
} finally {
  await browser.close();
}
