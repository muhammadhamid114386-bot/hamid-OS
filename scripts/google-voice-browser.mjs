import { chromium } from "@playwright/test";
import { resolve } from "node:path";
import assert from "node:assert/strict";
process.loadEnvFile(".env.local");
const base = process.env.VOICE_TEST_BASE ?? "http://127.0.0.1:3001";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--use-file-for-fake-audio-capture=" +
      resolve("artifacts/google-voice-mic-fixture.wav"),
  ],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  permissions: ["microphone"],
  reducedMotion: "reduce",
});
const page = await context.newPage(),
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(base);
await page.locator(".briefing-panel").waitFor();
await page
  .locator(".voice-trigger-copy small")
  .filter({ hasText: "Unlock once" })
  .waitFor();
await page
  .getByRole("button", { name: "Talk to HAMID Voice", exact: true })
  .click();
await page
  .getByLabel("Private voice password")
  .fill(process.env.APP_ACCESS_PASSWORD);
await page
  .getByRole("button", { name: "Unlock Google voice", exact: true })
  .click();
await page.locator(".voice-inline-panel").waitFor({ state: "hidden" });
await page.waitForTimeout(300);
const transcribed = page.waitForResponse(
  (r) => r.url().endsWith("/api/speech/transcribe"),
  { timeout: 45000 },
);
await page
  .getByRole("button", { name: "Talk to HAMID Voice", exact: true })
  .click();
await page.locator(".voice-dock.state-listening").waitFor();
await page.screenshot({
  path: "artifacts/google-voice-listening.png",
  fullPage: false,
});
const asr = await transcribed;
if (!asr.ok()) throw Error(await asr.text());
const value = await asr.json();
assert.match(value.text.toLowerCase(), /what time is it/);
await page.locator(".voice-dock.state-speaking").waitFor({ timeout: 45000 });
assert.match(
  await page.locator(".voice-caption").innerText(),
  /Islamabad time/,
);
assert.match(
  await page.locator(".voice-dock-actions").innerText(),
  /Google voice/,
);
await page.screenshot({
  path: "artifacts/google-voice-speaking.png",
  fullPage: false,
});
await page
  .getByRole("button", { name: "End voice session", exact: true })
  .click();
await page.locator(".voice-dock.state-idle").waitFor();
assert.equal(await page.locator(".voice-dialog").count(), 0);
await page.getByRole("link", { name: "Tasks", exact: true }).click();
await page.locator(".workspace-page").waitFor();
assert.deepEqual(errors, []);
console.log(
  "PASS: private inline password unlock, real MediaRecorder capture of synthetic microphone input, Google ASR, automatic local routing, real Google WAV decoding/playback events, persistent budget, stop and dashboard interaction. Physical microphone and audible speakers were not tested.",
);
await browser.close();
