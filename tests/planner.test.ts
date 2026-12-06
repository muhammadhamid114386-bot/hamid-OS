import test from "node:test";
import assert from "node:assert/strict";
import { emptyWorkspace } from "../src/lib/workspace-defaults";
import {
  buildPlan,
  validatePlan,
  defaultPlanningSettings,
  type PlanBlock,
} from "../src/lib/planner";
import type { Task } from "../src/lib/domain";
import { testDatabase } from "./helpers/database";
const task = (title: string, patch: Partial<Task> = {}): Task => ({
  id: crypto.randomUUID(),
  workspaceId: "w",
  title,
  description: "",
  projectId: "",
  priority: "Medium",
  status: "To do",
  minutes: 30,
  due: "",
  category: "Planning",
  tags: [],
  checklist: [],
  repeat: "Never",
  visibility: "personal",
  ...patch,
});
test("Planner ranks real ready work, exposes assumptions/overflow and leaves due dates unchanged", () => {
  const data = emptyWorkspace();
  data.revision = 4;
  data.preferences.capacity = 1;
  const pinned = task("Pinned", { priority: "Low", minutes: 0 }),
    due = task("Cannot meet deadline", {
      priority: "Urgent",
      dueAt: "2027-01-11T04:05:00Z",
      due: "2027-01-11",
    });
  data.tasks = [
    task("Blocked", { status: "Blocked" }),
    task("Done", { status: "Done" }),
    task("Large", { minutes: 90 }),
    due,
    pinned,
  ];
  data.intelligence = {
    rules: [],
    planningSettings: {
      ...defaultPlanningSettings,
      defaultMinutes: 20,
      focusMinutes: 25,
      breakMinutes: 5,
    },
    traits: { [pinned.id]: { pinned: true, needsReview: false } },
  };
  const before = JSON.stringify(data.tasks),
    now = new Date("2027-01-11T03:00Z"),
    draft = buildPlan(data, "2027-01-11", { now });
  assert.equal(draft.blocks[0].taskId, pinned.id);
  assert.equal(draft.assumptions.length, 1);
  assert.equal(draft.overflow.length, 2);
  assert.equal(draft.used, 20);
  assert.equal(JSON.stringify(data.tasks), before);
  assert.throws(
    () => validatePlan(data, draft.date, draft.blocks, [], false, now),
    /default estimates/,
  );
  assert.equal(
    validatePlan(data, draft.date, draft.blocks, [], true, now).used,
    20,
  );
  assert.ok(
    !draft.blocks.some(
      (b) => data.tasks.find((t) => t.id === b.taskId)?.status === "Blocked",
    ),
  );
});
test("Planner preserves fixed locks, splits focus blocks, supports overnight shifts and rejects overlaps", () => {
  const data = emptyWorkspace();
  data.preferences.workStart = "22:00";
  data.preferences.workEnd = "06:00";
  data.preferences.capacity = 5;
  data.tasks = [
    task("Deep work", {
      minutes: 120,
      category: "Development",
      priority: "High",
    }),
  ];
  const fixed: PlanBlock = {
    id: crypto.randomUUID(),
    kind: "fixed",
    taskId: null,
    title: "Call",
    start: "2027-01-11T18:00:00Z",
    end: "2027-01-11T19:00:00Z",
    locked: true,
  };
  data.intelligence = {
    rules: [],
    planningSettings: { ...defaultPlanningSettings, focusMinutes: 50 },
    plans: [
      {
        id: crypto.randomUUID(),
        date: "2027-01-11",
        revision: 1,
        timezone: "Asia/Karachi",
        blocks: [fixed],
        capacity: 270,
        updatedAt: "",
      },
    ],
  };
  const now = new Date("2027-01-11T10:00Z"),
    draft = buildPlan(data, "2027-01-11", { now });
  assert.equal(draft.blocks.filter((b) => b.kind === "task").length, 3);
  assert.ok(draft.blocks.some((b) => b.kind === "break"));
  assert.ok(draft.blocks.some((b) => b.id === fixed.id));
  assert.equal(
    validatePlan(data, draft.date, draft.blocks, [], true, now).used,
    180,
  );
  assert.throws(
    () =>
      validatePlan(
        data,
        draft.date,
        draft.blocks.filter((b) => b.id !== fixed.id),
        [],
        true,
        now,
      ),
    /Unlock/,
  );
  assert.throws(
    () =>
      validatePlan(
        data,
        draft.date,
        [...draft.blocks, { ...fixed, id: crypto.randomUUID() }],
        [],
        true,
        now,
      ),
    /overlapping/,
  );
  assert.ok(
    buildPlan(data, "2027-01-10", { now }).warnings.some((x) =>
      x.includes("Past"),
    ),
  );
});
test("Approved plans enforce SQL scope, capacity, stale revisions, lock intent and idempotence", async () => {
  const db = await testDatabase(),
    owner = "11111111-1111-4111-8111-111111111111";
  try {
    await db.query(
      "insert into auth.users(id,email) values($1,'owner@test.invalid')",
      [owner],
    );
    const w = (
      await db.query<{ id: string }>(
        "select public.hamid_provision_founder($1,'Owner') id",
        [owner],
      )
    ).rows[0].id;
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      owner,
    ]);
    await db.exec("set role authenticated");
    const taskId = (
      await db.query<{ id: string }>(
        "insert into public.tasks(workspace_id,title,estimated_minutes) values($1,'Planner task',0) returning id",
        [w],
      )
    ).rows[0].id;
    const date = new Date(
      (
        await db.query<{ d: Date }>(
          "select date_trunc('week',current_date+7)::date d",
        )
      ).rows[0].d,
    )
      .toISOString()
      .slice(0, 10);
    const block: PlanBlock = {
      id: crypto.randomUUID(),
      kind: "task",
      taskId,
      title: "Planner task",
      start: date + "T09:00:00+05:00",
      end: date + "T10:00:00+05:00",
      locked: true,
    };
    const revision = async () =>
      (
        await db.query<{ r: number }>(
          "select data_revision r from public.workspaces where id=$1",
          [w],
        )
      ).rows[0].r;
    const command = async (
      c: unknown,
      rev?: number,
      operation = crypto.randomUUID(),
    ) =>
      db.query("select public.hamid_planner_command($1,$2,$3,$4::jsonb)", [
        w,
        rev ?? (await revision()),
        operation,
        JSON.stringify(c),
      ]);
    const accept = {
      action: "accept",
      date,
      blocks: [block],
      unlockIds: [],
      acknowledgeAssumptions: false,
    };
    await assert.rejects(command(accept), /Confirm unknown/);
    const op = crypto.randomUUID(),
      rev = await revision();
    await command({ ...accept, acknowledgeAssumptions: true }, rev, op);
    await command({ ...accept, acknowledgeAssumptions: true }, rev, op);
    assert.equal(
      (await db.query("select * from public.daily_plans")).rows.length,
      1,
    );
    await assert.rejects(
      command({ ...accept, acknowledgeAssumptions: true }, rev),
      /Workspace changed/,
    );
    await assert.rejects(
      command({ ...accept, blocks: [], acknowledgeAssumptions: true }),
      /Unlock commitment/,
    );
    await assert.rejects(
      command({
        ...accept,
        blocks: [{ ...block, end: date + "T16:00:00+05:00" }],
        unlockIds: [block.id],
        acknowledgeAssumptions: true,
      }),
      /exceeds capacity/,
    );
    await assert.rejects(
      command({
        ...accept,
        blocks: [block, { ...block, id: crypto.randomUUID() }],
        acknowledgeAssumptions: true,
      }),
      /Overlapping/,
    );
    await command({
      ...accept,
      blocks: [
        {
          ...block,
          start: date + "T10:00:00+05:00",
          end: date + "T11:00:00+05:00",
          locked: false,
        },
      ],
      unlockIds: [block.id],
      acknowledgeAssumptions: true,
    });
    assert.equal(
      (
        await db.query<{ n: number }>(
          "select count(*)::int n from public.daily_plan_blocks",
        )
      ).rows[0].n,
      1,
    );
    await assert.rejects(
      db.query("update public.daily_plan_blocks set locked=false"),
      /permission denied/,
    );
    await db.query("delete from public.tasks where id=$1", [taskId]);
    assert.equal(
      (
        await db.query<{ kind: string }>(
          "select kind from public.daily_plan_blocks",
        )
      ).rows[0].kind,
      "fixed",
    );
  } finally {
    await db.close();
  }
});
