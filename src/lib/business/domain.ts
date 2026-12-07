import { z } from "zod";
import { calendarDate, timeZone } from "../recurrence";
import { currencySchema, decimalSchema, lineSchema } from "./money";
export const LEAD_STAGES = [
  "New Lead",
  "Contacted",
  "Qualified",
  "Proposal Sent",
  "Negotiation",
  "Won",
  "Lost",
] as const;
export const BILLING_MODELS = [
  "Fixed price",
  "Hourly",
  "Milestone-based",
  "Monthly retainer",
  "Annual retainer",
  "Custom",
] as const;
const id = z.uuid(),
  text = z.string().trim().max(10000),
  optionalDate = z.union([calendarDate, z.literal("")]),
  email = z.union([z.email(), z.literal("")]),
  web = z.union([z.url().refine((v) => /^https?:\/\//.test(v)), z.literal("")]);
export const detailSchema = z
  .object({
    company: z.string().max(180).optional(),
    contactName: z.string().max(180).optional(),
    email: email.optional(),
    phone: z.string().max(80).optional(),
    whatsapp: z.string().max(80).optional(),
    website: web.optional(),
    linkedin: web.optional(),
    socials: z.string().max(1000).optional(),
    country: z.string().max(100).optional(),
    city: z.string().max(100).optional(),
    timezone: timeZone.optional(),
    source: z.string().max(100).optional(),
    category: z.string().max(100).optional(),
    budgetRange: z.string().max(160).optional(),
    preferredChannel: z.string().max(60).optional(),
    notes: text.optional(),
    lostReason: z.string().max(1000).optional(),
    competitor: z.string().max(180).optional(),
    reactivateOn: optionalDate.optional(),
    serviceIds: z.array(id).max(30).optional(),
    legalName: z.string().max(180).optional(),
    address: z.string().max(1000).optional(),
    paymentInstructions: z.string().max(4000).optional(),
    registration: z.string().max(1000).optional(),
    footer: z.string().max(2000).optional(),
    deliverables: text.optional(),
    exclusions: text.optional(),
    terms: text.optional(),
    revisions: z.string().max(1000).optional(),
    deliveryDays: z.number().int().min(0).max(3650).optional(),
    pricingNotes: text.optional(),
    role: z.string().max(100).optional(),
    vendor: z.string().max(180).optional(),
    method: z.string().max(100).optional(),
    scope: text.optional(),
    timeline: text.optional(),
    paymentSchedule: text.optional(),
    approvalNote: z.string().max(2000).optional(),
    logoDocumentId: id.nullable().optional(),
  })
  .strict();
export const entitySchemas = {
  profiles: z
    .object({
      id,
      name: z.string().trim().min(1).max(120),
      currency: currencySchema,
      prefix: z.string().regex(/^[A-Z][A-Z0-9-]{0,14}$/),
      active: z.boolean(),
      details: detailSchema,
    })
    .strict(),
  clients: z
    .object({
      id,
      name: z.string().trim().min(1).max(180),
      kind: z.enum(["Company", "Person"]),
      status: z.enum(["Active", "On hold", "Archived"]),
      details: detailSchema,
    })
    .strict(),
  leads: z
    .object({
      id,
      name: z.string().trim().min(1).max(180),
      stage: z.enum(LEAD_STAGES),
      currency: currencySchema,
      amount: decimalSchema,
      priority: z.enum(["High", "Medium", "Low"]),
      followUp: z.string().datetime({ offset: true }).nullable(),
      details: detailSchema,
    })
    .strict()
    .refine((v) => v.stage !== "Lost" || !!v.details.lostReason?.trim(), {
      message: "A lost reason is required",
      path: ["details", "lostReason"],
    }),
  contacts: z
    .object({
      id,
      clientId: id,
      name: z.string().trim().min(1).max(180),
      details: detailSchema,
    })
    .strict(),
  services: z
    .object({
      id,
      name: z.string().trim().min(1).max(180),
      category: z.string().trim().min(1).max(100),
      billingModel: z.enum(BILLING_MODELS),
      currency: currencySchema,
      amount: decimalSchema.nullable(),
      active: z.boolean(),
      details: detailSchema,
    })
    .strict(),
  expenses: z
    .object({
      id,
      name: z.string().trim().min(1).max(180),
      category: z.string().min(1).max(100),
      currency: currencySchema,
      amount: decimalSchema,
      date: calendarDate,
      paidDate: optionalDate,
      clientId: id.nullable(),
      projectId: id.nullable(),
      details: detailSchema,
    })
    .strict(),
};
export const draftSchema = z
  .object({
    id,
    kind: z.enum(["quote", "invoice", "credit_note"]),
    profileId: id,
    clientId: id,
    projectId: id.nullable(),
    leadId: id.nullable(),
    sourceId: id.nullable(),
    currency: currencySchema,
    date: calendarDate,
    dueDate: optionalDate,
    discountRate: decimalSchema.refine((v) => Number(v) <= 100),
    items: z.array(lineSchema).min(1).max(100),
    details: detailSchema,
    invoiceType: z.enum([
      "Standard",
      "Deposit",
      "Milestone",
      "Final",
      "Retainer",
    ]),
  })
  .strict();
export type CommercialDraft = z.infer<typeof draftSchema>;
export const businessCommandSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("save_profiles"),
      record: entitySchemas.profiles,
    })
    .strict(),
  z
    .object({
      action: z.literal("save_clients"),
      record: entitySchemas.clients,
    })
    .strict(),
  z
    .object({ action: z.literal("save_leads"), record: entitySchemas.leads })
    .strict(),
  z
    .object({
      action: z.literal("save_contacts"),
      record: entitySchemas.contacts,
    })
    .strict(),
  z
    .object({
      action: z.literal("save_services"),
      record: entitySchemas.services,
    })
    .strict(),
  z
    .object({
      action: z.literal("save_expenses"),
      record: entitySchemas.expenses,
    })
    .strict(),
  z
    .object({
      action: z.literal("settings"),
      currency: currencySchema,
      timezone: timeZone,
    })
    .strict(),
  z
    .object({
      action: z.literal("convert_lead"),
      id,
      clientId: id.nullable(),
      newClientId: id,
    })
    .strict(),
  z
    .object({
      action: z.literal("interaction"),
      id,
      leadId: id.nullable(),
      clientId: id.nullable(),
      type: z.enum([
        "WhatsApp",
        "Email",
        "Call",
        "Meeting",
        "LinkedIn",
        "Proposal",
        "Internal note",
        "Follow-up",
      ]),
      summary: z.string().trim().min(1).max(4000),
      occurredAt: z.string().datetime({ offset: true }),
      followUp: z.string().datetime({ offset: true }).nullable(),
      stage: z.enum(LEAD_STAGES).optional(),
      createTask: z.boolean(),
    })
    .strict(),
  z.object({ action: z.literal("save_draft"), record: draftSchema }).strict(),
  z
    .object({
      action: z.literal("document_transition"),
      id,
      status: z.enum(["Issued", "Accepted", "Rejected", "Expired", "Voided"]),
      reason: z.string().max(2000),
      confirmed: z.literal(true),
    })
    .strict(),
  z.object({ action: z.literal("revise_document"), id, newId: id }).strict(),
  z
    .object({
      action: z.literal("quote_project"),
      id,
      projectId: id,
      name: z.string().trim().min(1).max(100),
      milestones: z.array(z.string().trim().min(1).max(180)).max(20),
      target: optionalDate,
    })
    .strict(),
  z
    .object({
      action: z.literal("link_project"),
      id,
      kind: z.enum(["personal", "internal", "client"]),
      clientId: id.nullable(),
      currency: currencySchema,
      amount: decimalSchema,
    })
    .strict(),
  z
    .object({
      action: z.literal("save_change"),
      record: z.object({
        id,
        projectId: id,
        name: z.string().trim().min(1).max(180),
        currency: currencySchema,
        amount: decimalSchema,
        minutes: z.number().int().min(0).max(100000),
        deadline: optionalDate,
        details: detailSchema,
      }),
    })
    .strict(),
  z
    .object({
      action: z.literal("change_transition"),
      id,
      status: z.enum(["Proposed", "Accepted", "Rejected"]),
      reason: z.string().min(1).max(2000),
      tasks: z.array(z.string().trim().min(1).max(180)).max(20),
      confirmed: z.literal(true),
    })
    .strict(),
  z
    .object({
      action: z.literal("save_payment"),
      record: z.object({
        id,
        clientId: id,
        profileId: id,
        currency: currencySchema,
        amount: decimalSchema,
        fee: decimalSchema,
        method: z.string().trim().min(1).max(100),
        reference: z.string().max(180),
        receivedAt: z.string().datetime({ offset: true }),
        notes: text,
      }),
    })
    .strict(),
  z
    .object({
      action: z.literal("confirm_payment"),
      id,
      confirmed: z.literal(true),
    })
    .strict(),
  z
    .object({
      action: z.literal("allocate_payment"),
      id,
      allocations: z
        .array(z.object({ invoiceId: id, amount: decimalSchema }))
        .max(100),
      confirmed: z.literal(true),
    })
    .strict(),
  z
    .object({
      action: z.literal("refund_payment"),
      id,
      newId: id,
      amount: decimalSchema,
      date: calendarDate,
      reason: z.string().trim().min(1).max(2000),
      reference: z.string().max(180),
      reverse: z.boolean(),
      releases: z
        .array(z.object({ invoiceId: id, amount: decimalSchema }))
        .max(100),
      confirmed: z.literal(true),
    })
    .strict(),
  z
    .object({
      action: z.literal("expense_transition"),
      id,
      status: z.enum(["Paid", "Reversed"]),
      date: calendarDate,
      reason: z.string().trim().min(1).max(2000),
    })
    .strict(),
  z
    .object({
      action: z.literal("save_recurring"),
      record: z
        .object({
          id,
          name: z.string().trim().min(1).max(180),
          kind: z.enum(["Retainer", "Expense"]),
          currency: currencySchema,
          amount: decimalSchema,
          profileId: id.nullable(),
          clientId: id.nullable(),
          projectId: id.nullable(),
          category: z.string().trim().min(1).max(100),
          startsOn: calendarDate,
          nextDue: calendarDate,
          endsOn: optionalDate,
          cadence: z.enum(["Monthly", "Annual"]),
          enabled: z.boolean(),
          details: detailSchema,
        })
        .strict(),
      confirmed: z.boolean(),
    })
    .strict(),
  z
    .object({
      action: z.literal("retry_recurring"),
      id,
      confirmed: z.literal(true),
    })
    .strict(),
]);
export type BusinessCommand = z.infer<typeof businessCommandSchema>;
export type BusinessEntity =
  | "profiles"
  | "clients"
  | "leads"
  | "contacts"
  | "services"
  | "quotes"
  | "invoices"
  | "credits"
  | "payments"
  | "expenses"
  | "changes"
  | "projects"
  | "activity"
  | "documents"
  | "retainers";
export interface BusinessRecord {
  id: string;
  workspace_id: string;
  name: string;
  created_at: string;
  updated_at: string;
  details: Record<string, unknown>;
  [key: string]: unknown;
}
export interface BusinessPage {
  revision: number;
  enabled: boolean;
  rows: BusinessRecord[];
  next: string | null;
  summary: Record<string, unknown>;
  settings: { currency: string; timezone: string };
  options: {
    profiles: BusinessRecord[];
    clients: BusinessRecord[];
    services: BusinessRecord[];
    projects: BusinessRecord[];
  };
  detail?: Record<string, unknown>;
}
