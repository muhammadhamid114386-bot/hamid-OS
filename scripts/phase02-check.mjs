import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";
fs.mkdirSync("artifacts", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
await context.addInitScript(() => {
  window.__speech = {
    starts: 0,
    aborts: 0,
    speaks: 0,
    mode: "success",
    active: null,
  };
  class Recognition {
    continuous = false;
    interimResults = false;
    start() {
      window.__speech.starts++;
      window.__speech.active = this;
      this.timer = setTimeout(() => {
        this.onstart?.();
        if (window.__speech.mode === "denied") {
          this.onerror?.({ error: "not-allowed" });
          return;
        }
        this.onresult?.({
          resultIndex: 0,
          results: [{ isFinal: true, 0: { transcript: "Agla kaam kya hai?" } }],
        });
        this.onend?.();
      }, 40);
    }
    stop() {
      this.onend?.();
    }
    abort() {
      clearTimeout(this.timer);
      window.__speech.aborts++;
      window.__speech.active = null;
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
  const synthesis = {
    getVoices: () => [
      { voiceURI: "test-en", name: "Test English", lang: "en-PK" },
    ],
    addEventListener() {},
    removeEventListener() {},
    speak(u) {
      current = u;
      window.__speech.speaks++;
      setTimeout(() => u === current && u.onstart?.(), 15);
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
  };
  Object.defineProperty(window, "speechSynthesis", {
    value: synthesis,
    configurable: true,
  });
});
const page = await context.newPage(),
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let weatherCalls = 0,
  aiCalls = 0,
  weatherFailure = false;
await page.route("**/api/weather/current", (route) => {
  weatherCalls++;
  if (weatherFailure)
    return route.fulfill({
      status: 502,
      json: { error: "Weather provider quota is exhausted.", code: "quota" },
    });
  const stamp = new Date().toISOString();
  return route.fulfill({
    json: {
      location: "Islamabad",
      timezone: "Asia/Karachi",
      temperatureC: 12,
      feelsLikeC: 10,
      conditionCode: 1183,
      conditionText: "Light rain",
      category: "rain",
      humidity: 80,
      windKph: 7,
      cloudCover: 90,
      precipitationMm: 1,
      isDay: true,
      observedAt: stamp,
      fetchedAt: stamp,
      source: "weatherapi",
      isStale: false,
      dataStatus: "live",
    },
  });
});
await page.route("**/api/assistant/message", async (route) => {
  aiCalls++;
  const body = route.request().postDataJSON();
  await route.fulfill({
    json: {
      reply: "Review this task proposal before saving.",
      proposal: {
        id: body.requestId,
        workspaceId: "hamid-personal",
        action: {
          type: "create_task",
          fields: {
            title: "Phase 02 acceptance task",
            description: "Approve explicitly.",
            due: body.context.today,
            priority: "Medium",
            projectId: body.context.projects[0].id,
          },
        },
      },
      model: "test-model",
      tokens: 42,
    },
  });
});
await page.goto("http://127.0.0.1:3001");
await page.locator(".briefing-panel").waitFor();
assert.equal(aiCalls, 0, "startup must use zero Gemini calls");
await page.locator(".weather-rainy").waitFor();
const snapshot = await page.evaluate(() =>
  JSON.parse(localStorage.getItem("hamid-os.workspace.v1")).tasks.map((t) => [
    t.id,
    t.due,
  ]),
);
await page
  .locator(".briefing-panel")
  .getByRole("button", { name: /Snooze/ })
  .first()
  .click();
assert.deepEqual(
  await page.evaluate(() =>
    JSON.parse(localStorage.getItem("hamid-os.workspace.v1")).tasks.map((t) => [
      t.id,
      t.due,
    ]),
  ),
  snapshot,
  "snooze must not reschedule tasks",
);
await page
  .getByRole("button", { name: "Dismiss daily briefing", exact: true })
  .click();
await page.getByRole("button", { name: "Islamabad weather details" }).click();
await page.getByRole("dialog", { name: "Islamabad weather" }).waitFor();
assert.match(await page.locator(".weather-grid").innerText(), /Humidity/);
await page.getByRole("button", { name: "Close weather details" }).click();
await page.locator(".voice-trigger").click();
await page.getByRole("button", { name: "Start microphone" }).click();
await page.waitForFunction(
  () =>
    document.querySelector("#voice-transcript")?.value === "Agla kaam kya hai?",
);
await page.getByRole("button", { name: "Send voice command" }).click();
await page.locator(".voice-response").waitFor();
assert.match(await page.locator(".voice-response").innerText(), /Next:/);
assert.equal(aiCalls, 0, "simple Roman Urdu commands stay local");
await page.waitForFunction(
  () => document.querySelector(".voice-orb")?.dataset.state === "speaking",
);
await page.getByRole("button", { name: "Pause speech", exact: true }).click();
await page.waitForFunction(
  () => document.querySelector(".voice-orb")?.dataset.state === "paused",
);
await page.getByRole("button", { name: "Resume", exact: true }).click();
await page.getByRole("button", { name: "Cancel", exact: true }).click();
await page.evaluate(() => {
  window.__speech.mode = "denied";
});
await page.getByRole("button", { name: "Start microphone" }).click();
await page
  .getByRole("status")
  .filter({ hasText: /Microphone permission was denied/ })
  .waitFor();
await page
  .getByLabel("Voice transcript or typed command")
  .fill("What time is it?");
await page.getByRole("button", { name: "Send voice command" }).click();
await page
  .locator(".voice-response")
  .filter({ hasText: /Islamabad time/ })
  .waitFor();
await page.getByRole("button", { name: "Close voice assistant" }).click();
assert.ok(
  await page.evaluate(() => window.__speech.aborts > 0),
  "recognition must abort on cancellation",
);
await page.getByRole("link", { name: "AI Assistant", exact: true }).click();
const count = await page.evaluate(
  () => JSON.parse(localStorage.getItem("hamid-os.workspace.v1")).tasks.length,
);
await page
  .getByLabel("Message HAMID AI")
  .fill("Create a task to review the launch today");
await page.getByRole("button", { name: "Send message", exact: true }).click();
await page.locator(".action-proposal").waitFor();
assert.equal(
  await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("hamid-os.workspace.v1")).tasks.length,
  ),
  count,
);
await page.getByRole("button", { name: "Edit first", exact: true }).click();
await page
  .getByLabel("Task title", { exact: true })
  .fill("Edited phase 02 task");
await page.getByRole("button", { name: "Approve", exact: true }).click();
await page
  .getByText("Approved & saved locally", { exact: true })
  .first()
  .waitFor();
assert.equal(
  await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("hamid-os.workspace.v1")).tasks.length,
  ),
  count + 1,
);
await page.getByRole("link", { name: "Overview", exact: true }).click();
assert.equal(
  await page.locator(".briefing-panel").count(),
  0,
  "briefing cannot repeat on internal navigation",
);
const callsBefore = weatherCalls;
await page.getByRole("link", { name: "Settings", exact: true }).click();
await page.getByLabel("Fixed atmosphere", { exact: false }).check();
await page.getByLabel("Weather", { exact: true }).selectOption("cloudy");
await page.locator(".weather-rainy").waitFor();
await page.getByLabel("Fixed atmosphere", { exact: false }).uncheck();
await page.locator(".weather-cloudy").waitFor();
await page.getByLabel("Weather", { exact: true }).selectOption("live");
assert.equal(
  weatherCalls,
  callsBefore,
  "internal navigation and preferences reuse weather",
);
await page.getByRole("link", { name: "Overview", exact: true }).click();
for (const [width, height] of [
  [1440, 900],
  [1366, 768],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [360, 800],
]) {
  await page.setViewportSize({ width, height });
  assert.equal(
    await page.locator("body").evaluate((e) => e.scrollWidth > innerWidth),
    false,
    `overflow ${width}`,
  );
  await page.getByRole("button", { name: "Islamabad weather details" }).click();
  await page.getByRole("dialog", { name: "Islamabad weather" }).waitFor();
  assert.equal(
    await page.locator("body").evaluate((e) => e.scrollWidth > innerWidth),
    false,
    `weather overflow ${width}`,
  );
  await page.screenshot({
    path: `artifacts/phase02-weather-${width}.png`,
    fullPage: false,
  });
  await page.getByRole("button", { name: "Close weather details" }).click();
  await page.locator(".voice-trigger").click();
  await page.screenshot({
    path: `artifacts/phase02-voice-${width}.png`,
    fullPage: false,
  });
  await page.getByRole("button", { name: "Close voice assistant" }).click();
}
weatherFailure = true;
await page.evaluate(() => {
  const w = JSON.parse(localStorage.getItem("hamid-os.weather.v2"));
  w.fetchedAt = new Date(Date.now() - 2 * 3600000).toISOString();
  localStorage.setItem("hamid-os.weather.v2", JSON.stringify(w));
});
await page.reload();
await page
  .locator(".weather-status")
  .filter({ hasText: "Stale weather" })
  .waitFor();
