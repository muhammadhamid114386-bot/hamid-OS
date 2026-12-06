import test from "node:test";
import assert from "node:assert/strict";
import { emptyWorkspace } from "../src/lib/workspace-defaults";
import {
  applyAction,
  validateTarget,
  type Proposal,
} from "../src/lib/assistant-actions";
import {
  localPlanningCommand,
  materializeProposal,
  recurrenceCommandForProposal,
} from "../src/lib/planning-copilot";
import { assistantContext } from "../src/lib/intelligence";
import {
  assistantInput,
  validateServerAction,
} from "../src/lib/assistant-server";
import { testDatabase } from "./helpers/database";
test("Planning copilot uses local drafts, bounded real context and rejects hallucinated targets", () => {
  const data = emptyWorkspace();
  data.revision = 1;
  const now = new Date("2027-01-11T03:00Z");
  data.projects = [
    {
      id: crypto.randomUUID(),
      workspaceId: "hamid-personal",
      name: "Actual project",
      description: "Private details",
      category: "Development",
      status: "Active",
      start: "",
      target: "",
      notes: "Private notes",
      milestones: [
        { id: crypto.randomUUID(), title: "First release", done: false },
      ],
    },
  ];
  const answer = localPlanningCommand("aaj ka plan banao", data, now);
  assert.equal(answer?.proposal?.action.type, "plan_day");
  assert.ok(answer?.proposal?.plan);
  assert.equal(data.intelligence, undefined);
  assert.equal(
    localPlanningCommand(
      "Plan a complex recovery for my blocked launch",
      data,
      now,
    ),
    null,
  );
  const context = assistantInput.shape.context.parse(
    assistantContext(data, now, "Plan tomorrow", null),
  );
  assert.ok(context.planning);
  assert.ok(!JSON.stringify(context).includes("Private details"));
  assert.equal(context.projects[0].milestones?.length, 1);
  assert.throws(
    () =>
      validateServerAction(
        { type: "plan_day", date: "2027-01-11", taskIds: ["fake"] },
        context,
      ),
    /unavailable/,
  );
  const proposal: Proposal = {
    id: crypto.randomUUID(),
    workspaceId: "hamid-personal",
    baseRevision: 1,
    action: {
      type: "breakdown_project",
      projectId: data.projects[0].id,
      steps: [{ title: "Implement feature", minutes: 60, priority: "High" }],
    },
  };
  assert.throws(() => applyAction(data, proposal, now), /estimated/);
  const next = applyAction(
    data,
    { ...proposal, acknowledgeAssumptions: true },
    now,
  );
  assert.equal(next.tasks.length, 1);
  assert.equal(next.tasks[0].minutes, 60);
  assert.equal(applyAction(next, proposal, now).tasks.length, 1);
  assert.throws(
    () =>
      validateTarget(
        {
          ...proposal,
          action: {
            type: "update_milestone",
            projectId: data.projects[0].id,
            milestoneId: "fake",
            done: true,
          },
        },
        data,
      ),
    /milestone/,
  );
  const recurrence = materializeProposal(
    {
      ...proposal,
      action: {
        type: "create_recurrence",
        title: "Weekly review",
        projectId: "",
        frequency: "weekly",
        time: "18:00",
        weekdays: [5],
      },
    },
    data,
    now,
  );
  assert.equal(recurrenceCommandForProposal(recurrence, now).enabled, false);
});
test("Intelligence approvals record one assistant receipt and enforce reduced availability atomically", async () => {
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
    const task = (
      await db.query<{ id: string }>(
        "insert into public.tasks(workspace_id,title) values($1,'Plan me') returning id",
        [w],
      )
    ).rows[0].id;
    const d = new Date(
        (
          await db.query<{ d: Date }>(
            "select date_trunc('week',current_date+7)::date d",
          )
        ).rows[0].d,
      )
        .toISOString()
        .slice(0, 10),
      c = {
        action: "accept",
        date: d,
        blocks: [
          {
            id: crypto.randomUUID(),
            taskId: task,
            kind: "task",
            title: "Plan me",
            start: d + "T09:00+05:00",
            end: d + "T10:00+05:00",
            locked: false,
          },
        ],
        unlockIds: [],
        acknowledgeAssumptions: true,
        availableMinutes: 30,
      };
    const rev = (
        await db.query<{ r: number }>(
          "select data_revision r from public.workspaces where id=$1",
          [w],
        )
      ).rows[0].r,
      op = crypto.randomUUID();
    await assert.rejects(
      db.query(
        "select public.hamid_approve_intelligence($1,$2,$3,'planner',$4::jsonb)",
        [w, rev, op, JSON.stringify(c)],
      ),
      /requested availability/,
    );
    assert.equal(
      (await db.query("select * from public.daily_plans")).rows.length,
      0,
    );
    c.availableMinutes = 60;
    await db.query(
      "select public.hamid_approve_intelligence($1,$2,$3,'planner',$4::jsonb)",
      [w, rev, op, JSON.stringify(c)],
    );
    await db.query(
      "select public.hamid_approve_intelligence($1,$2,$3,'planner',$4::jsonb)",
      [w, rev, op, JSON.stringify(c)],
    );
    const snapshot = (
      await db.query<{ s: { appliedActionIds: string[] } }>(
        "select public.hamid_workspace_snapshot($1) s",
        [w],
      )
    ).rows[0].s;
    assert.ok(snapshot.appliedActionIds.includes(op));
    assert.equal(
      (await db.query("select * from public.daily_plans")).rows.length,
      1,
    );
  } finally {
    await db.close();
  }
});
