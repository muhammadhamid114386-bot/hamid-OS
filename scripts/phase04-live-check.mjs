// Read-only application checks; one bounded Gemini planning request. Never approves mutations.
import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const base = process.env.HAMID_BASE_URL ?? "http://127.0.0.1:3002",
  file = await readFile(".hamid-founder-login.txt", "utf8"),
  browser = await chromium.launch({ channel: "chrome", headless: true }),
  context = await browser.newContext();
try {
  const login = await context.request.post(base + "/api/auth/login", {
    headers: { origin: base },
    data: {
      email: file.match(/^Email: (.+)$/m)[1],
      password: file.match(/^Password: (.+)$/m)[1],
    },
  });
  assert.equal(login.status(), 200);
  const before = await (
    await context.request.get(base + "/api/workspace")
  ).json();
  assert.ok(before.intelligence);
  assert.ok(Array.isArray(before.intelligence.rules));
  for (const feature of [
    "recurrence",
    "planner",
    "notifications",
    "workflows",
    "reflection",
  ]) {
    const response = await context.request.post(
      base + "/api/intelligence/" + feature,
      {
        headers: { origin: base },
        data: {
          revision: before.revision,
          operation: crypto.randomUUID(),
          command: { action: "arbitrary_sql", query: "forbidden" },
        },
      },
    );
    assert.equal(
      response.status(),
      422,
      feature + " rejects unsupported commands",
    );
  }
  const now = new Date(),
    date = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Karachi",
    }).format(now),
    message =
      "Organize my remaining ready tasks for tomorrow within 45 minutes. Respect locked time and working days. Return a plan_day proposal with the correct date and availableMinutes 45; if there are no ready tasks, explain that honestly. Do not create tasks or invent details.";
  const input = {
    requestId: crypto.randomUUID(),
    message,
    context: {
      workspaceId: before.identity.workspaceId,
      today: date,
      timezone: "Asia/Karachi",
      summary: { dueToday: 0, completedToday: 0, overdue: 0 },
      tasks: [],
      projects: [],
      weather: null,
    },
    history: [],
    detailed: false,
  };
  const response = await context.request.post(base + "/api/assistant/message", {
      headers: { origin: base },
      data: input,
      timeout: 45000,
    }),
    answer = await response.json();
  assert.equal(
    response.status(),
    200,
    answer.error ?? "Live Gemini request must succeed",
  );
  assert.ok(answer.reply);
  if (answer.proposal) {
    assert.equal(answer.proposal.action.type, "plan_day");
    assert.equal(answer.proposal.action.availableMinutes, 45);
    assert.ok(answer.proposal.plan);
    assert.ok(answer.proposal.plan.used <= 45);
    assert.equal(answer.proposal.workspaceId, before.identity.workspaceId);
  }
  const replay = await context.request.post(base + "/api/assistant/message", {
      headers: { origin: base },
      data: { ...input, requestId: crypto.randomUUID() },
      timeout: 45000,
    }),
    cached = await replay.json();
  assert.equal(replay.status(), 200);
  assert.equal(cached.cached, true);
  const after = await (
    await context.request.get(base + "/api/workspace")
  ).json();
  assert.deepEqual(
    after.tasks.map((t) => [t.id, t.title, t.status, t.due]),
    before.tasks.map((t) => [t.id, t.title, t.status, t.due]),
  );
  assert.equal(
    after.intelligence.plans.length,
    before.intelligence.plans.length,
  );
  console.log(
    JSON.stringify({
      result: "Live checks passed; no business mutation",
      gemini: answer.model,
      proposal: answer.proposal?.action.type ?? "honest reply",
      cacheReplay: true,
      tasksPreserved: after.tasks.length,
    }),
  );
} finally {
  await browser.close();
}
