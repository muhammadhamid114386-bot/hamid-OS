import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultRecurrence,
  recurrencePreview,
  zonedInstant,
} from "../src/lib/recurrence";
import { testDatabase } from "./helpers/database";
test("Future series edits replace untouched occurrences while preserving completed and checklist-customized history", async () => {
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
    const today = (
        await db.query<{ d: string }>(
          "select (clock_timestamp() at time zone 'Asia/Karachi')::date::text d",
        )
      ).rows[0].d,
      config = { ...defaultRecurrence(today), time: "00:00" },
      template = {
        title: "Original routine",
        description: "",
        priority: "Medium",
        minutes: 20,
        category: "Planning",
        tags: [],
        checklist: ["Review"],
      },
      rule = crypto.randomUUID(),
      replacementId = crypto.randomUUID();
    await db.exec("set role authenticated");
    const command = async (c: unknown) => {
      const rev = (
        await db.query<{ r: number }>(
          "select data_revision r from public.workspaces where id=$1",
          [w],
        )
      ).rows[0].r;
      return db.query(
        "select public.hamid_recurrence_command($1,$2,$3,$4::jsonb)",
        [w, rev, crypto.randomUUID(), JSON.stringify(c)],
      );
    };
    await command({
      action: "create",
      id: rule,
      enabled: true,
      config,
      template,
    });
    await db.exec("reset role");
    await db.query(
      "select hamid_private.run_recurrence(($1::date+2+time '12:00') at time zone 'Asia/Karachi')",
      [today],
    );
    const tasks = (
      await db.query<{ id: string }>(
        "select id from public.tasks where recurrence_rule_id=$1 order by occurrence_key",
        [rule],
      )
    ).rows;
    assert.equal(tasks.length, 3);
    assert.equal(
      (await db.query("select * from public.recurrence_exceptions")).rows
        .length,
      0,
    );
    await db.exec("set role authenticated");
    await db.query("update public.tasks set status='Done' where id=$1", [
      tasks[0].id,
    ]);
    await db.query(
      "update public.subtasks set title='Customized checklist' where task_id=$1",
      [tasks[1].id],
    );
    await command({
      action: "replace_future",
      id: rule,
      replacementId,
      config,
      template: { ...template, title: "Revised routine" },
    });
    await db.exec("reset role");
    assert.equal(
      (
        await db.query(
          "select * from public.tasks where id=$1 and archived_at is not null",
          [tasks[2].id],
        )
      ).rows.length,
      1,
    );
    assert.equal(
      (
        await db.query(
          "select * from public.tasks where id=$1 and status='Done' and archived_at is null",
          [tasks[0].id],
        )
      ).rows.length,
      1,
    );
    assert.equal(
      (
        await db.query(
          "select * from public.tasks where id=$1 and archived_at is null",
          [tasks[1].id],
        )
      ).rows.length,
      1,
    );
    await db.query(
      "select hamid_private.run_recurrence(($1::date+2+time '12:00') at time zone 'Asia/Karachi')",
      [today],
    );
    assert.equal(
      (
        await db.query(
          "select * from public.tasks where recurrence_rule_id=$1",
          [replacementId],
        )
      ).rows.length,
      1,
    );
  } finally {
    await db.close();
  }
});
test("Calendar recurrence handles weekly anchors, month overflow, leap years and DST", () => {
  const c = defaultRecurrence("2026-01-31");
  assert.deepEqual(
    recurrencePreview({ ...c, frequency: "monthly" }, undefined, 3).map(
      (x) => x.key,
    ),
    ["2026-01-31", "2026-02-28", "2026-03-31"],
  );
  assert.deepEqual(
    recurrencePreview(
      { ...c, frequency: "monthly", monthPolicy: "skip" },
      undefined,
      3,
    ).map((x) => x.key),
    ["2026-01-31", "2026-03-31", "2026-05-31"],
  );
  assert.deepEqual(
    recurrencePreview(
      {
        ...c,
        startsOn: "2026-02-04",
        frequency: "weekly",
        interval: 2,
        weekdays: [1, 3],
      },
      undefined,
      4,
    ).map((x) => x.key),
    ["2026-02-04", "2026-02-16", "2026-02-18", "2026-03-02"],
  );
  assert.equal(
    recurrencePreview(
      {
        ...c,
        startsOn: "2025-01-01",
        frequency: "yearly",
        yearMonth: 2,
        monthDay: 29,
        monthPolicy: "skip",
      },
      undefined,
      1,
    )[0].key,
    "2028-02-29",
  );
  assert.equal(
    zonedInstant("2026-03-08", "02:30", "America/New_York"),
    "2026-03-08T07:30:00Z",
  );
  assert.equal(
    zonedInstant("2026-11-01", "01:30", "America/New_York"),
    "2026-11-01T06:30:00Z",
  );
});
test("Recurrence SQL matches preview; worker is private, bounded, idempotent and preserves independent history", async () => {
  const db = await testDatabase(),
    owner = "11111111-1111-4111-8111-111111111111",
    other = "22222222-2222-4222-8222-222222222222",
    rule = "44444444-4444-4444-8444-444444444444";
  try {
    await db.query(
      "insert into auth.users(id,email) values($1,'owner@test.invalid'),($2,'other@test.invalid')",
      [owner, other],
    );
    const w = (
      await db.query<{ id: string }>(
        "select public.hamid_provision_founder($1,'Owner') id",
        [owner],
      )
    ).rows[0].id;
    await db.query("select public.hamid_provision_founder($1,'Other')", [
      other,
    ]);
    const cfg = { ...defaultRecurrence("2026-01-01"), catchUpDays: 2 };
    const template = {
      title: "Daily review",
      description: "",
      priority: "High",
      minutes: 15,
      category: "Planning",
      tags: [],
      checklist: ["Reflect"],
    };
    for (const zone of ["America/New_York", "Europe/Berlin", "Asia/Karachi"])
      for (const day of [
        "2026-03-08",
        "2026-11-01",
        "2026-03-29",
        "2026-10-25",
      ]) {
        const sql = (
          await db.query<{ at: Date }>(
            "select ($1::date+$2::time) at time zone $3 as at",
            [day, "02:30", zone],
          )
        ).rows[0].at;
        assert.equal(
          new Date(sql).toISOString(),
          new Date(zonedInstant(day, "02:30", zone)).toISOString(),
        );
      }
    for (const c of [
      { ...cfg, frequency: "monthly", monthDay: 31 },
      { ...cfg, frequency: "monthly", monthDay: 31, monthPolicy: "skip" },
      { ...cfg, frequency: "weekly", interval: 2, weekdays: [1, 3] },
      {
        ...cfg,
        frequency: "yearly",
        yearMonth: 2,
        monthDay: 29,
        monthPolicy: "skip",
      },
    ]) {
      const expected = recurrencePreview(c as typeof cfg, undefined, 4).map(
        (x) => x.key,
      );
      let from = c.startsOn;
      const actual: string[] = [];
      for (let i = 0; i < 4; i++) {
        const d = (
          await db.query<{ d: Date }>(
            "select hamid_private.next_recurrence($1::jsonb,$2::date) d",
            [JSON.stringify(c), from],
          )
        ).rows[0].d;
        const key = new Date(d).toISOString().slice(0, 10);
        actual.push(key);
        from = new Date(new Date(d).getTime() + 86400000)
          .toISOString()
          .slice(0, 10);
      }
      assert.deepEqual(actual, expected);
    }
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      owner,
    ]);
    await db.exec("set role authenticated");
    const command = async (cmd: unknown) => {
      const rev = (
        await db.query<{ r: number }>(
          "select data_revision r from public.workspaces where id=$1",
          [w],
        )
      ).rows[0].r;
      return db.query(
        "select public.hamid_recurrence_command($1,$2,$3,$4::jsonb)",
        [w, rev, crypto.randomUUID(), JSON.stringify(cmd)],
      );
    };
    await command({
      action: "create",
      id: rule,
      config: cfg,
      template,
      enabled: true,
    });
    await assert.rejects(
      db.query("select hamid_private.run_recurrence()"),
      /permission denied/,
    );
    await db.exec("reset role");
    assert.equal(
      (
        await db.query<{ n: number }>(
          "select hamid_private.run_recurrence('2026-02-10 12:00Z') n",
        )
      ).rows[0].n,
      3,
    );
    assert.equal(
      (
        await db.query<{ n: number }>(
          "select hamid_private.run_recurrence('2026-02-10 12:00Z') n",
        )
      ).rows[0].n,
      0,
    );
    const tasks = (
      await db.query<{ id: string; occurrence_key: Date }>(
        "select id,occurrence_key from public.tasks order by occurrence_key",
      )
    ).rows;
    assert.equal(tasks.length, 3);
    await db.exec("set role authenticated");
    await db.query("update public.tasks set status='Done' where id=$1", [
      tasks[0].id,
    ]);
    await db.query("delete from public.tasks where id=$1", [tasks[1].id]);
    await command({ action: "pause", id: rule });
    await db.exec("reset role");
    assert.equal(
      (
        await db.query<{ n: number }>(
          "select hamid_private.run_recurrence('2026-02-11 12:00Z') n",
        )
      ).rows[0].n,
      0,
    );
    await db.exec("set role authenticated");
    await command({ action: "resume", id: rule });
    await db.exec("reset role");
    assert.equal(
      (
        await db.query<{ n: number }>(
          "select hamid_private.run_recurrence('2026-02-11 12:00Z') n",
        )
      ).rows[0].n,
      1,
    );
    assert.equal(
      (await db.query("select * from public.tasks where status='Done'")).rows
        .length,
      1,
    );
    assert.equal(
      (
        await db.query(
          "select * from public.recurrence_exceptions where action='skip'",
        )
      ).rows.length,
      1,
    );
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      other,
    ]);
    await db.exec("set role authenticated");
    assert.equal(
      (await db.query("select * from public.recurrence_rules")).rows.length,
      0,
    );
    await assert.rejects(
      db.query("select public.hamid_recurrence_command($1,0,$2,$3::jsonb)", [
        w,
        crypto.randomUUID(),
        JSON.stringify({ action: "resume", id: rule }),
      ]),
      /Access denied/,
    );
  } finally {
    await db.close();
  }
});
