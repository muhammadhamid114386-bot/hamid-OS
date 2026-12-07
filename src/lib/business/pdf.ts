import PDFDocument from "pdfkit";
import path from "node:path";
import { money, type Currency } from "./money";
type Identity = { name: string; details?: Record<string, unknown> };
export interface PdfSnapshot {
  number?: string;
  kind: string;
  date?: string;
  dueDate?: string;
  currency: Currency;
  invoiceType?: string;
  sender: Identity;
  client: Identity;
  details?: Record<string, unknown>;
  calculation?: {
    subtotal: string;
    discountTotal: string;
    taxTotal: string;
    grandTotal: string;
    items: {
      description: string;
      quantity: string;
      unit: string;
      unitPrice: string;
      total: string;
      taxRate: string;
    }[];
  };
  amount?: string;
  fee?: string;
  method?: string;
  reference?: string;
  receivedAt?: string;
  id?: string;
}
const clean = (v: unknown, max = 10000) =>
  String(v ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .slice(0, max);
export async function commercialPdf(
  snapshot: PdfSnapshot,
  {
    draft = false,
    status = "",
    logo,
    refunds = [],
  }: {
    draft?: boolean;
    status?: string;
    logo?: Buffer;
    refunds?: { date: string; amount: string; reason: string }[];
  } = {},
): Promise<Buffer> {
  const regular = path.join(process.cwd(), "assets/fonts/NotoSans-Regular.ttf"),
    bold = path.join(process.cwd(), "assets/fonts/NotoSans-Bold.ttf");
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 76, bottom: 58, left: 44, right: 44 },
    bufferPages: true,
    font: regular,
    info: {
      Title: clean((snapshot.number ?? "Draft") + " · " + snapshot.kind),
      Author: clean(snapshot.sender.name),
      Creator: "HAMID OS",
    },
  });
  doc.registerFont("Body", regular);
  doc.registerFont("Strong", bold);
  const chunks: Buffer[] = [];
  const result = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  const left = 44,
    width = 507,
    right = 551,
    ink = "#132c35",
    muted = "#526773",
    accent = "#146878";
  let first = true;
  const header = () => {
    doc.save();
    doc.fillColor(accent).rect(left, 32, 28, 4).fill();
    doc
      .font("Strong")
      .fontSize(9)
      .fillColor(ink)
      .text(clean(snapshot.sender.name, 120), left + 38, 28, {
        width: 340,
        lineBreak: false,
      });
    doc
      .font("Body")
      .fontSize(8)
      .fillColor(muted)
      .text(clean(snapshot.number ?? "DRAFT · UNISSUED"), 340, 29, {
        width: 211,
        align: "right",
        lineBreak: false,
      });
    doc
      .strokeColor("#d9e3e6")
      .lineWidth(0.5)
      .moveTo(left, 53)
      .lineTo(right, 53)
      .stroke();
    doc.restore();
    doc.font("Body").fontSize(10).fillColor(ink);
    doc.x = left;
    doc.y = 76;
  };
  header();
  doc.on("pageAdded", () => {
    first = false;
    header();
  });
  const room = (h: number) => {
    if (doc.y + h > doc.page.height - 64) doc.addPage();
  };
  const text = (v: unknown, size = 10, strong = false, colour = ink) => {
    doc
      .font(strong ? "Strong" : "Body")
      .fontSize(size)
      .fillColor(colour)
      .text(clean(v), left, doc.y, { width, lineGap: 3 });
    doc.moveDown(0.45);
  };
  const line = () => {
    doc
      .strokeColor("#d9e3e6")
      .lineWidth(0.5)
      .moveTo(left, doc.y)
      .lineTo(right, doc.y)
      .stroke();
    doc.y += 14;
  };
  const title =
    snapshot.kind === "receipt"
      ? "Payment receipt"
      : snapshot.kind === "quote"
        ? "Quotation"
        : snapshot.kind === "credit_note"
          ? "Credit note"
          : "Invoice";
  text((draft ? "DRAFT " : "") + title, 29, true);
  text(snapshot.number ?? "Not issued · no document number", 11, false, muted);
  if (status === "Voided" || status === "Reversed")
    text(status.toUpperCase(), 15, true, "#aa3939");
  if (logo) {
    try {
      doc.image(logo, 465, 80, { fit: [80, 55] });
    } catch {
      /* A validated but unsupported logo never blocks the document. */
    }
  }
  text(
    [
      snapshot.date ?? snapshot.receivedAt?.slice(0, 10),
      snapshot.kind !== "receipt" && snapshot.dueDate
        ? (snapshot.kind === "quote" ? "Valid until " : "Due ") +
          snapshot.dueDate
        : "",
      snapshot.currency,
    ]
      .filter(Boolean)
      .join("   ·   "),
    9,
    false,
    muted,
  );
  room(100);
  text("FROM", 8, true, muted);
  text(snapshot.sender.details?.legalName || snapshot.sender.name, 12, true);
  text(
    [
      snapshot.sender.details?.address,
      snapshot.sender.details?.email,
      snapshot.sender.details?.phone,
      snapshot.sender.details?.registration,
    ]
      .filter(Boolean)
      .join("\n"),
    9,
    false,
    muted,
  );
  text(
    snapshot.kind === "receipt" ? "RECEIVED FROM" : "BILL TO",
    8,
    true,
    muted,
  );
  text(snapshot.client.name, 12, true);
  text(
    [
      snapshot.client.details?.company,
      snapshot.client.details?.address,
      snapshot.client.details?.email,
    ]
      .filter(Boolean)
      .join("\n"),
    9,
    false,
    muted,
  );
  line();
  if (snapshot.kind === "receipt") {
    text("Verified gross receipt", 10, true);
    text(money(snapshot.amount, snapshot.currency), 28, true, accent);
    text([snapshot.method, snapshot.reference].filter(Boolean).join(" · "), 10);
    text("Received: " + clean(snapshot.receivedAt), 9, false, muted);
    if (snapshot.fee && snapshot.fee !== "0")
      text(
        "Provider / bank fee recorded separately: " +
          money(snapshot.fee, snapshot.currency),
        9,
        false,
        muted,
      );
    if (refunds.length) {
      text("Subsequent refund / reversal records", 12, true);
      for (const r of refunds) {
        room(55);
        text(r.date + " · " + money(r.amount, snapshot.currency), 10, true);
        text(r.reason, 9);
      }
    }
    text(
      "This acknowledges a manually verified receipt. Allocation to invoices and later adjustments are recorded separately. It is not a payment processing confirmation.",
      9,
      false,
      muted,
    );
  } else if (snapshot.calculation) {
    text("SERVICES & DELIVERABLES", 9, true, muted);
    let index = 0;
    for (const item of snapshot.calculation.items) {
      const itemHeight = doc
        .font("Body")
        .fontSize(10)
        .heightOfString(clean(item.description), { width, lineGap: 3 });
      room(Math.min(itemHeight + 105, doc.page.height - 142));
      text(
        String(++index).padStart(2, "0") +
          "   " +
          item.quantity +
          " " +
          item.unit +
          " × " +
          snapshot.currency +
          " " +
          item.unitPrice,
        9,
        true,
        muted,
      );
      text(item.description, 10);
      room(36);
      doc
        .font("Strong")
        .fontSize(11)
        .fillColor(ink)
        .text(money(item.total, snapshot.currency), left, doc.y, {
          width,
          align: "right",
        });
      doc.moveDown(0.8);
      line();
    }
    room(130);
    for (const [label, value] of [
      ["Subtotal", snapshot.calculation.subtotal],
      ["Discounts", snapshot.calculation.discountTotal],
      ["Tax", snapshot.calculation.taxTotal],
      ["Total", snapshot.calculation.grandTotal],
    ]) {
      const y = doc.y;
      doc
        .font(label === "Total" ? "Strong" : "Body")
        .fontSize(label === "Total" ? 16 : 10)
        .fillColor(label === "Total" ? accent : ink)
        .text(label, 330, y, { width: 90 });
      doc.text(money(value, snapshot.currency), 410, y, {
        width: 141,
        align: "right",
      });
      doc.y = y + (label === "Total" ? 36 : 23);
    }
  }
  const headings: Record<string, string> =
    snapshot.kind === "receipt"
      ? {}
      : {
          scope: "Scope",
          deliverables: "Deliverables",
          exclusions: "Exclusions",
          timeline: "Timeline",
          revisions: "Included revisions",
          terms: "Terms & acceptance",
          paymentSchedule: "Payment schedule",
        };
  for (const [key, label] of Object.entries(headings)) {
    if (snapshot.details?.[key]) {
      room(64);
      text(label, 11, true);
      text(snapshot.details[key], 9);
    }
  }
  if (
    snapshot.kind !== "credit_note" &&
    snapshot.kind !== "receipt" &&
    snapshot.sender.details?.paymentInstructions
  ) {
    room(65);
    text("Payment instructions", 11, true);
    text(snapshot.sender.details.paymentInstructions, 9);
  }
  if (snapshot.sender.details?.footer) {
    room(48);
    text(snapshot.sender.details.footer, 8, false, muted);
  }
  room(40);
  text(
    draft
      ? "Draft for review. No invoice or quotation has been issued."
      : "Commercial document prepared from a preserved HAMID OS record. No tax certification or electronic signature is asserted.",
    8,
    false,
    muted,
  );
  const pages = doc.bufferedPageRange();
  for (let p = 0; p < pages.count; p++) {
    doc.switchToPage(pages.start + p);
    const bottom = doc.page.height - 34;
    doc.save();
    doc.page.margins.bottom = 0;
    doc
      .font("Body")
      .fontSize(8)
      .fillColor(muted)
      .text(title + " · " + clean(snapshot.number ?? "Draft"), left, bottom, {
        width: 390,
        lineBreak: false,
      });
    doc.text(String(p + 1) + " / " + pages.count, 460, bottom, {
      width: 91,
      align: "right",
      lineBreak: false,
    });
    doc.restore();
  }
  void first;
  doc.end();
  return result;
}
