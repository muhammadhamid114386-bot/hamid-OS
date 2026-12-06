import test from "node:test";
import assert from "node:assert/strict";
import { createSeed } from "../src/data/seed";
import {
  legacyPreview,
  prepareLegacyImport,
  importId,
} from "../src/lib/legacy-import";
import { focusMinutes, focusMinutesInRange } from "../src/lib/focus-time";
import { safeReturnPath } from "../src/lib/auth-path";
import { workspaceChanges } from "../src/lib/workspace-changes";
import type { FocusSession } from "../src/lib/domain";
test("Legacy preview excludes pristine samples, identifies edited work and maps dependencies consistently", async () => {
  const saved = createSeed(new Date("2026-12-01T10:00:00Z"));
  const clean = legacyPreview(saved);
  assert.ok(clean.rows.every((r) => r.classification === "sample"));
  saved.tasks[0].title = "My edited work";
  saved.tasks.push({
    ...saved.tasks[1],
    id: "legacy-custom-task",
    title: "My own task",
  });
  const p = legacyPreview(saved);
  assert.equal(p.rows.find((r) => r.id === "task-1")?.classification, "edited");
  assert.equal(
    p.rows.find((r) => r.id === "legacy-custom-task")?.classification,
    "created",
  );
  const identity = {
    workspaceId: "11111111-1111-4111-8111-111111111111",
    userId: "22222222-2222-4222-8222-222222222222",
    displayName: "Fixture",
    workspaceName: "Fixture",
    email: "fixture@test.invalid",
    role: "founder" as const,
  };
  const a = await prepareLegacyImport(p.data, ["tasks:task-1"], identity),
    b = await prepareLegacyImport(p.data, ["tasks:task-1"], identity);
  assert.deepEqual(a, b);
  assert.equal(a.projects.length, 1);
  assert.equal(a.mappedTasks.length, 1);
  assert.equal(a.mappedTasks[0].projectId, a.projects[0].id);
  assert.match(a.mappedTasks[0].id, /^[a-f0-9-]{14}5/);
  assert.equal(a.sessions.length, 0);
  assert.notEqual(
    await importId(identity.workspaceId, "task", "same"),
    await importId(identity.workspaceId, "project", "same"),
  );
});
test("Focus analytics split actual seconds by Karachi day and round only the combined display", () => {
  const sessions: FocusSession[] = [
    {
      id: "a",
      date: "2026-12-05",
      minutes: 2,
      durationSeconds: 120,
      daySeconds: { "2026-12-05": 45, "2026-12-06": 75 },
    },
    {
      id: "b",
      date: "2026-12-06",
      minutes: 0.5,
      durationSeconds: 30,
      daySeconds: { "2026-12-06": 30 },
    },
  ];
  assert.equal(focusMinutes(sessions, "2026-12-06"), 1);
  assert.equal(focusMinutes(sessions, "2026-12-05"), 0);
  assert.equal(focusMinutesInRange(sessions, "2026-12-05", "2026-12-06"), 2);
});
test("Auth return paths stay within the app and cloud mutations keep the original edit timestamp", () => {
  for (const value of [
    "https://evil.invalid",
    "//evil.invalid",
    "/\\evil.invalid",
    "/login?next=/",
    "/\n/evil.invalid",
  ])
    assert.equal(safeReturnPath(value), "/");
  assert.equal(safeReturnPath("/tasks?view=board"), "/tasks?view=board");
  const before = createSeed(new Date("2026-12-01T10:00:00Z"));
  before.tasks = [];
  before.projects = [];
  before.goals = [];
  const task = {
    ...createSeed().tasks[0],
    id: crypto.randomUUID(),
    workspaceId: crypto.randomUUID(),
    ownerId: crypto.randomUUID(),
    projectId: "",
    checklist: [],
    updatedAt: "2026-12-06T10:00:00.123456Z",
  };
  before.tasks = [task];
  const after = {
    ...before,
    tasks: [
      { ...task, title: "Edited", updatedAt: "2026-12-06T09:00:00.123456Z" },
    ],
  };
  assert.equal(
    workspaceChanges(before, after).tasks?.upsert[0].expectedUpdatedAt,
    "2026-12-06T09:00:00.123456Z",
  );
});
