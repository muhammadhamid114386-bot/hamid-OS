import test from "node:test";
import assert from "node:assert/strict";
import { businessFixture } from "./helpers/business";
import {
  businessFactsSchema,
  businessActionSchema,
} from "../src/lib/business/copilot-schema";
import {
  localBusinessAnswer,
  materializeBusinessAction,
} from "../src/lib/business/copilot";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { actionSchema } from "../src/lib/assistant-actions";
test("Business copilot receives scoped decimal aggregates and safe IDs, excludes private contact and banking facts, and cannot propose financial execution", async () => {
  const { db, w, read, invoice, command, profile, client } =
    await businessFixture();
  try {
    await command({
      action: "save_profiles",
      record: {
        id: profile,
        name: "Fixture sender",
        currency: "USD",
        prefix: "TEST",
        active: true,
        details: {
          email: "private@test.invalid",
          address: "Private address",
          paymentInstructions: "PRIVATE-BANK-ACCOUNT-DO-NOT-SEND",
          notes: "PRIVATE-NOTE",
        },
      },
    });
    await invoice("125.50");
    const raw = (
        await db.query<{ r: unknown }>(
          "select public.hamid_business_copilot($1,'invoice outstanding') r",
          [w],
        )
      ).rows[0].r,
      facts = businessFactsSchema.parse(raw),
      serialized = JSON.stringify(facts);
    for (const forbidden of [
      "PRIVATE-BANK",
      "PRIVATE-NOTE",
      "private@test.invalid",
      "Private address",
    ])
      assert.ok(!serialized.includes(forbidden));
    assert.match(
      localBusinessAnswer("What is my business outstanding?", facts)!,
      /USD 125\.50/,
    );
    assert.equal(localBusinessAnswer("Draft a client invoice", facts), null);
    for (const forbidden of [
      "confirm_payment",
      "refund_payment",
      "issue_invoice",
      "void_invoice",
      "allocate_payment",
      "change_bank",
      "send_email",
    ])
      assert.equal(
        actionSchema.safeParse({ type: forbidden, id: crypto.randomUUID() })
          .success,
        false,
      );
    assert.equal(
      businessActionSchema.safeParse({
        type: "business_draft",
        draft: {
          kind: "invoice",
          quoteId: crypto.randomUUID(),
          status: "Issued",
        },
      }).success,
      false,
    );
    const dashboard = await read("dashboard");
    assert.ok(Array.isArray(dashboard.detail?.monthly));
    assert.ok(Array.isArray(dashboard.detail?.aging));
    const ranked = (
      await db.query<{
        r: { rows: { name: string; amount: string }[]; total: number };
      }>(
        "select public.hamid_business_read($1,'clients',null,0,'',$2::jsonb,'amount') r",
        [w, JSON.stringify({ financeMetric: "outstanding", currency: "USD" })],
      )
    ).rows[0].r;
    assert.equal(ranked.total, 1);
    assert.equal(ranked.rows[0].name, "Fixture client");
    assert.equal(Number(ranked.rows[0].amount), 125.5);
    const service = crypto.randomUUID();
    await command({
      action: "save_services",
      record: {
        id: service,
        name: "Priced fixture service",
        category: "Web",
        billingModel: "Fixed price",
        currency: "USD",
        amount: "321.25",
        active: true,
        details: {},
      },
    });
    const adapter = {
      rpc: async (name: string, args: Record<string, unknown>) => {
        const query =
          name === "hamid_business_copilot"
            ? "select public.hamid_business_copilot($1,$2) r"
            : "select public.hamid_business_read($1,$2,$3) r";
        const params =
          name === "hamid_business_copilot"
            ? [args.p_workspace, args.p_message]
            : [args.p_workspace, args.p_resource, args.p_id ?? null];
        return {
          data: (await db.query<{ r: unknown }>(query, params)).rows[0].r,
          error: null,
        };
      },
    } as unknown as SupabaseClient<Database>;
    const draft = await materializeBusinessAction(
      adapter,
      w,
      {
        type: "business_draft",
        draft: {
          kind: "quote",
          clientId: client,
          profileId: profile,
          serviceId: service,
          scope: "Reviewed fixture scope",
        },
      },
      crypto.randomUUID(),
    );
    assert.equal(draft.command.action, "save_draft");
    if (draft.command.action === "save_draft")
      assert.equal(Number(draft.command.record.items[0].unitPrice), 321.25);
    assert.ok(!draft.preview.includes("PRIVATE-BANK"));
    await assert.rejects(
      materializeBusinessAction(
        adapter,
        w,
        {
          type: "business_draft",
          draft: {
            kind: "quote",
            clientId: crypto.randomUUID(),
            profileId: profile,
            serviceId: service,
            scope: "No target",
          },
        },
        crypto.randomUUID(),
      ),
      /active client/,
    );
    const lead = crypto.randomUUID(),
      followUp = new Date(Date.now() + 86400000).toISOString();
    await command({
      action: "save_leads",
      record: {
        id: lead,
        name: "Lead fixture",
        stage: "Qualified",
        currency: "USD",
        amount: "10",
        priority: "Medium",
        followUp,
        details: {},
      },
    });
    const followup = await materializeBusinessAction(
      adapter,
      w,
      {
        type: "business_draft",
        draft: {
          kind: "followup",
          leadId: lead,
          clientId: null,
          message: "A reviewed private follow-up draft.",
        },
      },
      crypto.randomUUID(),
    );
    assert.equal(followup.command.action, "interaction");
    if (followup.command.action === "interaction")
      assert.equal(
        new Date(followup.command.followUp!).getTime(),
        new Date(followUp).getTime(),
      );
  } finally {
    await db.close();
  }
});
