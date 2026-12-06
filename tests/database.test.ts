import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";

export async function testDatabase() {
  const db = new PGlite();
  await db.exec(await readFile("scripts/database-test-bootstrap.sql", "utf8"));
  for (const file of (await readdir("supabase/migrations"))
    .filter((name) => name.endsWith(".sql"))
    .sort())
    await db.exec(await readFile("supabase/migrations/" + file, "utf8"));
  return db;
}
test("PostgreSQL foundation enforces ownership, RLS, immutable scope, relationships and completion state", async () => {
  const db = await testDatabase();
  const owner = "11111111-1111-4111-8111-111111111111",
    stranger = "22222222-2222-4222-8222-222222222222";
  try {
    await db.query(
      "insert into auth.users(id,email) values($1,'owner@test.invalid'),($2,'other@test.invalid')",
      [owner, stranger],
    );
    const a = await db.query<{ id: string }>(
      "select public.hamid_provision_founder($1,'Owner') as id",
      [owner],
    );
    const b = await db.query<{ id: string }>(
      "select public.hamid_provision_founder($1,'Other') as id",
      [stranger],
    );
    const workspace = a.rows[0].id,
      otherWorkspace = b.rows[0].id;
    await db.exec("set role anon");
    await assert.rejects(
      db.query("select * from public.tasks"),
      /permission denied/,
    );
    await assert.rejects(
      db.query(
        "insert into public.tasks(workspace_id,title) values($1,'Anonymous')",
        [workspace],
      ),
      /permission denied/,
    );
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      owner,
    ]);
    await db.exec("set role authenticated");
    const p = await db.query<{ id: string }>(
      "insert into public.projects(workspace_id,name) values($1,'Owned project') returning id",
      [workspace],
    );
    const t = await db.query<{ id: string }>(
      "insert into public.tasks(workspace_id,project_id,title) values($1,$2,'Real task') returning id",
      [workspace, p.rows[0].id],
    );
    const task = t.rows[0].id;
    assert.equal((await db.query("select * from public.tasks")).rows.length, 1);
    await db.query("update public.tasks set status='Done' where id=$1", [task]);
    assert.ok(
      (
        await db.query<{ completed_at: string }>(
          "select completed_at from public.tasks where id=$1",
          [task],
        )
      ).rows[0].completed_at,
    );
    await db.query("update public.tasks set status='To do' where id=$1", [
      task,
    ]);
    assert.equal(
      (
        await db.query<{ completed_at: null }>(
          "select completed_at from public.tasks where id=$1",
          [task],
        )
      ).rows[0].completed_at,
      null,
    );
    await assert.rejects(
      db.query("update public.tasks set workspace_id=$1 where id=$2", [
        otherWorkspace,
        task,
      ]),
      /immutable|row-level security/,
    );
    await assert.rejects(
      db.query(
        "update public.workspace_memberships set role='owner' where workspace_id=$1",
        [otherWorkspace],
      ),
      /permission denied/,
    );
    await assert.rejects(
      db.query("select public.hamid_provision_founder($1,'Escalation')", [
        owner,
      ]),
      /permission denied/,
    );
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      stranger,
    ]);
    await db.exec("set role authenticated");
    assert.equal((await db.query("select * from public.tasks")).rows.length, 0);
    assert.equal(
      (
        await db.query(
          "update public.tasks set title='Stolen' where id=$1 returning id",
          [task],
        )
      ).rows.length,
      0,
    );
    await assert.rejects(
      db.query(
        "insert into public.tasks(workspace_id,title) values($1,'Foreign')",
        [workspace],
      ),
      /row-level security/,
    );
    await assert.rejects(
      db.query(
        "insert into public.tasks(workspace_id,project_id,title) values($1,$2,'Cross workspace')",
        [otherWorkspace, p.rows[0].id],
      ),
      /foreign key/,
    );
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      owner,
    ]);
    await db.exec("set role authenticated");
    await db.query("delete from public.tasks where id=$1", [task]);
    assert.equal((await db.query("select * from public.tasks")).rows.length, 0);
    const events = await db.query("select * from public.activity_events");
    assert.ok(events.rows.length >= 4);
    await assert.rejects(
      db.query(
        "insert into public.activity_events(workspace_id,actor_id,entity_type,action) values($1,$2,'tasks','invented')",
        [workspace, owner],
      ),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});

