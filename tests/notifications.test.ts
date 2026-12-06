import test from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "./helpers/database";
import { defaultNotificationSettings } from "../src/lib/notifications";
test("Persistent reminders deduplicate, snooze once, cancel stale deadlines and claim browser delivery once", async () => {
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
        "insert into public.tasks(workspace_id,title,due_date,priority) values($1,'Reminder task',current_date-1,'High') returning id",
        [w],
      )
    ).rows[0].id;
    const command = async (c: unknown) => {
      const rev = (
        await db.query<{ r: number }>(
          "select data_revision r from public.workspaces where id=$1",
          [w],
        )
      ).rows[0].r;
      return db.query<{ r: { browserBatch: string[] } }>(
        "select public.hamid_notification_command($1,$2,$3,$4::jsonb) r",
        [w, rev, crypto.randomUUID(), JSON.stringify(c)],
      );
    };
    await command({
      action: "settings",
      settings: {
        ...defaultNotificationSettings,
        browser: true,
        reviews: false,
      },
    });
    await assert.rejects(
      db.query("select hamid_private.run_reminders()"),
      /permission denied/,
    );
    await db.exec("reset role");
    await db.exec(
      "select hamid_private.run_reminders(); select hamid_private.run_reminders()",
    );
    const event = (
      await db.query<{ id: string; status: string }>(
        "select id,status from public.reminder_events where task_id=$1",
        [task],
      )
    ).rows;
    assert.equal(event.length, 1);
    assert.equal(event[0].status, "delivered");
    await db.exec("set role authenticated");
    assert.deepEqual(
      (await command({ action: "browser_claim" })).rows[0].r.browserBatch,
      [event[0].id],
    );
    assert.deepEqual(
      (await command({ action: "browser_claim" })).rows[0].r.browserBatch,
      [],
    );
    await command({
      action: "snooze",
      id: event[0].id,
      until: new Date(Date.now() + 3600000).toISOString(),
    });
    await db.exec("reset role");
    await db.exec("select hamid_private.run_reminders()");
    assert.equal(
      (
        await db.query<{ status: string }>(
          "select status from public.reminder_events where id=$1",
          [event[0].id],
        )
      ).rows[0].status,
      "snoozed",
    );
    await db.exec(
      "select hamid_private.run_reminders(clock_timestamp()+interval '61 minutes')",
    );
    assert.equal(
      (
        await db.query<{ status: string }>(
          "select status from public.reminder_events where id=$1",
          [event[0].id],
        )
      ).rows[0].status,
      "delivered",
    );
    await db.exec("set role authenticated");
    await db.query(
      "update public.tasks set due_date=current_date+5 where id=$1",
      [task],
    );
    await db.exec("reset role");
    await db.exec("select hamid_private.run_reminders()");
    assert.equal(
      (
        await db.query<{ status: string }>(
          "select status from public.reminder_events where id=$1",
          [event[0].id],
        )
      ).rows[0].status,
      "cancelled",
    );
    await db.exec("set role authenticated");
    await db.query("update public.tasks set status='Done' where id=$1", [task]);
    await db.exec("reset role");
    await db.exec("select hamid_private.run_reminders()");
    assert.equal(
      (
        await db.query(
          "select * from public.reminder_events where status='delivered' and task_id=$1",
          [task],
        )
      ).rows.length,
      0,
    );
    assert.ok(
      (await db.query("select * from public.notification_actions")).rows
        .length >= 2,
    );
    await db.exec("set role authenticated");
    await command({
      action: "settings",
      settings: {
        ...defaultNotificationSettings,
        quiet: true,
        quietFrom: "00:00",
        quietUntil: "00:00",
        reviews: false,
      },
    });
    await db.query("update public.tasks set status='To do' where id=$1", [
      task,
    ]);
    await db.exec("reset role");
    await db.exec("select hamid_private.run_reminders()");
    assert.equal(
      (
        await db.query(
          "select * from public.reminder_events where status='delivered' and task_id=$1",
          [task],
        )
      ).rows.length,
      0,
    );
    assert.ok(
      (
        await db.query(
          "select * from public.reminder_events where status='pending' and task_id=$1",
          [task],
        )
      ).rows.length > 0,
    );
  } finally {
    await db.close();
  }
});
