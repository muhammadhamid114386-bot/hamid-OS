import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../supabase/database.types";
import { databaseError } from "../supabase/workspace";
import {
  businessFactsSchema,
  businessActionSchema,
  type BusinessFacts,
} from "./copilot-schema";
import {
  businessCommandSchema,
  type BusinessCommand,
  type BusinessPage,
  type CommercialDraft,
} from "./domain";
import { money, dec, type Currency } from "./money";
export async function businessFacts(
  client: SupabaseClient<Database>,
  workspace: string,
  message: string,
) {
  const { data, error } = await client.rpc("hamid_business_copilot", {
    p_workspace: workspace,
    p_message: message,
  });
  if (error) databaseError(error);
  return businessFactsSchema.parse(data);
}
export function localBusinessAnswer(message: string, facts: BusinessFacts) {
  const s = message.toLowerCase(),
    roman =
      /\b(kitn|kitna|kitni|mera|meri|mery|bata|baqaya|wasool|raqam|kharcha|karobar|hay|hy)\w*\b/.test(
        s,
      );
  if (
    /\b(create|draft|prepare|make|banao|bana|likho|write|plan|suggest|help)\b/.test(
      s,
    )
  )
    return null;
  if (/follow.?up|lead.*due|due.*lead/.test(s)) {
    const due = facts.leads.filter(
      (l) => l.follow_up_at && new Date(l.follow_up_at) <= new Date(),
    );
    return due.length
      ? (roman ? "Follow-up due hain: " : "Follow-ups due: ") +
          due.map((l) => l.name + " · " + l.stage).join("; ")
      : roman
        ? "Is bounded view mein koi lead follow-up due nahi hai."
        : "No lead follow-up is due in the current bounded view.";
  }
  if (
    /\b(show|list|dikhao)\b/.test(s) &&
    /invoice/.test(s) &&
    /overdue|outstanding|unpaid/.test(s)
  ) {
    const rows = facts.invoices.filter(
      (i) =>
        !s.includes("overdue") || (i.due_date && i.due_date < facts.summary.to),
    );
    return rows.length
      ? rows
          .map(
            (i) =>
              i.name +
              " · " +
              money(i.balance, i.currency as Currency) +
              " outstanding · " +
              (i.due_date ?? "No due date"),
          )
          .join("\n") +
          "\nUp to 8 relevant invoices; open Invoices for the full paginated list."
      : "No matching invoices in this bounded view. Open Invoices to inspect the full list.";
  }
  const key = /overdue|late invoice/.test(s)
    ? "overdue"
    : /outstanding|unpaid|baqaya/.test(s)
      ? "outstanding"
      : /expense|kharcha/.test(s)
        ? "paidExpenses"
        : /pipeline/.test(s)
          ? "pipeline"
          : /collected|collection|received|wasool|revenue|payment.*total/.test(
                s,
              )
            ? "collected"
            : null;
  if (!key) return null;
  const title = {
    overdue: "Current overdue",
    outstanding: "Current invoice outstanding",
    paidExpenses: "Cash expenses paid this period",
    pipeline: "Current open pipeline",
    collected: "Verified collections less refunds this period",
  }[key];
  const values = facts.summary.currencies.map((c) =>
    money(c[key], c.currency as Currency),
  );
  return (
    title +
    ": " +
    (values.join("; ") ||
      (roman ? "abhi koi financial record nahi" : "no financial records yet")) +
    ". " +
    (roman
      ? "Currencies alag hain. Cash aur issued invoice totals alag metrics hain."
      : "Currencies are separate. Cash and issued invoice values are separate measures.") +
    " Period: " +
    facts.summary.from +
    " to " +
    facts.summary.to +
    "."
  );
}
export async function localClientRanking(
  client: SupabaseClient<Database>,
  workspace: string,
  message: string,
  facts: BusinessFacts,
) {
  if (
    !/highest|biggest|sab se zyada|sab say zyada/i.test(message) ||
    !/client/i.test(message) ||
    /draft|create|prepare|banao/i.test(message)
  )
    return null;
  const metric = /outstanding|unpaid|baqaya/i.test(message)
    ? "outstanding"
    : /collect|receiv|payment|wasool/i.test(message)
      ? "collected"
      : null;
  if (!metric) return null;
  const currencies = facts.summary.currencies
    .map((c) => c.currency)
    .filter(
      (c) =>
        !/\b(USD|PKR|EUR|GBP|AED|SAR|CAD|AUD|JPY|KWD|BHD)\b/i.test(message) ||
        new RegExp("\\b" + c + "\\b", "i").test(message),
    );
  const rows = await Promise.all(
    currencies.map(async (currency) => {
      const { data, error } = await client.rpc("hamid_business_read", {
        p_workspace: workspace,
        p_resource: "clients",
        p_filters: { financeMetric: metric, currency },
        p_sort: "amount",
      });
      if (error) databaseError(error);
      const top = (data as unknown as BusinessPage).rows[0];
      return top && dec(String(top.amount)).gt(0)
        ? top.name +
            " · " +
            money(String(top.amount), currency as Currency) +
            " " +
            metric
        : null;
    }),
  );
  return (
    rows.filter(Boolean).join("\n") ||
    "No client has a positive recorded " +
      metric +
      " balance in the requested currencies."
  );
}
export async function materializeBusinessAction(
  client: SupabaseClient<Database>,
  workspace: string,
  action: z.infer<typeof businessActionSchema>,
  operation: string,
): Promise<{ command: BusinessCommand; preview: string; revision: number }> {
  const facts = await businessFacts(client, workspace, ""),
    d = action.draft,
    read = async (resource: string, id: string) => {
      const { data, error } = await client.rpc("hamid_business_read", {
        p_workspace: workspace,
        p_resource: resource,
        p_id: id,
      });
      if (error) databaseError(error);
      return data as unknown as BusinessPage;
    };
  if (d.kind === "followup") {
    const lead = d.leadId ? (await read("leads", d.leadId)).rows[0] : null;
    if (
      (d.leadId && !lead) ||
      (d.clientId && !(await read("clients", d.clientId)).rows.length)
    )
      throw Error("Relationship unavailable.");
    const command = businessCommandSchema.parse({
      action: "interaction",
      id: operation,
      leadId: d.leadId,
      clientId: d.clientId,
      type: "Internal note",
      summary: "Draft only · " + d.message,
      occurredAt: new Date().toISOString(),
      followUp: lead?.follow_up_at ?? null,
      createTask: false,
    });
    return {
      command,
      preview:
        "Save internal follow-up draft:\n" +
        d.message +
        "\nNo message will be sent.",
      revision: facts.revision,
    };
  }
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  let record: CommercialDraft;
  if (d.kind === "invoice") {
    const page = await read("quotes", d.quoteId),
      quote = page.rows[0];
    if (!quote || quote.status !== "Accepted")
      throw Error("Choose a current accepted quote.");
    record = {
      id: operation,
      kind: "invoice",
      profileId: String(quote.profile_id),
      clientId: String(quote.client_id),
      projectId: (page.detail?.linkedProject ?? null) as string | null,
      leadId: null,
      sourceId: quote.id,
      currency: quote.currency as Currency,
      date: today,
      dueDate: "",
      discountRate: String(quote.discount_rate),
      items: (page.detail?.items as CommercialDraft["items"]).map((i) => ({
        ...i,
        id: crypto.randomUUID(),
      })),
      details: quote.details,
      invoiceType: "Standard",
    };
  } else {
    const [clientPage, profilePage, servicePage] = await Promise.all([
        read("clients", d.clientId),
        read("profiles", d.profileId),
        read("services", d.serviceId),
      ]),
      recipient = clientPage.rows[0],
      profile = profilePage.rows[0],
      service = servicePage.rows[0];
    if (
      !recipient ||
      recipient.status === "Archived" ||
      !profile?.active ||
      !service?.active ||
      service.amount === null ||
      service.currency !== profile.currency
    )
      throw Error(
        "Select an active client, sender and service with an explicit price in the same currency.",
      );
    record = {
      id: operation,
      kind: "quote",
      clientId: d.clientId,
      profileId: d.profileId,
      projectId: null,
      leadId: null,
      sourceId: null,
      currency: service.currency as Currency,
      date: today,
      dueDate: "",
      discountRate: "0",
      items: [
        {
          id: crypto.randomUUID(),
          serviceId: service.id,
          description: service.name,
          quantity: "1",
          unit: "service",
          unitPrice: String(service.amount),
          lineDiscount: "0",
          taxRate: "0",
        },
      ],
      details: {
        scope: d.scope,
        deliverables: String(service.details?.deliverables ?? ""),
        terms: String(service.details?.terms ?? ""),
      },
      invoiceType: "Standard",
    };
  }
  const command = businessCommandSchema.parse({ action: "save_draft", record });
  return {
    command,
    preview:
      (d.kind === "quote" ? "Quotation" : "Invoice") +
      " draft · " +
      record.currency +
      "\n" +
      record.items
        .map(
          (i) =>
            i.description +
            " · " +
            i.quantity +
            " × " +
            money(i.unitPrice, record.currency),
        )
        .join("\n") +
      "\nNo document is issued and no message is sent.",
    revision: facts.revision,
  };
}