await page.getByRole("button", { name: "Islamabad weather details" }).click();
await page
  .getByRole("status")
  .filter({ hasText: /quota is exhausted/ })
  .waitFor();
assert.ok(
  (await page.locator(".weather-temperature").innerText()).includes("12°C"),
);
await page.getByRole("button", { name: "Close weather details" }).click();
await page.evaluate(() => {
  delete window.SpeechRecognition;
  delete window.webkitSpeechRecognition;
});
// A fresh page feature-detects unsupported recognition; no microphone is requested automatically.
const fallback = await browser.newPage({
  viewport: { width: 390, height: 844 },
  reducedMotion: "reduce",
});
await fallback.addInitScript(() => {
  Object.defineProperty(window, "SpeechRecognition", { value: undefined });
  Object.defineProperty(window, "webkitSpeechRecognition", {
    value: undefined,
  });
});
await fallback.goto("http://127.0.0.1:3001");
await fallback.locator(".dashboard").waitFor();
await fallback.locator(".voice-trigger").click();
await fallback
  .getByText(
    "Speech recognition is unavailable in this browser. Typed commands work below.",
  )
  .waitFor();
await fallback.getByRole("button", { name: "Close voice assistant" }).click();
assert.deepEqual(errors, []);
console.log(
  "PASS: zero startup AI, local voice commands, transcript editing, speech events, denial/unsupported fallbacks, cancellation, explicit action approval/editing, reminder snooze, weather caching/stale fallback, fixed atmosphere, and 6 viewport checks. Speech APIs were simulated; physical microphone/audio was not tested.",
);
await browser.close();
