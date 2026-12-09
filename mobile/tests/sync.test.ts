import test from "node:test";
import assert from "node:assert/strict";
import { emptyWorkspace } from "../../src/lib/workspace-defaults";
import type { Task, WorkspaceData } from "../../src/lib/domain";
import {
  eligibleOfflineTask,
  cacheSnapshot,
  canRebase,
  overlayPending,
  type QueuedMutation,
} from "../src/services/sync/queue";
import { homeMetrics, greeting, localDay } from "../src/lib/home-metrics";
const uid = "00000000-0000-4000-8000-000000000001",
  workspace = "00000000-0000-4000-8000-000000000002";
function fixture() {
  const data = emptyWorkspace();
  data.identity = {
    userId: uid,
    workspaceId: workspace,
    displayName: "Hamid",
    workspaceName: "Private",
    email: "fixture@example.invalid",
    role: "founder",
    timezone: "Asia/Karachi",
  };
  data.revision = 2;
  const task: Task = {
    id: crypto.randomUUID(),
    workspaceId: workspace,
    ownerId: uid,
    visibility: "personal",
    title: "Real task",
    description: "",
    projectId: "",
    status: "To do",
    priority: "High",
    due: "2026-12-09",
    minutes: 30,
    tags: [],
    category: "Planning",
    checklist: [],
    repeat: "Never",
    updatedAt: "2026-12-09T00:00:00Z",
  };
  data.tasks = [task];
  return { data, task };
}
test("offline edits stay within the account and preserve newer server versions", () => {
  const { data, task } = fixture();
  assert.equal(eligibleOfflineTask(task, data), true);
  for (const patch of [
    { assigneeId: crypto.randomUUID() },
    { ownerId: crypto.randomUUID() },
    { visibility: "workspace" as const },
    { recurrenceRuleId: crypto.randomUUID() },
  ])
    assert.equal(eligibleOfflineTask({ ...task, ...patch }, data), false);
  const operation: QueuedMutation = {
    id: crypto.randomUUID(),
    userId: uid,
    workspaceId: workspace,
    revision: 2,
    state: "pending",
    createdAt: "2026-12-09T01:00:00Z",
    changes: {
      tasks: {
        upsert: [
          {
            record: { ...task, status: "Done" },
            expectedUpdatedAt: task.updatedAt,
          },
        ],
        delete: [],
      },
    },
  };
  assert.equal(canRebase(operation, data), true);
  assert.equal(
    canRebase(operation, {
      ...data,
      tasks: [{ ...task, updatedAt: "2026-12-09T00:01:00Z" }],
    }),
    false,
  );
  assert.equal(
    canRebase({ ...operation, userId: crypto.randomUUID() }, data),
    false,
  );
  assert.equal(overlayPending(data, [operation]).tasks[0].status, "Done");
  assert.equal(
    overlayPending(data, [{ ...operation, state: "conflict" }]).tasks[0].status,
    "To do",
  );
  assert.equal(
    overlayPending(data, [{ ...operation, userId: crypto.randomUUID() }])
      .tasks[0].status,
    "To do",
  );
});
test("personal cache excludes client/team records and all sensitive activity/notifications", () => {
  const { data, task } = fixture(),
    client = crypto.randomUUID(),
    project = crypto.randomUUID();
  data.projects = [
    {
      id: project,
      workspaceId: workspace,
      name: "Private client",
      description: "",
      category: "Client work",
      kind: "client",
      clientId: client,
      status: "Active",
      start: "",
      target: "",
      notes: "",
      milestones: [],
    },
  ];
  data.tasks.push({ ...task, id: crypto.randomUUID(), projectId: project });
  data.activity = [
    {
      id: crypto.randomUUID(),
      kind: "project",
      at: "2026-12-09T00:00:00Z",
      text: "Private cash",
    },
  ];
  const cached = cacheSnapshot(data);
  assert.equal(cached.tasks.length, 1);
  assert.equal(cached.projects.length, 0);
  assert.deepEqual(cached.activity, []);
});
test("home numbers match web task/project definitions and avoid fabricated plan curves", () => {
  const { data, task } = fixture();
  const metrics = homeMetrics(data, new Date("2026-12-09T05:00:00Z"));
  assert.equal(metrics.total, 1);
  assert.equal(metrics.done, 0);
  assert.equal(metrics.percent, 0);
  assert.equal(metrics.blocks, 0);
  assert.equal(metrics.hasPlan, false);
  assert.ok(metrics.checkpoints.every((p) => p.y === 0));
  assert.equal(
    homeMetrics(
      { ...data, tasks: [{ ...task, status: "Done" }] },
      new Date("2026-12-09T05:00:00Z"),
    ).percent,
    100,
  );
  assert.equal(
    homeMetrics({ ...data, tasks: [] }, new Date("2026-12-09T05:00:00Z"))
      .percent,
    0,
  );
  assert.equal(greeting(new Date("2026-12-09T05:00:00Z")), "Good morning");
  assert.equal(localDay(new Date("2026-12-09T20:00:00Z")), "2026-12-10");
});
