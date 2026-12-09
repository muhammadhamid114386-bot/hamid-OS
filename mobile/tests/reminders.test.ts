import test from "node:test";
import assert from "node:assert/strict";
import { emptyWorkspace } from "../../src/lib/workspace-defaults";
import type { Task, WorkspaceData } from "../../src/lib/domain";
import { personalReminders, reminderChanges } from "../src/lib/reminder-plan";
function fixture() {
  const data = emptyWorkspace();
  data.identity = {
    userId: "owner",
    workspaceId: "workspace",
    displayName: "Fixture",
    workspaceName: "Fixture",
    email: "fixture@example.invalid",
    role: "founder",
    timezone: "Asia/Karachi",
  };
  data.preferences.reminders = true;
  const now = Date.parse("2026-12-09T10:00:00Z");
  const task: Task = {
    id: "task",
    ownerId: "owner",
    workspaceId: "workspace",
    visibility: "personal",
    title: "Private",
    description: "",
    projectId: "",
    status: "To do",
    priority: "High",
    category: "Planning",
    due: "2026-12-09",
    dueAt: new Date(now + 45000).toISOString(),
    minutes: 15,
    tags: [],
    checklist: [],
    repeat: "Never",
  };
  data.tasks = [task];
  return { data, task, now };
}
test("routine refresh preserves an imminent reminder instead of cancelling it inside the last minute", () => {
  const { data, now } = fixture();
  const first = personalReminders(data, now);
  assert.equal(first.length, 1);
  assert.deepEqual(
    reminderChanges(first, personalReminders(data, now + 40000), now + 40000),
    { cancel: [], schedule: [] },
  );
  data.tasks[0].status = "Done";
  assert.deepEqual(
    reminderChanges(first, personalReminders(data, now + 40000), now + 40000),
    { cancel: [first[0].identifier], schedule: [] },
  );
});
test("reminders exclude foreign work, move changed deadlines and respect quiet hours/preferences", () => {
  const { data, task, now } = fixture();
  const first = personalReminders(data, now);
  data.tasks = [
    { ...task, dueAt: new Date(now + 90000).toISOString() },
    { ...task, id: "foreign", ownerId: "other" },
  ];
  const next = personalReminders(data, now);
  assert.equal(next.length, 1);
  assert.equal(reminderChanges(first, next, now).schedule.length, 1);
  assert.equal(reminderChanges(first, next, now).cancel.length, 1);
  data.intelligence = {
    notificationSettings: {
      quiet: true,
      quietFrom: "14:00",
      quietUntil: "16:00",
    },
  } as WorkspaceData["intelligence"];
  assert.equal(personalReminders(data, now).length, 0);
  data.intelligence = undefined;
  data.preferences.reminders = false;
  assert.equal(personalReminders(data, now).length, 0);
});

test("an inexact alarm survives a refresh after its deadline without being rescheduled", () => {
  const { data, now } = fixture();
  const first = personalReminders(data, now);
  const afterDeadline = now + 3 * 60000;
  const desired = personalReminders(data, afterDeadline);
  assert.equal(desired.length, 1);
  assert.deepEqual(reminderChanges(first, desired, afterDeadline), {
    cancel: [],
    schedule: [],
  });
  // A delivered or absent alarm is never scheduled a second time in the past.
  assert.deepEqual(reminderChanges([], desired, afterDeadline), {
    cancel: [],
    schedule: [],
  });
  const expired = now + 16 * 60000;
  assert.deepEqual(
    reminderChanges(first, personalReminders(data, expired), expired),
    { cancel: [first[0].identifier], schedule: [] },
  );
});
