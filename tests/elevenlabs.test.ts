import test from "node:test";
import assert from "node:assert/strict";
import {
  speechLanguage,
  synthesizeEleven,
  elevenVoice,
} from "../src/lib/elevenlabs-speech";
import { reserveVoice, settleVoice } from "../src/lib/voice-budget";
test("Roman Urdu receives an Urdu hint while ordinary English and product names retain English", () => {
  for (const text of [
    "Aaj hum aik waqt mein aik kaam par focus karein ge.",
    "Aap ka agla task tayyar hai.",
    "Main theek hoon, mera plan batao.",
    "Shukriya!",
    "آج آپ کا اگلا کام تیار ہے۔",
  ])
    assert.equal(speechLanguage(text, "en-PK"), "ur");
  for (const text of [
    "Good morning, Hamid.",
    "Focus on the main task today.",
    "Go to tasks to update the main task.",
    "Your project is ready for review.",
  ])
    assert.equal(speechLanguage(text, "en-PK"), "en");
  assert.equal(speechLanguage("Hamid", "ur-PK"), "ur");
});
test("ElevenLabs generates bounded MP3 with private credentials and rejects provider errors safely", async () => {
  const old = {
    key: process.env.ELEVENLABS_API_KEY,
    voice: process.env.ELEVENLABS_VOICE_ID,
    model: process.env.ELEVENLABS_MODEL,
  };
  process.env.ELEVENLABS_API_KEY = "test-secret-not-a-real-key";
  delete process.env.ELEVENLABS_VOICE_ID;
  delete process.env.ELEVENLABS_MODEL;
  try {
    const mp3 = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(200)]);
    const request: typeof fetch = async (url, init) => {
      assert.ok(String(url).includes(encodeURIComponent(elevenVoice().id)));
      assert.ok(!String(url).includes("test-secret"));
      assert.equal(
        new Headers(init?.headers).get("xi-api-key"),
        "test-secret-not-a-real-key",
      );
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model_id, "eleven_v3");
      assert.equal(body.language_code, "ur");
      assert.equal(body.voice_settings.stability, 0.5);
      return new Response(mp3, {
        headers: { "Content-Type": "audio/mpeg", "character-cost": "41" },
      });
    };
    const result = await synthesizeEleven(
      "Aaj ka kaam tayyar hai.",
      "ur",
      request,
    );
    assert.deepEqual(result.audio, mp3);
    assert.equal(result.characters, 41);
    await assert.rejects(
      synthesizeEleven("Hello", "en", async () =>
        Response.json(
          { detail: { message: "test-secret-not-a-real-key" } },
          { status: 401 },
        ),
      ),
      (e) =>
        e instanceof Error &&
        !e.message.includes("test-secret") &&
        /credentials/.test(e.message),
    );
    await assert.rejects(
      synthesizeEleven(
        "Hello",
        "en",
        async () => new Response("quota", { status: 429 }),
      ),
      /allowance/,
    );
    await assert.rejects(
      synthesizeEleven(
        "Hello",
        "en",
        async () =>
          new Response("not audio", {
            headers: { "Content-Type": "audio/mpeg" },
          }),
      ),
      /unsupported/,
    );
  } finally {
    for (const [name, value] of Object.entries({
      ELEVENLABS_API_KEY: old.key,
      ELEVENLABS_VOICE_ID: old.voice,
      ELEVENLABS_MODEL: old.model,
    })) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});
test("Voice reservations enforce character and request limits, isolate scopes and settle idempotently", async () => {
  const names = [
      "ELEVENLABS_DAILY_CHARACTER_LIMIT",
      "ELEVENLABS_DAILY_REQUEST_LIMIT",
      "KV_REST_API_URL",
      "KV_REST_API_TOKEN",
      "NODE_ENV",
    ],
    before = Object.fromEntries(names.map((n) => [n, process.env[n]]));
  process.env.ELEVENLABS_DAILY_CHARACTER_LIMIT = "100";
  process.env.ELEVENLABS_DAILY_REQUEST_LIMIT = "2";
  delete process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_TOKEN;
  try {
    const scope = crypto.randomUUID(),
      id = crypto.randomUUID(),
      key = await reserveVoice(id, 80, scope);
    await assert.rejects(reserveVoice(id, 10, scope), /already/);
    await assert.rejects(
      reserveVoice(crypto.randomUUID(), 30, scope),
      /allowance/,
    );
    await settleVoice(key, id, 80, 20, false);
    await settleVoice(key, id, 80, 20, false);
    await reserveVoice(crypto.randomUUID(), 80, scope);
    await assert.rejects(
      reserveVoice(crypto.randomUUID(), 1, scope),
      /allowance/,
    );
    await reserveVoice(crypto.randomUUID(), 100, "another-" + scope);
    const missing = crypto.randomUUID(),
      reserved = await reserveVoice(missing, 80, "unknown-" + scope);
    await settleVoice(reserved, missing, 80, undefined, true);
    await assert.rejects(
      reserveVoice(crypto.randomUUID(), 30, "unknown-" + scope),
      /allowance/,
    );
    Object.assign(process.env, { NODE_ENV: "production" });
    await assert.rejects(
      reserveVoice(crypto.randomUUID(), 10, "production-" + scope),
      /persistent/,
    );
  } finally {
    for (const n of names) {
      if (before[n] === undefined) delete process.env[n];
      else process.env[n] = before[n];
    }
  }
});
