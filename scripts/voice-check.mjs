import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";
fs.mkdirSync("artifacts", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
await context.addInitScript(() => {
  window.__voice = {
    starts: 0,
    aborts: 0,
    spoken: [],
    active: null,
    mode: "normal",
  };
  class Recognition {
    start() {
      window.__voice.starts++;
      window.__voice.active = this;
      this.timer = setTimeout(() => {
        this.onstart?.();
        if (window.__voice.mode === "denied")
          this.onerror?.({ error: "not-allowed" });
      }, 30);
    }
    stop() {
      this.onend?.();
    }
    abort() {
      clearTimeout(this.timer);
      window.__voice.aborts++;
      window.__voice.active = null;
    }
  }
  window.SpeechRecognition = Recognition;
  window.webkitSpeechRecognition = Recognition;
  window.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text;
    }
  };
  let current;
  Object.defineProperty(window, "speechSynthesis", {
    value: {
      getVoices: () => [
        { name: "Google test", lang: "en-PK", voiceURI: "google-test" },
      ],
      addEventListener() {},
      removeEventListener() {},
      speak(u) {
        current = u;
        window.__voice.spoken.push(u.text);
        setTimeout(() => {
          if (current === u) u.onstart?.();
        }, 20);
      },
      cancel() {
        current = null;
      },
      pause() {
        current?.onpause?.();
      },
      resume() {
        current?.onresume?.();
      },
    },
    configurable: true,
  });
  window.__finishSpeech = () => {
    const u = current;
    current = null;
    u?.onend?.();
  };
  window.__say = (text) =>
    window.__voice.active?.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, 0: { transcript: text } }],
    });
});
const page = await context.newPage(),
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/api/speech/status", (route) =>
  route.fulfill({ json: { ready: false, configured: false } }),
);
let aiCalls = 0;
await page.route("**/api/assistant/message", (route) => {
  aiCalls++;
  return route.fulfill({
    json: { reply: "A short plan is ready.", proposal: null },
  });
});
await page.goto("http://127.0.0.1:3001");
await page.getByRole("button", { name: /Skip introduction/ }).click();
await page.locator(".dashboard").waitFor();
await page.waitForTimeout(300);
assert.equal(
  await page.locator(".voice-dialog").count(),
  0,
  "voice must stay on dashboard",
);
await page
  .getByRole("button", { name: "Talk to HAMID Voice", exact: true })
  .click();
await page.locator(".voice-dock.state-listening").waitFor();
await page.evaluate(() => window.__say("Agla kaam kya hai?"));
await page.locator(".voice-dock.state-speaking").waitFor();
assert.match(await page.locator(".voice-caption").innerText(), /Next:/);
assert.equal(aiCalls, 0);
await page.screenshot({
  path: "artifacts/voice-inline-speaking.png",
  fullPage: false,
});
await page
  .getByRole("button", { name: "Interrupt HAMID Voice", exact: true })
  .click();
await page.locator(".voice-dock.state-listening").waitFor();
await page
  .getByRole("button", { name: "Stop HAMID Voice", exact: true })
  .click();
await page.locator(".voice-dock.state-idle").waitFor();
const before = await page.evaluate(() => window.__voice.starts);
await page.waitForTimeout(450);
assert.equal(
  await page.evaluate(() => window.__voice.starts),
  before,
  "stop must prevent automatic rearming",
);
await page.evaluate(() => {
  window.__voice.mode = "denied";
});
await page
  .getByRole("button", { name: "Talk to HAMID Voice", exact: true })
  .click();
await page
  .locator(".voice-caption")
  .filter({ hasText: /permission was denied/ })
  .waitFor();
await page.evaluate(() => {
  window.__voice.mode = "normal";
});
await page
  .getByRole("button", { name: "Voice controls and typing", exact: true })
  .click();
await page.getByLabel("Type to HAMID Voice").fill("What time is it?");
await page
  .getByRole("button", { name: "Send voice command", exact: true })
  .click();
await page
  .locator(".voice-caption")
  .filter({ hasText: "Islamabad time" })
  .waitFor();
await page
  .getByRole("button", { name: "End voice session", exact: true })
  .click();
await page
  .getByRole("button", { name: "Close voice controls", exact: true })
  .click();
await page.getByRole("link", { name: "Tasks", exact: true }).click();
await page.locator(".workspace-page").waitFor();
assert.equal(await page.locator(".voice-dock").count(), 1);
for (const [width, height] of [
  [1440, 900],
  [768, 1024],
  [390, 844],
  [360, 800],
]) {
  await page.setViewportSize({ width, height });
  const box = await page.locator(".voice-trigger").boundingBox();
  assert.ok(
    box.x >= 0 &&
      box.x + box.width <= width &&
      box.y >= 0 &&
      box.y + box.height <= height,
    "voice pill visible",
  );
  assert.equal(
    await page.locator("body").evaluate((e) => e.scrollWidth > innerWidth),
    false,
  );
  await page.screenshot({
    path: `artifacts/voice-inline-${width}.png`,
    fullPage: false,
  });
}
assert.deepEqual(errors, []);
console.log(
  "PASS: click starts listening, final transcript auto-sends, local answer speaks, interrupt and stop, denied microphone fallback, inline typing, persistent dashboard, responsive pill. Browser speech events simulated.",
);
await browser.close();
