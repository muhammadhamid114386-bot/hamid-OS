import { z } from "zod";
const fact = z.object({ id: z.uuid(), name: z.string().max(180) });
export const businessFactsSchema = z.object({
  revision: z.number().int().nonnegative(),
  summary: z.object({
    from: z.string(),
    to: z.string(),
    currencies: z.array(z.record(z.string(), z.string())).max(11),
    definitions: z.string(),
  }),
  clients: z.array(fact.extend({ status: z.string() })).max(8),
  profiles: z.array(fact.extend({ currency: z.string() })).max(5),
  services: z
    .array(fact.extend({ currency: z.string(), amount: z.string().nullable() }))
    .max(8),
  leads: z
    .array(
      fact.extend({ stage: z.string(), follow_up_at: z.string().nullable() }),
    )
    .max(8),
  quotes: z
    .array(
      fact.extend({
        client_id: z.uuid(),
        profile_id: z.uuid(),
        currency: z.string(),
        status: z.string(),
        amount: z.string(),
      }),
    )
    .max(8),
  invoices: z
    .array(
      fact.extend({
        client_id: z.uuid(),
        currency: z.string(),
        due_date: z.string().nullable(),
        balance: z.string(),
      }),
    )
    .max(8),
});
export type BusinessFacts = z.infer<typeof businessFactsSchema>;
export const businessActionSchema = z
  .object({
    type: z.literal("business_draft"),
    draft: z.discriminatedUnion("kind", [
      z
        .object({
          kind: z.literal("quote"),
          clientId: z.uuid(),
          profileId: z.uuid(),
          serviceId: z.uuid(),
          scope: z.string().trim().min(1).max(2000),
        })
        .strict(),
      z.object({ kind: z.literal("invoice"), quoteId: z.uuid() }).strict(),
      z
        .object({
          kind: z.literal("followup"),
          leadId: z.uuid().nullable(),
          clientId: z.uuid().nullable(),
          message: z.string().trim().min(1).max(1000),
        })
        .strict()
        .refine((v) => v.leadId || v.clientId),
    ]),
  })
  .strict();
export function businessIntent(text: string) {
  return /\b(business|client|clients|lead|leads|quote|quotes|quotation|quotations|invoice|invoices|payment|payments|retainer|revenue|collection|collections|expense|expenses|pipeline|refund|credit note|baqaya|wasool|raqam|kharcha|karobar)\b/i.test(
    text,
  );
}
