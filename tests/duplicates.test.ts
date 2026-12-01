import { test } from "node:test";
import assert from "node:assert/strict";
import { findDuplicates } from "../src/lib/duplicates";

const tx = (id: string, date: string, o: Record<string, unknown> = {}) => ({
  id,
  type: "out",
  date,
  description: "Kiosco",
  amount: "1500.00",
  currency: "ARS",
  updated_at: `${date}T10:00:00Z`,
  ...o,
});

test("mismo día: marca el más nuevo", () => {
  const d = findDuplicates([tx("a", "2026-12-01"), tx("b", "2026-12-01", { description: " kiosco ", updated_at: "2026-12-01T11:00:00Z" })]);
  assert.deepEqual([...d], [["b", "a"]]);
});

test("un día de diferencia cuenta; dos no", () => {
  assert.equal(findDuplicates([tx("a", "2026-11-30"), tx("b", "2026-12-01")]).get("b"), "a");
  assert.equal(findDuplicates([tx("a", "2026-11-29"), tx("b", "2026-12-01")]).size, 0);
});

test("distinto tipo, monto o moneda no es duplicado", () => {
  assert.equal(findDuplicates([tx("a", "2026-12-01"), tx("b", "2026-12-01", { type: "in" })]).size, 0);
  assert.equal(findDuplicates([tx("a", "2026-12-01"), tx("b", "2026-12-01", { amount: "1501.00" })]).size, 0);
  assert.equal(findDuplicates([tx("a", "2026-12-01"), tx("b", "2026-12-01", { currency: "USD" })]).size, 0);
});

test("las cuotas no cuentan", () => {
  assert.equal(findDuplicates([tx("a", "2026-12-01", { installment_id: "q" }), tx("b", "2026-12-01", { installment_id: "q" })]).size, 0);
});
