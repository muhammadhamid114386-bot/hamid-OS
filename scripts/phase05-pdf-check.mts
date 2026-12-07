import { commercialPdf, type PdfSnapshot } from "../src/lib/business/pdf";
import { calculateDocument } from "../src/lib/business/money";
import { mkdir, writeFile } from "node:fs/promises";
const items = Array.from({ length: 14 }, (_, i) => ({
  id: crypto.randomUUID(),
  serviceId: null,
  description:
    "Milestone " +
    (i + 1) +
    " — Website design, implementation and review.\n" +
    "A detailed delivery paragraph covering acceptance criteria, responsive layouts, handover and agreed revisions. ".repeat(
      i === 4 ? 40 : 3,
    ),
  quantity: "2.125",
  unit: "hours",
  unitPrice: "125.123456",
  lineDiscount: "1.25",
  taxRate: "5",
}));
const snapshot: PdfSnapshot = {
  number: "FIXTURE-INV-2026-00001",
  kind: "invoice",
  currency: "USD",
  date: "2026-12-07",
  dueDate: "2026-12-21",
  sender: {
    name: "Fixture Studio",
    details: {
      legalName: "Fixture Studio",
      address: "Isolated test address\nIslamabad, Pakistan",
      email: "fixture@example.invalid",
      paymentInstructions: "Fixture only. No bank account or payment request.",
      footer: "Internal rendering fixture — not a real invoice.",
    },
  },
  client: {
    name: "Fixture client — Çelik & Müller",
    details: { address: "Isolated client address" },
  },
  details: {
    scope: "Website and client handover",
    terms: "Written approval required before additional work. ".repeat(22),
    exclusions: "Third-party subscriptions and any unspecified work.",
  },
  calculation: calculateDocument("USD", items, "7.5"),
};
await mkdir("artifacts/phase05-pdf", { recursive: true });
for (const [name, body, options] of [
  ["invoice", snapshot, {}],
  ["quote", { ...snapshot, kind: "quote", number: "FIXTURE-Q-2026-00001" }, {}],
  ["draft", snapshot, { draft: true }],
  [
    "receipt",
    {
      ...snapshot,
      kind: "receipt",
      number: "RCPT-FIXTURE",
      amount: "500",
      fee: "5",
      method: "Bank transfer",
      reference: "ISOLATED-FIXTURE",
      receivedAt: "2026-12-07T09:00:00+05:00",
      calculation: undefined,
    },
    {
      refunds: [
        { date: "2026-12-07", amount: "100", reason: "Fixture partial refund" },
      ],
    },
  ],
] as const) {
  const pdf = await commercialPdf(body, options);
  await writeFile("artifacts/phase05-pdf/" + name + ".pdf", pdf);
  console.log(name + ": " + pdf.length + " bytes");
}
