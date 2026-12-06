import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
process.loadEnvFile(".env.local");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
const errors = [];
if (process.env.APP_ACCESS_PASSWORD)
  await page
    .context()
    .addCookies([
      {
        name: "hamid-access",
        value: createHmac("sha256", process.env.APP_ACCESS_PASSWORD)
          .update("hamid-os-private-workspace-v1")
          .digest("hex"),
        url: "http://127.0.0.1:3001",
        httpOnly: true,
        sameSite: "Strict",
      },
    ]);
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
await page.goto("http://127.0.0.1:3001/assistant");
await page.locator(".assistant-page").waitFor();
const before = await page.evaluate(
  () => JSON.parse(localStorage.getItem("hamid-os.workspace.v1")).tasks.length,
);
await page
  .getByLabel("Message HAMID AI")
  .fill(
    "Create a task named Review launch checklist tomorrow for HAMID OS, medium priority.",
  );
await page.getByRole("button", { name: "Send message", exact: true }).click();
await page.locator(".action-proposal").waitFor({ timeout: 45000 });
assert.equal(
  await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("hamid-os.workspace.v1")).tasks.length,
  ),
  before,
  "Proposal must not mutate workspace before approval",
);
await page.getByRole("button", { name: "Approve", exact: true }).click();
await page
  .locator(".action-proposal")
  .getByText("Approved & saved locally", { exact: true })
  .waitFor();
assert.equal(
  await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("hamid-os.workspace.v1")).tasks.length,
  ),
  before + 1,
);
await page.screenshot({ path: "artifacts/assistant-live.png", fullPage: true });
const weather = await page.request.get("http://127.0.0.1:3001/api/weather");
assert.equal(weather.status(), 200);
assert.equal((await weather.json()).location, "Islamabad");
await page.goto("http://127.0.0.1:3001/");
await page.locator(".dashboard").waitFor();
await page
  .getByRole("button", { name: "Start focus session", exact: true })
  .click();
await page.getByRole("button", { name: "Begin focus", exact: true }).click();
await page.waitForTimeout(1200);
assert.notEqual(await page.locator(".focus-clock").innerText(), "25:00");
await page.getByRole("button", { name: "Pause", exact: true }).click();
await page.keyboard.press("Escape");
await page
  .getByRole("button", { name: "Voice controls and typing", exact: true })
  .click();
await page.getByLabel("Type to HAMID Voice").fill("What time is it?");
await page.getByRole("button", { name: "Send voice command" }).click();
await page
  .locator(".voice-caption")
  .filter({ hasText: "Islamabad time" })
  .waitFor();
await page.getByRole("button", { name: "Close voice controls" }).click();
await page.emulateMedia({ reducedMotion: "no-preference" });
await page.reload();
await page.locator(".intro[data-ready=true]").waitFor();
const first = await page.locator(".intro-center>p").innerText();
await page.keyboard.press("Escape");
await page.reload();
await page.locator(".intro[data-ready=true]").waitFor();
const second = await page.locator(".intro-center>p").innerText();
assert.notEqual(first, second);
await page.getByRole("button", { name: /Skip introduction/ }).click();
await page.getByRole("link", { name: "Projects", exact: true }).click();
assert.equal(
  await page.locator(".intro").count(),
  0,
  "Intro must not replay on internal navigation",
);
assert.deepEqual(errors, []);
console.log(
  "PASS: live Gemini proposal, approval-only mutation, live Islamabad weather, focus countdown, local typed voice command, rotating reload quotes, Escape/Skip, no intro on internal navigation, and no console errors. Physical microphone and audio are not tested.",
);
await browser.close();
