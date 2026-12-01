import { test } from "node:test";
import assert from "node:assert/strict";
import { compareStrategies, debtSim, monthsLabel } from "../src/lib/strategies";

const cards = [
  { id: "a", balance: 300000, paid: 0, min: 30000, tna: 60, dueDay: 5 },
  { id: "b", balance: 100000, paid: 0, min: 10000, tna: 120, dueDay: 20 },
];

test("pagando de más se termina y se paga menos interés que con el mínimo", () => {
  const r = debtSim(cards, 150000, "avalancha");
  const min = debtSim(cards, 150000, null);
  assert.ok(r.done && r.months <= 4);
  assert.ok(min.interest > r.interest);
});

test("avalancha nunca paga más interés que las otras", () => {
  const c = compareStrategies(cards, 80000);
  assert.ok(c.results.avalancha.interest <= c.results.intereses.interest + 0.5);
  assert.ok(c.results.avalancha.interest <= c.results.bola.interest + 0.5);
  assert.equal(c.best, "avalancha");
  assert.equal(c.tight, false);
});

test("si solo alcanza para los mínimos, es tight", () => {
  const c = compareStrategies(cards, 0);
  assert.equal(c.budget, 40000);
  assert.equal(c.tight, true);
});

test("etiqueta de meses", () => {
  assert.equal(monthsLabel({ interest: 0, months: 1, done: true }), "1 mes");
  assert.equal(monthsLabel({ interest: 0, months: 7, done: true }), "7 meses");
  assert.equal(monthsLabel({ interest: 0, months: 120, done: false }), "Más de 10 años");
});
