import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { POST } from "../src/app/api/assistant/message/route";
import {
  assistantInput,
  validateServerAction,
} from "../src/lib/assistant-server";
import { assistantContext } from "../src/lib/intelligence";
import { createSeed } from "../src/data/seed";
test("assistant endpoint validates scope, proposals, provider errors and blocks malformed output without mutation", async () => {
  const now = new Date(),
    context = assistantInput.shape.context.parse(
      assistantContext(createSeed(now), now, "Plan my day", null),
    );
  assert.throws(() =>
    assistantInput.parse({
      requestId: crypto.randomUUID(),
      message: "x",
      context: { ...context, workspaceId: "foreign" },
    }),
  );
  assert.throws(() =>
    validateServerAction({ type: "complete_task", taskId: "missing" }, context),
  );
  assert.throws(() =>
    validateServerAction(
      { type: "open_project", projectId: "missing" },
      context,
    ),
  );
  const originalFetch = globalThis.fetch,
    originalKey = process.env.GEMINI_API_KEY,
    originalModel = process.env.GEMINI_MODEL,
    originalBudget = process.env.AI_DAILY_TOKEN_BUDGET;
  process.env.AI_DAILY_TOKEN_BUDGET = "100000";
  process.env.GEMINI_API_KEY = "test-only";
  process.env.GEMINI_MODEL = "test-model";
  const request = (message: string) =>
    new NextRequest("http://localhost:3001/api/assistant/message", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3001",
        origin: "http://127.0.0.1:3001",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        requestId: crypto.randomUUID(),
        message,
        context,
      }),
    });
  try {
    globalThis.fetch = async () =>
      Response.json({ error: { code: 429 } }, { status: 429 });
    const quota = await POST(request("Quota case"));
    assert.equal(quota.status, 429);
    assert.match((await quota.json()).error, /quota/);
    globalThis.fetch = async () =>
      Response.json({
        usageMetadata: { totalTokenCount: 120 },
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    reply: "Invalid target.",
                    action: { type: "complete_task", taskId: "not-authorized" },
                  }),
                },
              ],
            },
          },
        ],
      });
    const invalid = await POST(request("Invalid target case"));
    assert.equal(invalid.status, 502);
    assert.match((await invalid.json()).error, /invalid/);
    globalThis.fetch = async () =>
      Response.json({
        usageMetadata: { totalTokenCount: 100 },
        candidates: [{ content: { parts: [{ text: "not JSON" }] } }],
      });
    const malformed = await POST(request("Malformed case"));
    assert.equal(malformed.status, 502);
    assert.match((await malformed.json()).error, /invalid response/);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
    if (originalModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = originalModel;
    if (originalBudget === undefined) delete process.env.AI_DAILY_TOKEN_BUDGET;
    else process.env.AI_DAILY_TOKEN_BUDGET = originalBudget;
  }
});
