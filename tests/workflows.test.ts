import test from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "./helpers/database";
import { defaultRecurrence } from "../src/lib/recurrence";
test("Project threshold, milestone completion and recurring-generation triggers emit real deduplicated events", async () => {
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
    const project = (
      await db.query<{ id: string }>(
        "insert into public.projects(workspace_id,name) values($1,'Milestone project') returning id",
        [w],
      )
    ).rows[0].id;
    const command = async (name: string, config: WorkflowConfig) => {
      const rev = (
        await db.query<{ r: number }>(
          "select data_revision r from public.workspaces where id=$1",
          [w],
        )
      ).rows[0].r;
      return db.query(
        "select public.hamid_workflow_command($1,$2,$3,$4::jsonb)",
        [
          w,
          rev,
          crypto.randomUUID(),
          JSON.stringify({
            action: "save",
            id: crypto.randomUUID(),
            name,
            config,
            enabled: true,
            confirmed: true,
          }),
        ],
      );
    };
    for (const [trigger, message] of [
      ["project_progress", "Reached halfway"],
      ["milestone_completed", "Milestone complete"],
      ["recurring_generated", "Routine ready"],
    ] as const)
      await command(message, {
        ...defaultWorkflow,
        trigger,
        threshold: 50,
        conditions:
          trigger === "recurring_generated" ? {} : { projectId: project },
        actions: [{ type: "notify", message }],
      });
    const tasks = (
      await db.query<{ id: string }>(
        "insert into public.tasks(workspace_id,project_id,title) values($1,$2,'One'),($1,$2,'Two') returning id",
        [w, project],
      )
    ).rows;
    await db.query("update public.tasks set status='Done' where id=$1", [
      tasks[0].id,
    ]);
    await db.query(
      "insert into public.project_milestones(workspace_id,project_id,title,status,position) values($1,$2,'Ship','Completed',0)",
      [w, project],
    );
    const today = (
        await db.query<{ d: string }>(
          "select (clock_timestamp() at time zone 'Asia/Karachi')::date::text d",
        )
      ).rows[0].d,
      rev = (
        await db.query<{ r: number }>(
          "select data_revision r from public.workspaces where id=$1",
          [w],
        )
      ).rows[0].r;
    await db.query(
      "select public.hamid_recurrence_command($1,$2,$3,$4::jsonb)",
      [
        w,
        rev,
        crypto.randomUUID(),
        JSON.stringify({
          action: "create",
          id: crypto.randomUUID(),
          enabled: true,
          config: {
            ...defaultRecurrence(today),
            time: "00:00",
            maxOccurrences: 1,
          },
          template: {
            title: "Recurring step",
            description: "",
            priority: "Medium",
            minutes: 15,
            category: "Planning",
            tags: [],
            checklist: [],
          },
        }),
      ],
    );
    await db.exec("reset role");
    await db.exec(
      "select hamid_private.run_recurrence();select hamid_private.run_workflows();select hamid_private.run_workflows()",
    );
    for (const title of [
      "Reached halfway",
      "Milestone complete",
      "Routine ready",
    ])
      assert.equal(
        (
          await db.query(
            "select id from public.reminder_events where title=$1",
            [title],
          )
        ).rows.length,
        1,
        title,
      );
    assert.equal(
      (
        await db.query(
          "select id from public.workflow_runs where status='failed'",
        )
      ).rows.length,
      0,
    );
  } finally {
    await db.close();
  }
});
import {
  defaultWorkflow,
  workflowConfigSchema,
  type WorkflowConfig,
} from "../src/lib/workflows";
test("Controlled workflow schema rejects arbitrary code, unsafe status and unscoped conditions", () => {
  assert.equal(
    workflowConfigSchema.safeParse({
      ...defaultWorkflow,
      actions: [{ type: "sql", sql: "delete from tasks" }],
    }).success,
    false,
  );
  assert.equal(
    workflowConfigSchema.safeParse({
      ...defaultWorkflow,
      actions: [{ type: "status", status: "Done", confirmed: true }],
    }).success,
    false,
  );
  assert.equal(
    workflowConfigSchema.safeParse({
      ...defaultWorkflow,
      trigger: "schedule_daily",
      conditions: { priority: "High" },
    }).success,
    false,
  );
});
test("Workflow runner is private, explicit, conditional, idempotent, loop-safe and atomically retries at most three times", async () => {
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
    const command = async (c: unknown) => {
      const rev = (
        await db.query<{ r: number }>(
          "select data_revision r from public.workspaces where id=$1",
          [w],
        )
      ).rows[0].r;
      return db.query(
        "select public.hamid_workflow_command($1,$2,$3,$4::jsonb)",
        [w, rev, crypto.randomUUID(), JSON.stringify(c)],
      );
    };
    const rule = crypto.randomUUID(),
      config: WorkflowConfig = {
        ...defaultWorkflow,
        trigger: "task_created",
        conditions: { priority: "High" },
        actions: [
          {
            type: "follow_up",
            title: "Follow up once",
            minutes: 20,
            category: "Planning",
            priority: "Low",
          },
        ],
      };
    await assert.rejects(
      command({
        action: "save",
        id: rule,
        name: "One follow-up",
        config,
        enabled: true,
        confirmed: false,
      }),
      /Explicit activation/,
    );
    await command({
      action: "save",
      id: rule,
      name: "One follow-up",
      config,
      enabled: false,
      confirmed: false,
    });
    await db.query(
      "insert into public.tasks(workspace_id,title,priority) values($1,'Before activation','High')",
      [w],
    );
    await command({
      action: "set_enabled",
      id: rule,
      enabled: true,
      confirmed: true,
    });
    await db.query(
      "insert into public.tasks(workspace_id,title,priority) values($1,'Parent task','High'),($1,'Skip low','Low')",
      [w],
    );
    await assert.rejects(
      db.query("select hamid_private.run_workflows()"),
      /permission denied/,
    );
    await db.exec("reset role");
    assert.equal(
      (await db.query<{ n: number }>("select hamid_private.run_workflows() n"))
        .rows[0].n,
      1,
    );
    await db.exec("select hamid_private.run_workflows()");
    assert.equal(
      (
        await db.query(
          "select * from public.tasks where title='Follow up once'",
        )
      ).rows.length,
      1,
    );
    assert.equal(
      (
        await db.query(
          "select * from public.workflow_events where origin='workflow' and depth=1",
        )
      ).rows.length,
      1,
    );
    assert.equal(
      (
        await db.query(
          "select * from public.workflow_runs where status='completed'",
        )
      ).rows.length,
      1,
    );
    assert.equal(
      (
        await db.query(
          "select * from public.workflow_runs where status='skipped'",
        )
      ).rows.length,
      1,
    );
    await db.exec("set role authenticated");
    await command({
      action: "set_enabled",
      id: rule,
      enabled: false,
      confirmed: false,
    });
    const project = (
      await db.query<{ id: string }>(
        "insert into public.projects(workspace_id,name) values($1,'Temporary project') returning id",
        [w],
      )
    ).rows[0].id;
    const badRule = crypto.randomUUID();
    await command({
      action: "save",
      id: badRule,
      name: "Atomic failure",
      enabled: true,
      confirmed: true,
      config: {
        ...defaultWorkflow,
        actions: [
          { type: "notify", message: "Must roll back" },
          {
            type: "follow_up",
            title: "Must not exist",
            priority: "Low",
            category: "Planning",
            minutes: 10,
            projectId: project,
          },
        ],
      },
    });
    const task = (
      await db.query<{ id: string }>(
        "insert into public.tasks(workspace_id,title) values($1,'Complete me') returning id",
        [w],
      )
    ).rows[0].id;
    await db.query("update public.tasks set status='Done' where id=$1", [task]);
    await db.query(
      "update public.projects set archived_at=clock_timestamp() where id=$1",
      [project],
    );
    await db.exec("reset role");
    await db.exec(
      "select hamid_private.run_workflows(); select hamid_private.run_workflows(clock_timestamp()+interval '2 minutes');select hamid_private.run_workflows(clock_timestamp()+interval '8 minutes');select hamid_private.run_workflows(clock_timestamp()+interval '20 minutes')",
    );
    const failed = (
      await db.query<{ attempts: number; status: string }>(
        "select attempts,status from public.workflow_runs where rule_id=$1",
        [badRule],
      )
    ).rows[0];
    assert.equal(failed.attempts, 3);
    assert.equal(failed.status, "failed");
    assert.equal(
      (
        await db.query(
          "select * from public.reminder_events where title='Must roll back'",
        )
      ).rows.length,
      0,
    );
    assert.equal(
      (
        await db.query(
          "select * from public.tasks where title='Must not exist'",
        )
      ).rows.length,
      0,
    );
  } finally {
    await db.close();
  }
});
test("Due-soon rules wait for their actual window and scheduled rules fire once without rewriting completed work", async () => {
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
    const save = async (name: string, config: WorkflowConfig) => {
      const rev = (
        await db.query<{ r: number }>(
          "select data_revision r from public.workspaces where id=$1",
          [w],
        )
      ).rows[0].r;
      return db.query(
        "select public.hamid_workflow_command($1,$2,$3,$4::jsonb)",
        [
          w,
          rev,
          crypto.randomUUID(),
          JSON.stringify({
            action: "save",
            id: crypto.randomUUID(),
            name,
            config,
            enabled: true,
            confirmed: true,
          }),
        ],
      );
    };
    await save("One-hour reminder", {
      ...defaultWorkflow,
      trigger: "due_soon",
      conditions: { dueWithinMinutes: 60 },
      actions: [{ type: "notify", message: "Inside deadline window" }],
    });
    await save("Daily plan", {
      ...defaultWorkflow,
      trigger: "schedule_daily",
      time: "12:00",
      actions: [{ type: "planning" }],
    });
    await save("Safe status", {
      ...defaultWorkflow,
      actions: [{ type: "status", status: "In progress", confirmed: true }],
    });
    const task = (
      await db.query<{ id: string }>(
        "insert into public.tasks(workspace_id,title,due_at,due_date) values($1,'Due in two hours',clock_timestamp()+interval '2 hours',((clock_timestamp()+interval '2 hours') at time zone 'Asia/Karachi')::date) returning id",
        [w],
      )
    ).rows[0].id;
    await db.exec("reset role");
    await db.exec("select hamid_private.run_workflows()");
    assert.equal(
      (
        await db.query(
          "select * from public.reminder_events where title='Inside deadline window'",
        )
      ).rows.length,
      0,
    );
    await db.exec(
      "select hamid_private.run_workflows(clock_timestamp()+interval '61 minutes')",
    );
    assert.equal(
      (
        await db.query(
          "select * from public.reminder_events where title='Inside deadline window'",
        )
      ).rows.length,
      1,
    );
    await db.exec(
      "select hamid_private.run_workflows((((clock_timestamp() at time zone 'Asia/Karachi')::date+1)+time '13:00') at time zone 'Asia/Karachi');select hamid_private.run_workflows((((clock_timestamp() at time zone 'Asia/Karachi')::date+1)+time '13:01') at time zone 'Asia/Karachi')",
    );
    assert.equal(
      (
        await db.query(
          "select * from public.workflow_runs where trigger_kind='schedule_daily' and status='completed' and source_key like '%'||((clock_timestamp() at time zone 'Asia/Karachi')::date+1)::text",
        )
      ).rows.length,
      1,
    );
    await db.exec("set role authenticated");
    await db.query("update public.tasks set status='Done' where id=$1", [task]);
    await db.exec("reset role");
    await db.exec("select hamid_private.run_workflows()");
    assert.equal(
      (
        await db.query<{ status: string }>(
          "select status from public.tasks where id=$1",
          [task],
        )
      ).rows[0].status,
      "Done",
    );
    assert.equal(
      (
        await db.query(
          "select * from public.workflow_action_executions where action_type='status' and status='skipped'",
        )
      ).rows.length,
      1,
    );
  } finally {
    await db.close();
  }
});
