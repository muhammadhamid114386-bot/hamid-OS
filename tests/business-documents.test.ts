import test from "node:test";
import assert from "node:assert/strict";
import { testDatabase } from "./helpers/database";
import {
  calculateDocument,
  dec,
  type CommercialLine,
} from "../src/lib/business/money";
test("SQL commercial calculations match precise client previews across currencies and rounding boundaries", async () => {
  const db = await testDatabase();
  try {
    for (const currency of ["USD", "PKR", "JPY", "KWD"] as const)
      for (const price of ["0.10", "100.005", "9999.999999"]) {
        const items: CommercialLine[] = [
            {
              id: crypto.randomUUID(),
              serviceId: null,
              description: "Long fixture scope",
              quantity: "2.125",
              unit: "hours",
              unitPrice: price,
              lineDiscount: "0",
              taxRate: "15.5",
            },
          ],
          expected = calculateDocument(currency, items, "7.5");
        const actual = (
          await db.query<{ r: ReturnType<typeof calculateDocument> }>(
            "select hamid_private.calculate_commercial($1,$2::jsonb,$3::numeric) r",
            [currency, JSON.stringify(items), "7.5"],
          )
        ).rows[0].r;
        for (const key of [
          "subtotal",
          "discountTotal",
          "taxTotal",
          "grandTotal",
        ] as const)
          assert.ok(dec(actual[key]).eq(expected[key]), currency + " " + key);
      }
  } finally {
    await db.close();
  }
});
test("Quotes and invoices preserve issued facts, sequence safely, revise history and convert to existing project architecture once", async () => {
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
    const rev = async () =>
      (
        await db.query<{ r: { revision: number } }>(
          "select public.hamid_business_read($1,'profiles') r",
          [w],
        )
      ).rows[0].r.revision;
    const command = async (
      c: unknown,
      op = crypto.randomUUID(),
      revision?: number,
    ) =>
      db.query("select public.hamid_business_command($1,$2,$3,$4::jsonb)", [
        w,
        revision ?? (await rev()),
        op,
        JSON.stringify(c),
      ]);
    const client = crypto.randomUUID(),
      profile = crypto.randomUUID(),
      quote = crypto.randomUUID(),
      project = crypto.randomUUID(),
      date = (await db.query<{ d: string }>("select current_date::text d"))
        .rows[0].d;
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
    await command({
      action: "save_profiles",
      record: {
        id: profile,
        name: "Fixture sender",
        currency: "USD",
        prefix: "TEST",
        active: true,
        details: {
          email: "sender@test.invalid",
          address: "Isolated test address",
        },
      },
    });
    const line = {
        id: crypto.randomUUID(),
        serviceId: null,
        description: "Website delivery",
        quantity: "1",
        unit: "service",
        unitPrice: "800",
        lineDiscount: "0",
        taxRate: "0",
      },
      draft = {
        id: quote,
        kind: "quote",
        profileId: profile,
        clientId: client,
        projectId: null,
        leadId: null,
        sourceId: null,
        currency: "USD",
        date,
        dueDate: date,
        discountRate: "0",
        items: [line],
        details: { scope: "Website scope", terms: "Manual acceptance" },
        invoiceType: "Standard",
      };
    await command({ action: "save_draft", record: draft });
    const operation = crypto.randomUUID(),
      revision = await rev();
    await command(
      {
        action: "document_transition",
        id: quote,
        status: "Issued",
        reason: "Reviewed",
        confirmed: true,
      },
      operation,
      revision,
    );
    await command(
      {
        action: "document_transition",
        id: quote,
        status: "Issued",
        reason: "Reviewed",
        confirmed: true,
      },
      operation,
      revision,
    );
    const issued = (
      await db.query<{ snapshot: unknown; document_number: string }>(
        "select snapshot,document_number from public.commercial_documents where id=$1",
        [quote],
      )
    ).rows[0];
    assert.match(issued.document_number, /TEST-Q-\d{4}-00001/);
    const snapshot = JSON.stringify(issued.snapshot);
    await assert.rejects(
      command({
        action: "save_draft",
        record: { ...draft, items: [{ ...line, unitPrice: "900" }] },
      }),
      /draft/,
    );
    await command({
      action: "save_clients",
      record: {
        id: client,
        name: "Renamed client",
        kind: "Company",
        status: "Active",
        details: {},
      },
    });
    assert.equal(
      JSON.stringify(
        (
          await db.query<{ snapshot: unknown }>(
            "select snapshot from public.commercial_documents where id=$1",
            [quote],
          )
        ).rows[0].snapshot,
      ),
      snapshot,
    );
    await command({
      action: "document_transition",
      id: quote,
      status: "Accepted",
      reason: "Founder recorded written acceptance",
      confirmed: true,
    });
    const conversion = {
      action: "quote_project",
      id: quote,
      projectId: project,
      name: "Website delivery",
      milestones: ["Design", "Build"],
      target: "",
    };
    await command(conversion);
    await command({ ...conversion, projectId: crypto.randomUUID() });
    assert.equal(
      (
        await db.query("select * from public.projects where quote_id=$1", [
          quote,
        ])
      ).rows.length,
      1,
    );
    assert.equal(
      (
        await db.query(
          "select * from public.project_milestones where project_id=$1",
          [project],
        )
      ).rows.length,
      2,
    );
    assert.equal(
      (
        await db.query<{
          r: { detail: { milestones: unknown[]; tasks: unknown[] } };
        }>("select public.hamid_business_read($1,'projects',$2) r", [
          w,
          project,
        ])
      ).rows[0].r.detail.milestones.length,
      2,
    );
    const revised = crypto.randomUUID();
    await command({ action: "revise_document", id: quote, newId: revised });
    assert.equal(
      (
        await db.query<{ version: number }>(
          "select version from public.commercial_documents where id=$1",
          [revised],
        )
      ).rows[0].version,
      2,
    );
    const invoice = crypto.randomUUID();
    await command({
      action: "save_draft",
      record: {
        ...draft,
        id: invoice,
        kind: "invoice",
        sourceId: quote,
        projectId: project,
        items: [{ ...line, id: crypto.randomUUID(), unitPrice: "300" }],
        invoiceType: "Deposit",
      },
    });
    await command({
      action: "document_transition",
      id: invoice,
      status: "Issued",
      reason: "Reviewed",
      confirmed: true,
    });
    await db.exec("reset role");
    assert.equal(
      (
        await db.query<{ balance: string }>(
          "select hamid_private.invoice_balance($1)::text balance",
          [invoice],
        )
      ).rows[0].balance,
      "300.000000",
    );
    await db.exec("set role authenticated");
    await assert.rejects(
      db.query(
        "update public.commercial_documents set status='Paid' where id=$1",
        [invoice],
      ),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
