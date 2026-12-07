import { testDatabase } from "./database";
export async function businessFixture() {
  const db = await testDatabase(),
    owner = crypto.randomUUID();
  await db.query(
    "insert into auth.users(id,email) values($1,'finance@test.invalid')",
    [owner],
  );
  const w = (
    await db.query<{ id: string }>(
      "select public.hamid_provision_founder($1,'Finance fixture') id",
      [owner],
    )
  ).rows[0].id;
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    owner,
  ]);
  await db.exec("set role authenticated");
  const read = async (resource: string, id?: string, filters: unknown = {}) =>
    (
      await db.query<{
        r: import("../../src/lib/business/domain").BusinessPage;
      }>("select public.hamid_business_read($1,$2,$3,0,'',$4::jsonb) r", [
        w,
        resource,
        id ?? null,
        JSON.stringify(filters),
      ])
    ).rows[0].r;
  const command = async (c: unknown, op = crypto.randomUUID(), rev?: number) =>
    (
      await db.query<{ r: { id: string } }>(
        "select public.hamid_business_command($1,$2,$3,$4::jsonb) r",
        [w, rev ?? (await read("profiles")).revision, op, JSON.stringify(c)],
      )
    ).rows[0].r;
  const profile = crypto.randomUUID(),
    client = crypto.randomUUID(),
    date = (await db.query<{ d: string }>("select current_date::text d"))
      .rows[0].d;
  await command({
    action: "save_profiles",
    record: {
      id: profile,
      name: "Fixture sender",
      currency: "USD",
      prefix: "TEST",
      active: true,
      details: { email: "sender@test.invalid", address: "Fixture address" },
    },
  });
  await command({
    action: "save_clients",
    record: {
      id: client,
      name: "Fixture client",
      kind: "Company",
      status: "Active",
      details: { email: "client@test.invalid" },
    },
  });
  const invoice = async (amount: string, currency = "USD") => {
    const id = crypto.randomUUID();
    await command({
      action: "save_draft",
      record: {
        id,
        kind: "invoice",
        clientId: client,
        profileId: profile,
        currency,
        projectId: null,
        leadId: null,
        sourceId: null,
        date,
        dueDate: date,
        discountRate: "0",
        details: { terms: "Fixture terms" },
        invoiceType: "Standard",
        items: [
          {
            id: crypto.randomUUID(),
            serviceId: null,
            description: "Fixture work",
            quantity: "1",
            unit: "service",
            unitPrice: amount,
            lineDiscount: "0",
            taxRate: "0",
          },
        ],
      },
    });
    await command({
      action: "document_transition",
      id,
      status: "Issued",
      reason: "Reviewed",
      confirmed: true,
    });
    return id;
  };
  return { db, w, owner, profile, client, date, read, command, invoice };
}
