import test from "node:test";
import assert from "node:assert/strict";
import {
  pcmToWav,
  speechTextSchema,
  synthesize,
  transcribe,
} from "../src/lib/google-speech";
import { aiLimits } from "../src/lib/ai-budget";
test("Google speech validates bounded input and wraps raw PCM only when needed", async () => {
  assert.throws(() =>
    speechTextSchema.parse({
      requestId: crypto.randomUUID(),
      text: "x".repeat(1201),
    }),
  );
  const wav = pcmToWav(Buffer.alloc(480));
  assert.equal(wav.subarray(0, 4).toString(), "RIFF");
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wav.readUInt32LE(40), 480);
  const original = globalThis.fetch,
    key = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-only";
  try {
    globalThis.fetch = async () =>
      Response.json({
        candidates: [
          {
            content: {
              parts: [
                {
                  inlineData: {
                    mimeType: "audio/wav",
                    data: wav.toString("base64"),
                  },
                },
              ],
            },
          },
        ],
        usageMetadata: { totalTokenCount: 20 },
      });
    const result = await synthesize("Good morning, Hamid.");
    assert.deepEqual(result.audio, wav);
    assert.equal(result.usage?.totalTokenCount, 20);
    await assert.rejects(
      transcribe(Buffer.alloc(500), "video/mp4", "en-PK"),
      /supported/,
    );
    await assert.rejects(
      transcribe(Buffer.alloc(1300000), "audio/webm", "en-PK"),
      /short/,
    );
    globalThis.fetch = async () =>
      Response.json({
        candidates: [
          { content: { parts: [{ text: "Good morning, Hamid." }] } },
        ],
        usageMetadata: { totalTokenCount: 30 },
      });
    assert.equal(
      (await transcribe(wav, "audio/wav", "en-PK")).text,
      "Good morning, Hamid.",
    );
    globalThis.fetch = async () =>
      Response.json({ error: { message: "quota" } }, { status: 429 });
    await assert.rejects(synthesize("hello"), /quota/);
    globalThis.fetch = async () => Response.json({ candidates: [] });
    await assert.rejects(synthesize("hello"), /no playable/);
  } finally {
    globalThis.fetch = original;
    if (key === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = key;
  }
});
test("speech has its own bounded daily allowance and cannot consume ordinary text request caps", () => {
  assert.equal(aiLimits("ai").requests, 8);
  assert.equal(aiLimits("speech").requests, 60);
  assert.equal(aiLimits("speech").tokens, 50000);
});
