import test from "node:test";
import assert from "node:assert/strict";
import { businessFixture } from "./helpers/business";
import { dec } from "../src/lib/business/money";
test("Competing financial writes reject stale revisions and retry to unique issue numbers; quote revisions share one billing ceiling", async () => {
  const f = await businessFixture(),
    { db, command, read, profile, client, date } = f;
  try {
    const ids = [crypto.randomUUID(), crypto.randomUUID()],
      line = {
        id: crypto.randomUUID(),
        serviceId: null,
        description: "Fixture work",
        quantity: "1",
        unit: "service",
        unitPrice: "100",
        lineDiscount: "0",
        taxRate: "0",
      },
      draft = {
        kind: "invoice",
        clientId: client,
        profileId: profile,
        projectId: null,
        leadId: null,
        sourceId: null,
        currency: "USD",
        date,
        dueDate: "",
        discountRate: "0",
        invoiceType: "Standard",
        details: {},
        items: [line],
      };
    for (const id of ids)
      await command({
        action: "save_draft",
        record: { ...draft, id, items: [{ ...line, id: crypto.randomUUID() }] },
      });
    const revision = (await read("profiles")).revision,
      commands = ids.map((id) => ({
        action: "document_transition",
        id,
        status: "Issued",
        reason: "Reviewed",
        confirmed: true,
      })),
      results = await Promise.allSettled(
        commands.map((c) => command(c, crypto.randomUUID(), revision)),
      );
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    const failed = results.findIndex((r) => r.status === "rejected");
    await command(commands[failed]);
    const numbers = (await read("invoices")).rows.map((r) => r.document_number);
    assert.equal(new Set(numbers).size, 2);
    const quote = crypto.randomUUID();
    await command({
      action: "save_draft",
      record: {
        ...draft,
        id: quote,
        kind: "quote",
        items: [{ ...line, id: crypto.randomUUID(), unitPrice: "1000" }],
      },
    });
    await command({
      action: "document_transition",
      id: quote,
      status: "Issued",
      reason: "Reviewed",
      confirmed: true,
    });
    await command({
      action: "document_transition",
      id: quote,
      status: "Accepted",
      reason: "Written acceptance",
      confirmed: true,
    });
    const deposit = crypto.randomUUID();
    await command({
      action: "save_draft",
      record: {
        ...draft,
        id: deposit,
        sourceId: quote,
        items: [{ ...line, id: crypto.randomUUID(), unitPrice: "600" }],
        invoiceType: "Deposit",
      },
    });
    await command({
      action: "document_transition",
      id: deposit,
      status: "Issued",
      reason: "Reviewed",
      confirmed: true,
    });
    const revised = crypto.randomUUID();
    await command({ action: "revise_document", id: quote, newId: revised });
    await command({
      action: "document_transition",
      id: revised,
      status: "Issued",
      reason: "Reviewed revision",
      confirmed: true,
    });
    await command({
      action: "document_transition",
      id: revised,
      status: "Accepted",
      reason: "Written revised acceptance",
      confirmed: true,
    });
    const final = crypto.randomUUID();
    await command({
      action: "save_draft",
      record: {
        ...draft,
        id: final,
        sourceId: revised,
        items: [{ ...line, id: crypto.randomUUID(), unitPrice: "500" }],
        invoiceType: "Final",
      },
    });
    await assert.rejects(
      command({
        action: "document_transition",
        id: final,
        status: "Issued",
        reason: "Reviewed",
        confirmed: true,
      }),
      /remaining accepted quote/,
    );
    await command({
      action: "save_draft",
      record: {
        ...draft,
        id: final,
        sourceId: revised,
        items: [{ ...line, id: crypto.randomUUID(), unitPrice: "400" }],
        invoiceType: "Final",
      },
    });
    await command({
      action: "document_transition",
      id: final,
      status: "Issued",
      reason: "Reviewed",
      confirmed: true,
    });
    assert.ok(
      dec(String((await read("invoices", final)).rows[0].grand_total)).eq(400),
    );
    const audit = (
      await db.query<{ metadata: { reason?: string } }>(
        "select metadata from public.financial_audit_events where entity_id=$1 and action='decision'",
        [quote],
      )
    ).rows;
    assert.ok(audit.some((r) => r.metadata.reason === "Written acceptance"));
    await db.exec("reset role");
    await assert.rejects(
      db.query("select hamid_private.calculate_commercial('USD',$1::jsonb,0)", [
        JSON.stringify([{ ...line, quantity: "1.0000001" }]),
      ]),
      /six decimal/,
    );
  } finally {
    await db.close();
  }
});
