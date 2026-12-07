import test from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "./helpers/database";
test("Business foundation persists CRM, contacts, conversion, exact prices and owner-only history with replay protection", async () => {
  const db = await testDatabase(),
    owner = "11111111-1111-4111-8111-111111111111",
    stranger = "22222222-2222-4222-8222-222222222222";
  try {
    await db.query(
      "insert into auth.users(id,email) values($1,'owner@test.invalid'),($2,'stranger@test.invalid')",
      [owner, stranger],
    );
    const w = (
      await db.query<{ id: string }>(
        "select public.hamid_provision_founder($1,'Owner') id",
        [owner],
      )
    ).rows[0].id;
    await db.query("select public.hamid_provision_founder($1,'Other')", [
      stranger,
    ]);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      owner,
    ]);
    await db.exec("set role authenticated");
    const read = async (resource = "leads", id?: string) =>
      (
        await db.query<{
          r: {
            revision: number;
            rows: { id: string; amount: string; client_id: string }[];
            detail: { interactions: unknown[] };
          };
        }>("select public.hamid_business_read($1,$2,$3) r", [
          w,
          resource,
          id ?? null,
        ])
      ).rows[0].r;
    const command = async (
      c: unknown,
      op = crypto.randomUUID(),
      revision?: number,
    ) =>
      db.query("select public.hamid_business_command($1,$2,$3,$4::jsonb)", [
        w,
        revision ?? (await read()).revision,
        op,
        JSON.stringify(c),
      ]);
    const service = crypto.randomUUID(),
      lead = crypto.randomUUID(),
      client = crypto.randomUUID();
    await command({
      action: "save_services",
      record: {
        id: service,
        name: "Website",
        currency: "USD",
        amount: "0.10",
        category: "Web",
        billingModel: "Fixed price",
        active: true,
        details: { deliverables: "Working website" },
      },
    });
    assert.equal((await read("services")).rows[0].amount, "0.100000");
    const record = {
      id: lead,
      name: "Isolated test company",
      stage: "Qualified",
      currency: "USD",
      amount: "1000.00",
      priority: "High",
      followUp: null,
      details: {
        email: "client@test.invalid",
        contactName: "Client contact",
        serviceIds: [service],
      },
    };
    await command({ action: "save_leads", record });
    await command({
      action: "interaction",
      id: crypto.randomUUID(),
      leadId: lead,
      clientId: null,
      type: "Meeting",
      summary: "Test meeting",
      occurredAt: new Date().toISOString(),
      followUp: new Date(Date.now() + 3600000).toISOString(),
      stage: "Negotiation",
      createTask: true,
    });
    assert.equal((await read("leads", lead)).detail.interactions.length, 1);
    assert.equal((await db.query("select * from public.tasks")).rows.length, 1);
    const revision = (await read()).revision,
      op = crypto.randomUUID(),
      convert = {
        action: "convert_lead",
        id: lead,
        clientId: null,
        newClientId: client,
      };
    await command(convert, op, revision);
    await command(convert, op, revision);
    await command({ ...convert, newClientId: crypto.randomUUID() });
    assert.equal((await read("clients")).rows.length, 1);
    assert.equal((await read()).rows[0].client_id, client);
    await command({
      action: "save_contacts",
      record: {
        id: crypto.randomUUID(),
        clientId: client,
        name: "Finance contact",
        details: { role: "Finance" },
      },
    });
    await command({
      action: "save_contacts",
      record: {
        id: crypto.randomUUID(),
        clientId: client,
        name: "Project contact",
        details: { role: "Project lead" },
      },
    });
    assert.equal((await read("contacts")).rows.length, 2);
    await assert.rejects(
      command(
        { action: "settings", currency: "PKR", timezone: "Asia/Karachi" },
        crypto.randomUUID(),
        revision,
      ),
      /changed/,
    );
    await assert.rejects(
      db.query("update public.clients set name='Uncontrolled edit'"),
      /permission denied/,
    );
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      stranger,
    ]);
    await db.exec("set role authenticated");
    assert.equal(
      (await db.query("select * from public.clients")).rows.length,
      0,
    );
    await assert.rejects(read(), /denied/);
    await db.exec("reset role;set role anon");
    await assert.rejects(
      db.query("select * from public.clients"),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
