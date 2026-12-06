// Real founder Auth + ElevenLabs MP3 + Google ASR + browser playback/cancel.
// No task records or preferences are written. A few short speech requests are consumed.
import { chromium } from "@playwright/test";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const base = process.env.HAMID_BASE_URL ?? "http://127.0.0.1:3001";
const credentials = await readFile(".hamid-founder-login.txt", "utf8");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1366, height: 768 },
  reducedMotion: "reduce",
});
const page = await context.newPage(),
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  const auth = await context.request.post(base + "/api/auth/login", {
    headers: { origin: base },
    data: {
      email: credentials.match(/^Email: (.+)$/m)[1],
      password: credentials.match(/^Password: (.+)$/m)[1],
    },
  });
  assert.equal(auth.status(), 200);
  const status = await (
    await context.request.get(base + "/api/speech/status")
  ).json();
  assert.equal(status.ready, true);
  assert.equal(status.voice.provider, "elevenlabs");
  assert.equal(status.voice.name, "Will");
  const payload = {
    requestId: crypto.randomUUID(),
    language: "en-PK",
    text: "Aaj hum aik waqt mein aik kaam par focus karein ge. Aap ka agla task tayyar hai.",
  };
  const response = await context.request.post(base + "/api/speech/synthesize", {
    headers: { origin: base },
    data: payload,
    timeout: 45000,
  });
  assert.equal(
    response.status(),
    200,
    response.ok() ? undefined : await response.text(),
  );
  assert.equal(response.headers()["content-type"], "audio/mpeg");
  assert.equal(response.headers()["x-speech-language"], "ur");
  assert.match(response.headers()["x-speech-source"], /^elevenlabs/);
  const audio = await response.body();
  assert.ok(audio.length > 1000);
  await mkdir("artifacts", { recursive: true });
  await writeFile("artifacts/elevenlabs-roman-urdu.mp3", audio);
  const repeat = await context.request.post(base + "/api/speech/synthesize", {
    headers: { origin: base },
    data: payload,
  });
  assert.equal(repeat.status(), 200);
  assert.equal(repeat.headers()["x-speech-source"], "elevenlabs-cache");
  const asr = await context.request.post(base + "/api/speech/transcribe", {
    headers: { origin: base },
    multipart: {
      requestId: crypto.randomUUID(),
      language: "ur-PK",
      audio: { name: "roman-urdu.mp3", mimeType: "audio/mpeg", buffer: audio },
    },
    timeout: 45000,
  });
  const transcript = await asr.json();
  assert.equal(asr.status(), 200);
  assert.match(transcript.text, /focus|فوکس|فوکَس|फोकस/i);
  console.log(
    "Roman Urdu generation, Urdu language hint, MP3, cached replay and real Google transcription passed.",
  );
  await page.route("**/api/workspace", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const source = await route.fetch();
    const data = await source.json();
    data.preferences = {
      ...data.preferences,
      voiceGreeting: false,
      speakBriefing: false,
    };
    return route.fulfill({ response: source, json: data });
  });
  await page.addInitScript(() => {
    window.__voiceCheck = { decoded: [], started: 0 };
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = async function (...args) {
      const value = await decode.apply(this, args);
      window.__voiceCheck.decoded.push(value.duration);
      return value;
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.__voiceCheck.started++;
      return start.apply(this, args);
    };
  });
  // A first click must await readiness instead of silently selecting browser voice.
  await page.route("**/api/speech/status", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto(base);
  await page
    .getByRole("heading", { name: /Good / })
    .waitFor({ timeout: 45000 });
  const decoded = await page.evaluate(
    async (bytes) => {
      const ctx = new AudioContext();
      try {
        return (await ctx.decodeAudioData(new Uint8Array(bytes).buffer))
          .duration;
      } finally {
        await ctx.close();
      }
    },
    [...audio],
  );
  assert.ok(decoded > 1);
  await page
    .getByRole("button", { name: "Voice controls and typing", exact: true })
    .click();
  await page.getByLabel("Type to HAMID Voice").fill("waqt kya hai");
  const speechResponse = page.waitForResponse(
    (r) => r.url().endsWith("/api/speech/synthesize"),
    { timeout: 45000 },
  );
  await page
    .getByRole("button", { name: "Send voice command", exact: true })
    .click();
  const spoken = await speechResponse;
  assert.equal(spoken.status(), 200);
  assert.match(spoken.headers()["x-speech-source"], /^elevenlabs/);
  await page.locator(".voice-dock.state-speaking").waitFor({ timeout: 45000 });
  assert.match(
    await page.locator(".voice-dock-actions").innerText(),
    /Will.*ElevenLabs/,
  );
  assert.ok((await page.evaluate(() => window.__voiceCheck.started)) > 0);
  await page.screenshot({ path: "artifacts/elevenlabs-speaking.png" });
  await page
    .getByRole("button", { name: "End voice session", exact: true })
    .click();
  await page.locator(".voice-dock.state-idle").waitFor();
  assert.equal(await page.locator(".reference-dashboard").count(), 1);
  assert.deepEqual(errors, []);
  console.log(
    "Browser passed: real MP3 decoding, speaking animation, Will/ElevenLabs source label, playback start and Stop. Dashboard stays visible. Physical speaker quality is not an automated assertion.",
  );
} finally {
  await context.request.post(base + "/api/auth/logout", {
    headers: { origin: base },
  });
  await browser.close();
}
