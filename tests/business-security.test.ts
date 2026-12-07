import test from "node:test";
import assert from "node:assert/strict";
import { businessFixture } from "./helpers/business";
test("All business tables deny anonymous, forged-owner and cross-workspace access; commands reject cross-client and issuer allocation", async () => {
  const f = await businessFixture(),
    { db, w, client, profile, command } = f;
  try {
    const invoice = await f.invoice("100"),
      other = crypto.randomUUID(),
      payment = crypto.randomUUID();
    await command({
      action: "save_clients",
      record: {
        id: other,
        name: "Other fixture client",
        kind: "Company",
        status: "Active",
        details: {},
      },
    });
    await command({
      action: "save_payment",
      record: {
        id: payment,
        clientId: other,
        profileId: profile,
        currency: "USD",
        amount: "100",
        fee: "0",
        method: "Transfer",
        reference: "",
        receivedAt: new Date().toISOString(),
        notes: "",
      },
    });
    await command({ action: "confirm_payment", id: payment, confirmed: true });
    await assert.rejects(
      command({
        action: "allocate_payment",
        id: payment,
        allocations: [{ invoiceId: invoice, amount: "100" }],
        confirmed: true,
      }),
      /client, sender and currency/,
    );
    const tables = [
      "business_settings",
      "business_profiles",
      "clients",
      "client_contacts",
      "service_catalog",
      "opportunities",
      "crm_activities",
      "financial_audit_events",
      "commercial_documents",
      "commercial_items",
      "project_change_requests",
      "payments",
      "payment_allocations",
      "payment_refunds",
      "business_expenses",
      "client_documents",
      "business_recurring",
      "business_recurring_runs",
    ];
    for (const table of tables) {
      await assert.rejects(
        db.exec("delete from public." + table),
        /permission denied/,
      );
    }
    await db.exec("reset role");
    const stranger = crypto.randomUUID();
    await db.query(
      "insert into auth.users(id,email) values($1,'stranger@test.invalid')",
      [stranger],
    );
    const otherWorkspace = (
      await db.query<{ id: string }>(
        "select public.hamid_provision_founder($1,'Other') id",
        [stranger],
      )
    ).rows[0].id;
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      stranger,
    ]);
    await db.exec("set role authenticated");
    for (const table of tables)
      assert.equal(
        (await db.exec("select * from public." + table))[0].rows.length,
        0,
        table,
      );
    await assert.rejects(
      db.query("select public.hamid_business_read($1,'payments',$2)", [
        w,
        payment,
      ]),
      /denied/,
    );
    await assert.rejects(
      db.query("select public.hamid_business_copilot($1,'outstanding')", [w]),
      /denied/,
    );
    const ownRead = async () =>
      (
        await db.query<{ r: { revision: number } }>(
          "select public.hamid_business_read($1,'profiles') r",
          [otherWorkspace],
        )
      ).rows[0].r;
    await assert.rejects(
      db.query("select public.hamid_business_command($1,$2,$3,$4::jsonb)", [
        otherWorkspace,
        (await ownRead()).revision,
        crypto.randomUUID(),
        JSON.stringify({
          action: "save_contacts",
          record: {
            id: crypto.randomUUID(),
            clientId: client,
            name: "Cross scope",
            details: {},
          },
        }),
      ]),
      /outside this workspace/,
    );
    await db.exec("reset role;set role anon");
    for (const table of tables)
      await assert.rejects(
        db.exec("select * from public." + table),
        /permission denied/,
      );
    await assert.rejects(
      db.query("select public.hamid_business_command($1,0,$2,'{}')", [
        w,
        crypto.randomUUID(),
      ]),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
