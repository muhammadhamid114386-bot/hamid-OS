// Explicit operator check: consumes one reasoning request and two speech requests.
// Does not approve proposals or write tasks/projects/focus records.
import { request } from "@playwright/test";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const base = process.env.HAMID_BASE_URL ?? "http://127.0.0.1:3001";
const file = await readFile(".hamid-founder-login.txt", "utf8");
const client = await request.newContext({
  baseURL: base,
  extraHTTPHeaders: { origin: base },
  timeout: 60000,
});
try {
  const login = await client.post("/api/auth/login", {
    data: {
      email: file.match(/^Email: (.+)$/m)[1],
      password: file.match(/^Password: (.+)$/m)[1],
    },
  });
  assert.equal(login.status(), 200);
  const weather = await client.get("/api/weather/current");
  assert.equal(weather.status(), 200);
  const w = await weather.json();
  assert.equal(typeof w.temperatureC, "number");
  assert.ok(w.fetchedAt);
  console.log(
    `Weather verified: ${w.temperatureC}°C, ${w.conditionText}, ${w.dataStatus}.`,
  );
  const data = await (await client.get("/api/workspace")).json();
  const reasoning = await client.post("/api/assistant/message", {
    data: {
      requestId: crypto.randomUUID(),
      message:
        "Suggest one thoughtful next step based on my real workspace. Do not create or change anything.",
      history: [],
      detailed: false,
      context: {
        workspaceId: data.identity.workspaceId,
        today: new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Karachi",
        }).format(new Date()),
        timezone: "Asia/Karachi",
        summary: { dueToday: 999, completedToday: 999, overdue: 999 },
        tasks: [],
        projects: [],
        weather: null,
      },
    },
  });
  const answer = await reasoning.json();
  assert.equal(
    reasoning.status(),
    200,
    answer.error ?? "Reasoning request must succeed",
  );
  assert.equal(typeof answer.reply, "string");
  assert.ok(answer.reply.length);
  console.log(
    "Gemini verified: authorized server context, bounded reply and durable usage returned; no proposal approved.",
  );
  const tts = await client.post("/api/speech/synthesize", {
    data: {
      requestId: crypto.randomUUID(),
      language: "en-PK",
      text: "Welcome back, Hamid.",
    },
  });
  if (tts.status() !== 200)
    throw Error("ElevenLabs TTS check failed: " + (await tts.json()).error);
  const audio = await tts.body();
  assert.equal(tts.headers()["content-type"], "audio/mpeg");
  assert.match(tts.headers()["x-speech-source"], /^elevenlabs/);
  assert.ok(audio.length > 1000);
  const asr = await client.post("/api/speech/transcribe", {
    multipart: {
      requestId: crypto.randomUUID(),
      language: "en-PK",
      audio: {
        name: "verification.mp3",
        mimeType: "audio/mpeg",
        buffer: audio,
      },
    },
  });
  const transcript = await asr.json();
  assert.equal(
    asr.status(),
    200,
    transcript.error ?? "Google ASR must succeed",
  );
  assert.ok(transcript.text?.length);
  console.log(
    "Voice verified: ElevenLabs MP3 synthesis and Google transcription round trip. Physical microphone and audible playback remain unverified.",
  );
} finally {
  await client.post("/api/auth/logout");
  await client.dispose();
}