test("Workspace transactions are atomic, idempotent and reject stale writes", async () => {
  const db = await testDatabase();
  try {
    const user = "11111111-1111-4111-8111-111111111111";
    await db.query(
      "insert into auth.users(id,email) values($1,'fixture@test.invalid')",
      [user],
    );
    const workspace = (
      await db.query<{ id: string }>(
        "select public.hamid_provision_founder($1,'Fixture') id",
        [user],
      )
    ).rows[0].id;
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      user,
    ]);
    await db.exec("set role authenticated");
    const snapshot = async () =>
      (
        await db.query<{
          data: {
            revision: number;
            tasks: { id: string; updated_at: string; subtasks: unknown[] }[];
            projects: unknown[];
          };
        }>("select public.hamid_workspace_snapshot($1) data", [workspace])
      ).rows[0].data;
    const p = crypto.randomUUID(),
      t = crypto.randomUUID(),
      step = crypto.randomUUID();
    const changes = {
      projects: {
        upsert: [
          {
            record: {
              id: p,
              name: "Fixture project",
              category: "Development",
              status: "Active",
              start: "",
              target: "",
              notes: "",
              milestones: [],
            },
          },
        ],
      },
      tasks: {
        upsert: [
          {
            record: {
              id: t,
              title: "Fixture task",
              projectId: p,
              status: "To do",
              priority: "Urgent",
              due: "",
              minutes: 30,
              category: "Development",
              checklist: [{ id: step, title: "Step", done: false }],
            },
          },
        ],
      },
    };
    const operation = crypto.randomUUID(),
      before = await snapshot();
    const commit = (revision: number, id: string, value: unknown) =>
      db.query("select public.hamid_commit_workspace($1,$2,$3,$4::jsonb)", [
        workspace,
        revision,
        id,
        JSON.stringify(value),
      ]);
    await commit(before.revision, operation, changes);
    await commit(before.revision, operation, changes);
    const saved = await snapshot();
    assert.equal(saved.tasks.length, 1);
    assert.equal(saved.projects.length, 1);
    assert.equal(saved.tasks[0].subtasks.length, 1);
    await assert.rejects(
      commit(before.revision, crypto.randomUUID(), changes),
      /changed on another device/,
    );
    const old = saved.tasks[0];
    await commit(saved.revision, crypto.randomUUID(), {
      tasks: {
        upsert: [
          {
            record: {
              ...changes.tasks.upsert[0].record,
              title: "Updated",
              checklist: [],
            },
            expectedUpdatedAt: old.updated_at,
          },
        ],
      },
    });
    const newer = await snapshot();
    assert.equal(newer.tasks[0].subtasks.length, 0);
    await assert.rejects(
      commit(newer.revision, crypto.randomUUID(), {
        tasks: {
          upsert: [
            {
              record: changes.tasks.upsert[0].record,
              expectedUpdatedAt: old.updated_at,
            },
          ],
        },
      }),
      /changed on another device/,
    );
    const invalid = {
      projects: {
        upsert: [
          {
            record: {
              ...changes.projects.upsert[0].record,
              id: crypto.randomUUID(),
            },
          },
        ],
      },
      tasks: {
        upsert: [
          {
            record: {
              ...changes.tasks.upsert[0].record,
              id: crypto.randomUUID(),
              projectId: crypto.randomUUID(),
            },
          },
        ],
      },
    };
    await assert.rejects(
      commit(newer.revision, crypto.randomUUID(), invalid),
      /Project is not available/,
    );
    assert.equal((await snapshot()).projects.length, 1);
  } finally {
    await db.close();
  }
});

