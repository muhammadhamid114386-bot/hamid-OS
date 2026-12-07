import Decimal from "decimal.js";
import { z } from "zod";
Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
export const CURRENCY_UNITS = {
  USD: 2,
  PKR: 2,
  EUR: 2,
  GBP: 2,
  AED: 2,
  SAR: 2,
  CAD: 2,
  AUD: 2,
  JPY: 0,
  KWD: 3,
  BHD: 3,
} as const;
export type Currency = keyof typeof CURRENCY_UNITS;
export const currencySchema = z.enum(
  Object.keys(CURRENCY_UNITS) as [Currency, ...Currency[]],
);
export const decimalSchema = z
  .string()
  .regex(
    /^\d{1,12}(\.\d{1,6})?$/,
    "Use a nonnegative decimal amount, up to six decimal places",
  );
export const lineSchema = z
  .object({
    id: z.uuid(),
    serviceId: z.uuid().nullable(),
    description: z.string().trim().min(1).max(8000),
    quantity: decimalSchema.refine(
      (v) => new Decimal(v).gt(0) && new Decimal(v).lte(1000000),
    ),
    unit: z.string().trim().min(1).max(30),
    unitPrice: decimalSchema,
    lineDiscount: decimalSchema,
    taxRate: decimalSchema.refine((v) => new Decimal(v).lte(100)),
  })
  .strict();
export type CommercialLine = z.infer<typeof lineSchema>;
export function dec(value: Decimal.Value) {
  return new Decimal(value);
}
export function roundMoney(value: Decimal.Value, currency: Currency) {
  return dec(value)
    .toDecimalPlaces(CURRENCY_UNITS[currency], Decimal.ROUND_HALF_UP)
    .toFixed(CURRENCY_UNITS[currency]);
}
export function validateAmount(
  value: string,
  currency: Currency,
  allowZero = false,
) {
  const n = dec(value);
  if (
    !n.isFinite() ||
    n.isNegative() ||
    (!allowZero && n.isZero()) ||
    !n.equals(roundMoney(n, currency))
  )
    throw Error(
      `Use ${CURRENCY_UNITS[currency]} decimal places for ${currency}.`,
    );
  return n.toFixed(CURRENCY_UNITS[currency]);
}
export function calculateDocument(
  currency: Currency,
  items: CommercialLine[],
  discountRate = "0",
) {
  const rate = dec(discountRate);
  if (rate.lt(0) || rate.gt(100) || !items.length || items.length > 100)
    throw Error("Check the discount and line items.");
  let subtotal = dec(0),
    discountTotal = dec(0),
    taxTotal = dec(0),
    grandTotal = dec(0);
  const lines = items.map((item) => {
    lineSchema.parse(item);
    const gross = dec(
        roundMoney(dec(item.quantity).mul(item.unitPrice), currency),
      ),
      lineDiscount = dec(validateAmount(item.lineDiscount, currency, true));
    if (lineDiscount.gt(gross))
      throw Error("A line discount cannot exceed its subtotal.");
    const invoiceDiscount = dec(
        roundMoney(gross.minus(lineDiscount).mul(rate).div(100), currency),
      ),
      net = gross.minus(lineDiscount).minus(invoiceDiscount),
      tax = dec(roundMoney(net.mul(item.taxRate).div(100), currency)),
      total = net.plus(tax);
    subtotal = subtotal.plus(gross);
    discountTotal = discountTotal.plus(lineDiscount).plus(invoiceDiscount);
    taxTotal = taxTotal.plus(tax);
    grandTotal = grandTotal.plus(total);
    return {
      ...item,
      gross: gross.toFixed(CURRENCY_UNITS[currency]),
      discount: lineDiscount
        .plus(invoiceDiscount)
        .toFixed(CURRENCY_UNITS[currency]),
      net: net.toFixed(CURRENCY_UNITS[currency]),
      tax: tax.toFixed(CURRENCY_UNITS[currency]),
      total: total.toFixed(CURRENCY_UNITS[currency]),
    };
  });
  return {
    currency,
    items: lines,
    subtotal: roundMoney(subtotal, currency),
    discountTotal: roundMoney(discountTotal, currency),
    taxTotal: roundMoney(taxTotal, currency),
    grandTotal: roundMoney(grandTotal, currency),
  };
}
export function money(
  value: string | number | undefined,
  currency: Currency = "USD",
) {
  const n = dec(value ?? 0).toFixed(CURRENCY_UNITS[currency]);
  const [whole, fraction] = n.split(".");
  return `${currency} ${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${fraction === undefined ? "" : "." + fraction}`;
}
export function sumMoney(values: (string | number)[], currency: Currency) {
  return roundMoney(
    values.reduce<Decimal>((s, v) => s.plus(v), dec(0)),
    currency,
  );
}
