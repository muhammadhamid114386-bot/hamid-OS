// One bounded live business reasoning request; no proposal is approved.
import { request } from "@playwright/test";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const base = process.env.HAMID_BASE_URL ?? "http://127.0.0.1:3002",
  credentials = await readFile(".hamid-founder-login.txt", "utf8"),
  client = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: { origin: base },
    timeout: 60000,
  });
try {
  const login = await client.post("/api/auth/login", {
    data: {
      email: credentials.match(/^Email: (.+)$/m)[1],
      password: credentials.match(/^Password: (.+)$/m)[1],
    },
  });
  assert.equal(login.status(), 200);
  const before = await (
      await client.get("/api/business?resource=profiles")
    ).json(),
    workspace = await (await client.get("/api/workspace")).json();
  const response = await client.post("/api/assistant/message", {
      data: {
        requestId: crypto.randomUUID(),
        message:
          "Help me plan the first genuine steps for my business workspace. Use actual records only and do not change anything.",
        history: [],
        detailed: false,
        context: {
          workspaceId: workspace.identity.workspaceId,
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
    }),
    answer = await response.json();
  assert.equal(response.status(), 200, answer.error);
  assert.ok(answer.model);
  assert.ok(answer.reply);
  assert.ok(!answer.local);
  assert.equal(
    (await (await client.get("/api/business?resource=profiles")).json())
      .revision,
    before.revision,
  );
  await mkdir("artifacts", { recursive: true });
  await writeFile(
    "artifacts/phase05-ai-live-result.json",
    JSON.stringify(
      {
        base,
        model: answer.model,
        reply: answer.reply,
        proposal: answer.proposal ?? null,
        tokens: answer.tokens,
        usage: answer.providerUsage,
      },
      null,
      2,
    ),
  );
  console.log(
    "Business Gemini verified: " +
      answer.model +
      ", " +
      answer.tokens +
      " provider-reported tokens, no mutation approved.",
  );
} finally {
  await client.post("/api/auth/logout", { data: {} });
  await client.dispose();
}
