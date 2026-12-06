// UI failure/CRUD coverage with in-memory HTTP fixtures. Real Auth; no hosted record writes.
import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const base = process.env.HAMID_BASE_URL ?? "http://127.0.0.1:3001";
const privateFile = await readFile(".hamid-founder-login.txt", "utf8");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
const page = await context.newPage(),
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  const login = await context.request.post(base + "/api/auth/login", {
    headers: { origin: base },
    data: {
      email: privateFile.match(/^Email: (.+)$/m)[1],
      password: privateFile.match(/^Password: (.+)$/m)[1],
    },
  });
  assert.equal(login.status(), 200);
  const actual = await (
    await context.request.get(base + "/api/workspace")
  ).json();
  let state = {
      ...actual,
      revision: 0,
      tasks: [],
      projects: [],
      goals: [],
      sessions: [],
      activity: [],
    },
    fail = 0;
  const operations = [];
  await page.route("**/api/workspace", async (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({ json: state });
    const p = route.request().postDataJSON();
    operations.push(p.operation);
    if (fail) {
      const status = fail;
      fail = 0;
      return route.fulfill({
        status,
        json: {
          error:
            status === 409
              ? "Changed on another device. Your draft has been kept."
              : "Database unavailable. Your draft has been kept.",
        },
      });
    }
    for (const kind of ["projects", "tasks", "goals"]) {
      const group = p.changes[kind];
      if (!group) continue;
      for (const { record } of group.upsert) {
        const row = {
          ...record,
          workspaceId: actual.identity.workspaceId,
          ownerId: actual.identity.userId,
          updatedAt: new Date().toISOString(),
        };
        const existing = state[kind].findIndex((r) => r.id === row.id);
        if (existing < 0) state[kind].push(row);
        else state[kind][existing] = row;
      }
      const removed = new Set(group.delete.map((r) => r.id));
      state[kind] = state[kind].filter((r) => !removed.has(r.id));
    }
    if (p.changes.preferences)
      state.preferences = { ...state.preferences, ...p.changes.preferences };
    state = {
      ...state,
      revision: state.revision + 1,
      serverNow: new Date().toISOString(),
    };
    return route.fulfill({ json: state });
  });
  await page.route("**/api/focus", async (route) => {
    const p = route.request().postDataJSON();
    if (p.action === "start")
      state.sessions = [
        {
          id: crypto.randomUUID(),
          date: "2026-12-06",
          minutes: 0,
          durationSeconds: 0,
          daySeconds: {},
          plannedSeconds: p.planned,
          status: "running",
          runningSince: new Date().toISOString(),
          leaseExpiresAt: new Date(Date.now() + 120000).toISOString(),
        },
      ];
    else
      state.sessions = state.sessions.map((s) => ({
        ...s,
        status:
          p.action === "pause"
            ? "paused"
            : p.action === "resume"
              ? "running"
              : "stopped",
        minutes: 7 / 60,
        durationSeconds: 7,
        daySeconds: { "2026-12-06": 7 },
        runningSince:
          p.action === "resume" ? new Date().toISOString() : undefined,
      }));
    state = {
      ...state,
      revision: state.revision + 1,
      serverNow: new Date().toISOString(),
    };
    return route.fulfill({ json: state });
  });
  await page.goto(base + "/tasks");
  await page.getByRole("button", { name: "New task", exact: true }).click();
  const drawer = page.getByRole("dialog");
  await drawer
    .getByLabel("Task name", { exact: true })
    .fill("Browser fixture task");
  await drawer
    .getByRole("combobox", { name: /^Priority/ })
    .selectOption("Urgent");
  await drawer.getByLabel("Due date", { exact: true }).fill("");
  await drawer.getByLabel("New checklist step").fill("First meaningful step");
  await drawer.getByRole("button", { name: "Add checklist step" }).click();
  fail = 503;
  await drawer
    .getByRole("button", { name: "Create task", exact: true })
    .click();
  await drawer.getByRole("alert").waitFor();
  assert.equal(
    await drawer.getByLabel("Task name", { exact: true }).inputValue(),
    "Browser fixture task",
  );
  assert.equal(state.tasks.length, 0);
  await drawer
    .getByRole("button", { name: "Create task", exact: true })
    .click();
  await drawer.waitFor({ state: "hidden" });
  assert.equal(state.tasks.length, 1);
  assert.equal(
    operations[0],
    operations[1],
    "An uncertain save reuses the operation UUID",
  );
  assert.equal(state.tasks[0].checklist.length, 1);
  assert.equal(state.tasks[0].projectId, "");
  await page.goto(base + "/projects");
  await page.getByRole("button", { name: "New project", exact: true }).click();
  await page
    .getByLabel("Project name", { exact: true })
    .fill("Browser fixture project");
  await page
    .getByRole("button", { name: "Create project", exact: true })
    .click();
  await page.waitForURL(/\/projects\//);
  await page
    .getByLabel("Notes", { exact: true })
    .fill("A draft that survives a conflict");
  fail = 409;
  await page.getByRole("button", { name: "Save project", exact: true }).click();
  await page.locator(".auth-message[role=alert]").waitFor();
  assert.equal(
    await page.getByLabel("Notes", { exact: true }).inputValue(),
    "A draft that survives a conflict",
  );
  await page.getByRole("button", { name: "Save project", exact: true }).click();
  await page.getByText("All changes saved", { exact: true }).waitFor();
  assert.equal(state.projects[0].notes, "A draft that survives a conflict");
  await page.goto(base + "/goals");
  await page.getByRole("button", { name: "New goal", exact: true }).click();
  await page
    .getByLabel("Goal name", { exact: true })
    .fill("Browser fixture goal");
  await page.getByLabel("Target", { exact: true }).fill("4");
  await page.getByRole("button", { name: "Save goal", exact: true }).click();
  await page
    .getByRole("heading", { name: "Browser fixture goal", exact: true })
    .waitFor();
  assert.equal(state.goals.length, 1);
  await page
    .getByRole("button", { name: "Start focus session", exact: true })
    .click({ force: true });
  await page.getByRole("button", { name: "Begin focus", exact: true }).click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: "Resume", exact: true }).waitFor();
  assert.equal(state.sessions[0].status, "paused");
  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await page
    .getByRole("button", { name: "Begin focus", exact: true })
    .waitFor();
  assert.equal(state.sessions[0].status, "stopped");
  assert.deepEqual(errors, []);
  console.log(
    "Cloud UI fixtures passed: task save failure and retry, UUID reuse, optional project/date, checklist, project creation and conflict draft, goal creation, focus transitions. No hosted records written.",
  );
} finally {
  await browser.close();
}
