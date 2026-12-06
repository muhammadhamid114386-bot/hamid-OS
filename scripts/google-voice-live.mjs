import fs from "node:fs";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
process.loadEnvFile(".env.local");
const base = process.env.VOICE_TEST_BASE ?? "http://127.0.0.1:3001";
const cookie =
  "hamid-access=" +
  createHmac("sha256", process.env.APP_ACCESS_PASSWORD)
    .update("hamid-os-private-workspace-v1")
    .digest("hex");
const headers = { Cookie: cookie, Origin: base };
const status = await fetch(base + "/api/speech/status", { headers });
assert.equal(status.status, 200);
assert.equal((await status.json()).ready, true);
const tts = await fetch(base + "/api/speech/synthesize", {
  method: "POST",
  headers: { ...headers, "Content-Type": "application/json" },
  body: JSON.stringify({
    requestId: crypto.randomUUID(),
    text: "What time is it?",
    language: "en-PK",
  }),
});
if (!tts.ok) throw Error(await tts.text());
const wav = Buffer.from(await tts.arrayBuffer());
assert.equal(wav.subarray(0, 4).toString(), "RIFF");
fs.mkdirSync("artifacts", { recursive: true });
fs.writeFileSync("artifacts/google-voice-command.wav", wav);
const form = new FormData();
form.append("requestId", crypto.randomUUID());
form.append("language", "en-PK");
form.append("audio", new Blob([wav], { type: "audio/wav" }), "command.wav");
const asr = await fetch(base + "/api/speech/transcribe", {
  method: "POST",
  headers,
  body: form,
});
if (!asr.ok) throw Error(await asr.text());
const result = await asr.json();
assert.match(result.text.toLowerCase(), /what time is it/);
const again = await fetch(base + "/api/speech/synthesize", {
  method: "POST",
  headers: { ...headers, "Content-Type": "application/json" },
  body: JSON.stringify({
    requestId: crypto.randomUUID(),
    text: "What time is it?",
    language: "en-PK",
  }),
});
assert.equal(again.status, 200);
assert.equal(again.headers.get("x-speech-source"), "google-cache");
console.log(
  "PASS: protected Google TTS returned playable WAV, Google ASR transcribed its words, persistent Redis budget allowed requests, repeated speech reused cached audio. Synthetic audio; no physical mic/speakers claimed.",
);
