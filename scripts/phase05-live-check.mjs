import { request } from "@playwright/test";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const base = process.env.HAMID_BASE_URL ?? "http://127.0.0.1:3001",
  credentials = await readFile(".hamid-founder-login.txt", "utf8"),
  client = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: { origin: base },
    timeout: 60000,
  });
try {
  const anon = await client.get("/api/business?resource=dashboard");
  assert.equal(anon.status(), 401);
  const login = await client.post("/api/auth/login", {
    data: {
      email: credentials.match(/^Email: (.+)$/m)[1],
      password: credentials.match(/^Password: (.+)$/m)[1],
    },
  });
  assert.equal(login.status(), 200);
  const resources = [
      "dashboard",
      "leads",
      "clients",
      "services",
      "profiles",
      "quotes",
      "invoices",
      "credits",
      "payments",
      "expenses",
      "projects",
      "changes",
      "activity",
      "documents",
      "retainers",
      "revenue",
      "interactions",
    ],
    counts = {};
  for (const resource of resources) {
    const response = await client.get("/api/business?resource=" + resource);
    const result = await response.json();
    assert.equal(
      response.status(),
      200,
      resource + ": " + (result.error ?? ""),
    );
    assert.ok(response.headers()["cache-control"].includes("no-store"));
    assert.ok(Array.isArray(result.rows));
    counts[resource] = result.rows.length;
  }
  const workspace = await (await client.get("/api/workspace")).json();
  const body = {
    requestId: crypto.randomUUID(),
    message: "What is my business outstanding?",
    history: [],
    detailed: false,
    context: {
      workspaceId: workspace.identity.workspaceId,
      today: new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Karachi",
      }).format(new Date()),
      timezone: "Asia/Karachi",
      summary: { dueToday: 0, completedToday: 0, overdue: 0 },
      tasks: [],
      projects: [],
      weather: null,
    },
  };
  const response = await client.post("/api/assistant/message", { data: body }),
    answer = await response.json();
  assert.equal(response.status(), 200, answer.error);
  assert.equal(answer.local, true);
  assert.equal(answer.proposal, null);
  const bad = await client.post("/api/business", {
    data: {
      revision: 0,
      operation: crypto.randomUUID(),
      command: { action: "execute_sql" },
    },
  });
  assert.equal(bad.status(), 422);
  const csrf = await client.post("/api/business", {
    headers: { origin: "https://untrusted.invalid" },
    data: {},
  });
  assert.equal(csrf.status(), 403);
  const file = await client.get(
    "/api/business/files?id=" + crypto.randomUUID(),
  );
  assert.equal(file.status(), 404);
  await client.post("/api/auth/logout", { data: {} });
  assert.equal(
    (await client.get("/api/business?resource=dashboard")).status(),
    401,
  );
  await mkdir("artifacts", { recursive: true });
  await writeFile(
    "artifacts/phase05-live-result.json",
    JSON.stringify(
      {
        base,
        counts,
        checks:
          "owner scoped reads, no-store, local financial query, unsupported commands, CSRF, missing file, logout",
      },
      null,
      2,
    ),
  );
  console.log(
    "Phase05 live checks passed on " +
      base +
      ". Actual reads only; no business fixtures created.",
  );
} finally {
  await client.dispose();
}
