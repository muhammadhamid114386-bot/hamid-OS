import test from "node:test";
import assert from "node:assert/strict";
import {
  reserveBudget,
  settleBudget,
  readUsage,
  cachedAnswer,
  saveAnswer,
} from "../src/lib/ai-budget";
test("server budget reserves atomically, tracks actual usage, caches and blocks production without durable storage", async () => {
  const previous = { ...process.env };
  Object.assign(process.env, {
    NODE_ENV: "development",
    AI_DAILY_REQUEST_LIMIT: "2",
    AI_DAILY_TOKEN_BUDGET: "10000",
  });
  delete process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_TOKEN;
  try {
    await reserveBudget("one", 500, "test-model");
    await assert.rejects(reserveBudget("two", 500, "test-model"), /progress/);
    await settleBudget(
      "one",
      500,
      {
        promptTokenCount: 100,
        candidatesTokenCount: 20,
        thoughtsTokenCount: 0,
        totalTokenCount: 120,
      },
      false,
    );
    await saveAnswer("stable", { reply: "cached" });
    assert.deepEqual(await cachedAnswer("stable"), { reply: "cached" });
    assert.equal((await readUsage()).totalTokens, 120);
    await settleBudget("one", 500, { totalTokenCount: 120 }, false);
    assert.equal(
      (await readUsage()).totalTokens,
      120,
      "settlement must be idempotent",
    );
    await reserveBudget("two", 500, "test-model");
    await settleBudget("two", 500, undefined, true);
    const usage = await readUsage();
    assert.equal(usage.failed, 1);
    assert.equal(usage.unreported, 1);
    assert.equal(usage.reservedTokens, 500);
    assert.equal(usage.cached, 1);
    await assert.rejects(reserveBudget("three", 500, "test-model"), /budget/);
    Object.assign(process.env, { NODE_ENV: "production" });
    await assert.rejects(readUsage(), /persistent/);
  } finally {
    for (const key of Object.keys(process.env))
      if (!(key in previous)) delete process.env[key];
    Object.assign(process.env, previous);
  }
});
test("speech reservations can overlap safely and have a separate finite daily allowance", async () => {
  const previous = { ...process.env };
  Object.assign(process.env, {
    NODE_ENV: "development",
    APP_ACCESS_PASSWORD: "speech-test-scope",
    SPEECH_DAILY_REQUEST_LIMIT: "2",
    SPEECH_DAILY_TOKEN_BUDGET: "5000",
  });
  delete process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_TOKEN;
  try {
    const first = await reserveBudget("speech-a", 2000, "tts", "speech");
    const second = await reserveBudget("speech-b", 2000, "asr", "speech");
    assert.equal(first, second);
    assert.equal((await readUsage("speech")).reservedTokens, 4000);
    assert.equal(
      (await readUsage()).requests,
      0,
      "speech never spends the text AI allowance",
    );
    await assert.rejects(
      reserveBudget("speech-c", 2000, "asr", "speech"),
      /budget/,
    );
    await settleBudget(
      "speech-a",
      2000,
      { totalTokenCount: 120 },
      false,
      first,
    );
    await settleBudget(
      "speech-a",
      2000,
      { totalTokenCount: 120 },
      false,
      first,
    );
    await settleBudget(
      "speech-b",
      2000,
      { totalTokenCount: 80 },
      false,
      second,
    );
    const usage = await readUsage("speech");
    assert.equal(usage.reservedTokens, 0);
    assert.equal(usage.totalTokens, 200);
    await saveAnswer("audio", { audio: "cached" }, "speech");
    assert.equal(await cachedAnswer("audio"), null);
    assert.deepEqual(await cachedAnswer("audio", "speech"), {
      audio: "cached",
    });
  } finally {
    for (const key of Object.keys(process.env))
      if (!(key in previous)) delete process.env[key];
    Object.assign(process.env, previous);
  }
});
