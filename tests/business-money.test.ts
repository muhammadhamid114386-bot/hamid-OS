import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateDocument,
  dec,
  roundMoney,
  validateAmount,
  type CommercialLine,
} from "../src/lib/business/money";
const line = (
  price: string,
  patch: Partial<CommercialLine> = {},
): CommercialLine => ({
  id: crypto.randomUUID(),
  serviceId: null,
  description: "Test fixture service",
  quantity: "1",
  unit: "service",
  unitPrice: price,
  lineDiscount: "0",
  taxRate: "0",
  ...patch,
});
test("Commercial arithmetic is exact, line-reconciled and currency-specific", () => {
  assert.equal(dec("0.10").plus("0.20").toFixed(2), "0.30");
  assert.equal(
    calculateDocument("USD", [line("0.10"), line("0.20")]).grandTotal,
    "0.30",
  );
  const d = calculateDocument(
    "USD",
    [
      line("100.005", { quantity: "2", lineDiscount: "10", taxRate: "15" }),
      line("50", { taxRate: "0" }),
    ],
    "10",
  );
  assert.equal(d.subtotal, "250.01");
  assert.equal(d.discountTotal, "34.00");
  assert.equal(d.taxTotal, "25.65");
  assert.equal(d.grandTotal, "241.66");
  assert.equal(
    d.grandTotal,
    d.items.reduce((n, l) => n.plus(l.total), dec(0)).toFixed(2),
  );
  assert.equal(roundMoney("12.5", "JPY"), "13");
  assert.equal(roundMoney("1.2345", "KWD"), "1.235");
  assert.throws(() => validateAmount("1.001", "USD"), /decimal places/);
  assert.throws(
    () => calculateDocument("USD", [line("1", { lineDiscount: "2" })]),
    /discount/,
  );
  assert.equal(calculateDocument("PKR", [line("0")]).grandTotal, "0.00");
});
