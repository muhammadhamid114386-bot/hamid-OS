import test from "node:test";
import assert from "node:assert/strict";
import { businessFixture } from "./helpers/business";
test("Business events reuse the Phase04 rules, runs and receipts; recurring drafts are unique and month anchors recover after February", async () => {
  const { db, w, client, profile, date, command, read, invoice } =
    await businessFixture();
  try {
    const config = {
        trigger: "business_lead_created",
        conditions: {},
        actions: [{ type: "notify", message: "Review the new lead" }],
        time: "18:00",
        timezone: "Asia/Karachi",
        weekday: 5,
        threshold: 75,
        toStatus: "Any",
      },
      rule = crypto.randomUUID();
    const saveRule = async (id: string, c: unknown) => {
      const rev = (
        await db.query<{ data_revision: number }>(
          "select data_revision from public.workspaces where id=$1",
          [w],
        )
      ).rows[0].data_revision;
      return db.query(
        "select public.hamid_workflow_command($1,$2,$3,$4::jsonb)",
        [
          w,
          rev,
          crypto.randomUUID(),
          JSON.stringify({
            action: "save",
            id,
            name: "Fixture workflow",
            config: c,
            enabled: true,
            confirmed: true,
          }),
        ],
      );
    };
    await saveRule(rule, config);
    await assert.rejects(
      saveRule(crypto.randomUUID(), {
        ...config,
        actions: [{ type: "status", status: "Blocked", confirmed: true }],
      }),
      /Task action/,
    );
    await command({
      action: "save_leads",
      record: {
        id: crypto.randomUUID(),
        name: "Workflow lead",
        stage: "New Lead",
        currency: "USD",
        amount: "10",
        priority: "Medium",
        followUp: null,
        details: {},
      },
    });
    const run = async (now?: string) => {
      await db.exec("reset role");
      await db.query(
        "select hamid_private.run_workflows(coalesce($1::timestamptz,clock_timestamp()),50)",
        [now ?? null],
      );
      await db.exec("set role authenticated");
    };
    await run();
    await run();
    assert.equal(
      (
        await db.query(
          "select * from public.workflow_runs where rule_id=$1 and status='completed'",
          [rule],
        )
      ).rows.length,
      1,
      JSON.stringify(
        (
          await db.query(
            "select source_key,status,reason from public.workflow_runs",
          )
        ).rows,
      ),
    );
    const id = crypto.randomUUID();
    await command({
      action: "save_recurring",
      record: {
        id,
        name: "Fixture retainer",
        kind: "Retainer",
        currency: "USD",
        amount: "1200",
        profileId: profile,
        clientId: client,
        projectId: null,
        category: "Retainer",
        startsOn: date,
        nextDue: date,
        endsOn: "",
        cadence: "Monthly",
        enabled: true,
        details: { terms: "Review before issuing" },
      },
      confirmed: true,
    });
    await db.exec("reset role");
    await db.exec(
      "select hamid_private.run_business_recurring();select hamid_private.run_business_recurring()",
    );
    await db.exec("set role authenticated");
    assert.equal(
      (
        await db.query(
          "select * from public.commercial_documents where invoice_type='Retainer' and status='Draft' and document_number is null",
        )
      ).rows.length,
      1,
    );
    assert.equal((await read("retainers")).rows[0].last_error, null);
    const inv = await invoice("100"),
      follow = crypto.randomUUID();
    await saveRule(follow, {
      ...config,
      trigger: "business_invoice_overdue",
      actions: [
        {
          type: "payment_followup",
          message: "Private follow-up draft. No message sent.",
        },
      ],
    });
    const tomorrow = new Date(Date.now() + 86400000).toISOString();
    await run(tomorrow);
    await run(tomorrow);
    assert.equal(
      (
        await db.query(
          "select * from public.workflow_runs where rule_id=$1 and status='completed'",
          [follow],
        )
      ).rows.length,
      1,
    );
    assert.equal(
      (
        await db.query(
          "select * from public.crm_activities where client_id=$1 and type='Internal note'",
          [client],
        )
      ).rows.length,
      1,
    );
    assert.equal((await read("invoices", inv)).rows[0].status, "Issued");
    await db.exec("reset role");
    assert.equal(
      (
        await db.query<{ d: string }>(
          "select hamid_private.business_next_date(hamid_private.business_next_date('2027-01-31','Monthly',31,1),'Monthly',31,1)::text d",
        )
      ).rows[0].d,
      "2027-03-31",
    );
    await db.exec("set role authenticated");
    await assert.rejects(
      db.exec("select hamid_private.phase04_tick()"),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
