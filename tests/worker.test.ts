import test from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "./helpers/database";
test("Central worker fails closed by default, logs execution, and ordinary roles cannot run or enable it", async () => {
  const db = await testDatabase();
  try {
    assert.equal(
      (
        await db.query<{ r: { skipped: string } }>(
          "select hamid_private.phase04_tick() r",
        )
      ).rows[0].r.skipped,
      "disabled",
    );
    await db.exec(
      "update hamid_private.worker_control set enabled=true,recurrence=true,reminders=true,workflows=true",
    );
    const result = (
      await db.query<{ r: { errors: number } }>(
        "select hamid_private.phase04_tick() r",
      )
    ).rows[0].r;
    assert.equal(result.errors, 0);
    assert.equal(
      (
        await db.query<{ status: string }>(
          "select status from hamid_private.worker_runs",
        )
      ).rows[0].status,
      "completed",
    );
    await db.exec("set role authenticated");
    await assert.rejects(
      db.query("select hamid_private.phase04_tick()"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("update hamid_private.worker_control set enabled=true"),
      /permission denied/,
    );
    await db.exec("reset role");
    const rls = (
      await db.query<{ name: string }>(
        "select c.relname name from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity",
      )
    ).rows;
    assert.deepEqual(rls, []);
  } finally {
    await db.close();
  }
});
