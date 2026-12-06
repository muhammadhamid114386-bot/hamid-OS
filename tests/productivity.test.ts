import test from "node:test";
import assert from "node:assert/strict";
import { productivity } from "../src/lib/productivity";
import { emptyWorkspace } from "../src/lib/workspace-defaults";
import { testDatabase } from "./helpers/database";
test("Productivity keeps planned/measured time separate, handles exact deadlines and requires meaningful samples", () => {
  const data = emptyWorkspace();
  for (let i = 0; i < 5; i++) {
    const id = crypto.randomUUID(),
      sessionId = crypto.randomUUID();
    data.tasks.push({
      id,
      workspaceId: "w",
      title: "Task " + i,
      description: "",
      projectId: "",
      status: "Done",
      priority: "Medium",
      minutes: 20,
      category: "Planning",
      due: "2027-01-11",
      dueAt: i === 0 ? "2027-01-11T05:00Z" : undefined,
      completedAt: "2027-01-11T06:00Z",
      tags: [],
      checklist: [],
      repeat: "Never",
      visibility: "personal",
    });
    data.sessions.push({
      id: sessionId,
      taskId: id,
      source: "timer",
      status: "completed",
      startedAt: "2027-01-11T04:00Z",
      endedAt: "2027-01-11T04:40Z",
      plannedSeconds: 3600,
      durationSeconds: 2400,
      date: "2027-01-11",
      minutes: 40,
      daySeconds: { "2027-01-11": 2400 },
    });
  }
  data.intelligence = {
    rules: [],
    focusHours: [{ date: "2027-01-11", hour: 9, seconds: 12000 }],
  };
  let p = productivity(
    data,
    "2027-01-11",
    "2027-01-11",
    new Date("2027-01-12T10:00Z"),
  );
  assert.equal(p.onTime, 4);
  assert.equal(p.onTimePercent, 80);
  assert.equal(p.plannedCompletionPercent, null);
  assert.equal(p.focusMinutes, 200);
  assert.equal(p.insights.find((x) => x.category === "Planning")?.ratio, 2);
  data.sessions.push({ ...data.sessions[0] });
  assert.equal(
    productivity(data, "2027-01-11", "2027-01-11").focusMinutes,
    200,
  );
  data.sessions[0].status = "paused";
  data.sessions.at(-1)!.status = "paused";
  p = productivity(data, "2027-01-11", "2027-01-11");
  assert.equal(p.sampleCount, 4);
  assert.equal(p.insights.find((x) => x.category === "Planning")?.ratio, null);
  assert.equal(p.topHour?.hour, 9);
});
test("Reflection scope and hourly focus aggregation preserve actual segment totals", async () => {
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
    const session = (
      await db.query<{ id: string }>(
        "insert into public.focus_sessions(workspace_id,user_id,status,started_at,ended_at,duration_seconds,planned_seconds) values($1,$2,'completed','2027-01-11 04:30Z','2027-01-11 05:30Z',1800,3600) returning id",
        [w, owner],
      )
    ).rows[0].id;
    await db.query(
      "insert into public.focus_segments(workspace_id,session_id,started_at,ended_at,duration_seconds) values($1,$2,'2027-01-11 04:30Z','2027-01-11 05:30Z',1800)",
      [w, session],
    );
    await db.exec("set role authenticated");
    const rev = (
      await db.query<{ r: number }>(
        "select data_revision r from public.workspaces where id=$1",
        [w],
      )
    ).rows[0].r;
    const snapshot = (
      await db.query<{
        s: { focusHours: { hour: number; seconds: number }[] };
      }>("select public.hamid_intelligence_snapshot($1,$2) s", [w, rev])
    ).rows[0].s;
    assert.equal(snapshot.focusHours.length, 2);
    assert.equal(
      snapshot.focusHours.reduce((n, h) => n + h.seconds, 0),
      1800,
    );
    assert.equal(snapshot.focusHours[0].seconds, 900);
    const date = (await db.query<{ d: string }>("select current_date::text d"))
      .rows[0].d;
    await db.query(
      "select public.hamid_reflection_command($1,$2,$3,$4::jsonb)",
      [
        w,
        rev,
        crypto.randomUUID(),
        JSON.stringify({
          action: "save",
          date,
          notes: "Actual reflection",
          carryForward: [],
        }),
      ],
    );
    assert.equal(
      (await db.query("select * from public.daily_reflections")).rows.length,
      1,
    );
    await assert.rejects(
      db.query("update public.daily_reflections set notes='Forged'"),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