test("Focus tracking uses server elapsed time, prevents duplicates and splits Karachi midnight", async () => {
  const db = await testDatabase();
  try {
    const user = "11111111-1111-4111-8111-111111111111";
    await db.query(
      "insert into auth.users(id,email) values($1,'focus@test.invalid')",
      [user],
    );
    const workspace = (
      await db.query<{ id: string }>(
        "select public.hamid_provision_founder($1,'Fixture') id",
        [user],
      )
    ).rows[0].id;
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      user,
    ]);
    await db.exec("set role authenticated");
    const transition = async (
      action: string,
      session?: string,
      operation = crypto.randomUUID(),
    ) =>
      (
        await db.query<{
          data: {
            focus: { id: string; status: string; duration_seconds: number };
            sessions: { days: Record<string, number> }[];
          };
        }>("select public.hamid_focus_transition($1,$2,$3,$4) data", [
          workspace,
          action,
          operation,
          session ?? null,
        ])
      ).rows[0].data;
    const operation = crypto.randomUUID(),
      started = await transition("start", undefined, operation),
      id = started.focus.id;
    assert.equal(
      (await transition("start", undefined, operation)).focus.id,
      id,
    );
    await assert.rejects(transition("start"), /already open/);
    await assert.rejects(
      db.query(
        "update public.focus_sessions set duration_seconds=1500 where id=$1",
        [id],
      ),
      /permission denied/,
    );
    await db.exec("reset role");
    await db.query(
      "update public.focus_sessions set started_at='2026-12-05T18:59:57Z',running_since='2026-12-05T18:59:57Z',lease_until='2026-12-05T19:00:03Z' where id=$1",
      [id],
    );
    await db.exec("set role authenticated");
    const paused = await transition("heartbeat", id);
    assert.equal(paused.focus.status, "paused");
    assert.equal(Number(paused.focus.duration_seconds), 6);
    const days = paused.sessions[0].days;
    assert.equal(Number(days["2026-12-05"]), 3);
    assert.equal(Number(days["2026-12-06"]), 3);
    assert.equal((await transition("heartbeat", id)).focus.status, "paused");
    assert.equal((await transition("resume", id)).focus.status, "running");
    const stopped = await transition("stop", id);
    assert.equal(stopped.focus.status, "stopped");
    assert.ok(Number(stopped.focus.duration_seconds) < 8);
    const again = await transition("stop", id);
    assert.equal(
      Number(again.focus.duration_seconds),
      Number(stopped.focus.duration_seconds),
    );
  } finally {
    await db.close();
  }
});

test("Legacy import is atomic and repeated imports keep existing cloud edits", async () => {
  const db = await testDatabase();
  try {
    const user = crypto.randomUUID();
    await db.query(
      "insert into auth.users(id,email) values($1,'import@test.invalid')",
      [user],
    );
    const workspace = (
      await db.query<{ id: string }>(
        "select public.hamid_provision_founder($1,'Fixture') id",
        [user],
      )
    ).rows[0].id;
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      user,
    ]);
    await db.exec("set role authenticated");
    const snap = async () =>
      (
        await db.query<{
          data: {
            revision: number;
            tasks: { id: string; title: string }[];
            sessions: { id: string }[];
          };
        }>("select public.hamid_workspace_snapshot($1) data", [workspace])
      ).rows[0].data;
    const id = crypto.randomUUID(),
      session = crypto.randomUUID(),
      operation = crypto.randomUUID();
    const changes = {
      tasks: {
        upsert: [
          {
            record: {
              id,
              title: "Imported work",
              projectId: "",
              status: "To do",
              priority: "Medium",
              due: "",
              minutes: 25,
              category: "Development",
              checklist: [],
            },
          },
        ],
      },
    };
    const run = (revision: number, op: string, minutes: number) =>
      db.query(
        "select public.hamid_import_workspace($1,$2,$3,$4::jsonb,$5::jsonb)",
        [
          workspace,
          revision,
          op,
          JSON.stringify(changes),
          JSON.stringify([{ id: session, date: "2026-12-05", minutes }]),
        ],
      );
    const before = await snap();
    await assert.rejects(
      run(before.revision, crypto.randomUUID(), 900),
      /legacy focus duration/,
    );
    assert.equal((await snap()).tasks.length, 0);
    await run(before.revision, operation, 25);
    await run(before.revision, operation, 25);
    assert.equal((await snap()).sessions.length, 1);
    await db.query(
      "update public.tasks set title='Edited after import' where id=$1",
      [id],
    );
    await run((await snap()).revision, crypto.randomUUID(), 25);
    const after = await snap();
    assert.equal(after.tasks[0].title, "Edited after import");
    assert.equal(after.sessions.length, 1);
  } finally {
    await db.close();
  }
});
