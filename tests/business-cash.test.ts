import test from "node:test";
import assert from "node:assert/strict";
import { businessFixture } from "./helpers/business";
import { dec } from "../src/lib/business/money";
test("Verified cash, atomic allocations, advances, partial refunds, credit notes and paid expenses reconcile without changing original evidence", async () => {
  const f = await businessFixture(),
    { db, read, command, client, profile, date } = f;
  try {
    const a = await f.invoice("500"),
      b = await f.invoice("300"),
      foreignCurrency = await f.invoice("100", "PKR"),
      id = crypto.randomUUID(),
      record = {
        id,
        clientId: client,
        profileId: profile,
        currency: "USD",
        amount: "1000",
        fee: "10",
        method: "Bank transfer",
        reference: "fixture-reference",
        receivedAt: new Date().toISOString(),
        notes: "Verified statement",
      };
    await command({ action: "save_payment", record });
    await assert.rejects(
      command({
        action: "allocate_payment",
        id,
        allocations: [{ invoiceId: a, amount: "500" }],
        confirmed: true,
      }),
      /Confirm/,
    );
    await command({ action: "confirm_payment", id, confirmed: true });
    await assert.rejects(
      command({
        action: "save_payment",
        record: { ...record, amount: "2000" },
      }),
      /pending/,
    );
    await assert.rejects(
      command({
        action: "allocate_payment",
        id,
        allocations: [{ invoiceId: foreignCurrency, amount: "10" }],
        confirmed: true,
      }),
      /currency/,
    );
    const allocate = (allocations: unknown[]) =>
      command({ action: "allocate_payment", id, allocations, confirmed: true });
    await assert.rejects(
      allocate([{ invoiceId: a, amount: "501" }]),
      /outstanding/,
    );
    await assert.rejects(
      allocate([
        { invoiceId: a, amount: "1" },
        { invoiceId: a, amount: "1" },
      ]),
      /Duplicate/,
    );
    await allocate([
      { invoiceId: a, amount: "500" },
      { invoiceId: b, amount: "300" },
    ]);
    assert.ok(
      dec(String((await read("payments", id)).rows[0].unapplied)).eq(200),
    );
    assert.equal((await read("invoices", a)).rows[0].paymentState, "Settled");
    await assert.rejects(
      command({
        action: "document_transition",
        id: a,
        status: "Voided",
        reason: "Fixture",
        confirmed: true,
      }),
      /Release/,
    );
    const refund = {
      action: "refund_payment",
      id,
      newId: crypto.randomUUID(),
      amount: "300",
      date,
      reason: "Partial refund completed",
      reference: "refundfixture",
      reverse: false,
      releases: [],
      confirmed: true,
    };
    await assert.rejects(command(refund), /Release/);
    await command({ ...refund, releases: [{ invoiceId: b, amount: "100" }] });
    assert.ok(dec(String((await read("invoices", b)).rows[0].balance)).eq(100));
    const credit = crypto.randomUUID();
    await command({
      action: "save_draft",
      record: {
        id: credit,
        kind: "credit_note",
        clientId: client,
        profileId: profile,
        currency: "USD",
        projectId: null,
        leadId: null,
        sourceId: b,
        date,
        dueDate: "",
        discountRate: "0",
        invoiceType: "Standard",
        details: { terms: "Agreed reduction" },
        items: [
          {
            id: crypto.randomUUID(),
            serviceId: null,
            description: "Agreed reduction",
            quantity: "1",
            unit: "credit",
            unitPrice: "100",
            lineDiscount: "0",
            taxRate: "0",
          },
        ],
      },
    });
    await command({
      action: "document_transition",
      id: credit,
      status: "Issued",
      reason: "Reviewed",
      confirmed: true,
    });
    assert.ok(dec(String((await read("invoices", b)).rows[0].balance)).eq(0));
    const expense = crypto.randomUUID();
    await command({
      action: "save_expenses",
      record: {
        id: expense,
        name: "Fixture hosting",
        category: "Software",
        currency: "USD",
        amount: "50",
        date,
        paidDate: "",
        clientId: null,
        projectId: null,
        details: {},
      },
    });
    let report = (await read("revenue")).summary.currencies as Record<
      string,
      string
    >[];
    let usd = report.find((s) => s.currency === "USD")!;
    assert.ok(dec(usd.collected).eq(700));
    assert.ok(dec(usd.paidExpenses).eq(0));
    assert.ok(dec(usd.recordedExpenses).eq(50));
    await command({
      action: "expense_transition",
      id: expense,
      status: "Paid",
      date,
      reason: "Card receipt verified",
    });
    report = (await read("revenue")).summary.currencies as Record<
      string,
      string
    >[];
    usd = report.find((s) => s.currency === "USD")!;
    assert.ok(dec(usd.contribution).eq(640));
    assert.ok(dec(usd.invoiced).eq(700));
    await assert.rejects(
      command({
        action: "save_expenses",
        record: {
          id: expense,
          name: "Changed",
          category: "Software",
          currency: "USD",
          amount: "1",
          date,
          paidDate: "",
          clientId: null,
          projectId: null,
          details: {},
        },
      }),
      /unpaid/,
    );
    await assert.rejects(
      db.query("delete from public.payment_refunds where payment_id=$1", [id]),
      /permission denied/,
    );
    await command({
      action: "document_transition",
      id: credit,
      status: "Voided",
      reason: "Reviewed credit correction",
      confirmed: true,
    });
    assert.ok(dec(String((await read("invoices", b)).rows[0].balance)).eq(100));
  } finally {
    await db.close();
  }
});
