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
