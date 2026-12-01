import { test } from "node:test";
import assert from "node:assert/strict";
import { computeTight, tightItems } from "../src/lib/tight";

const base = {
  bills: [
    { id: "alq", name: "Alquiler", amount: 450000, day: 10, categoryId: "alquiler" },
    { id: "luz", name: "Edenor", amount: 40000, day: 5, categoryId: "servicios" },
    { id: "net", name: "Internet Fibertel", amount: 25000, day: 3, categoryId: "servicios" },
    { id: "nfx", name: "Netflix", amount: 9000, day: 1, categoryId: "subs" },
    { id: "mono", name: "Monotributo", amount: 60000, day: 20, categoryId: "impuestos" },
  ],
  loans: [{ id: "l", name: "Préstamo personal Galicia", installment: 190000, day: 5, tna: 80 }],
  cards: [
    { id: "a", name: "Visa", balance: 300000, paid: 0, min: 60000, day: 11, tna: 70 },
    { id: "b", name: "Master", balance: 200000, paid: 0, min: 40000, day: 15, tna: 90 },
  ],
  pendingFixed: 0,
};

test("orden por prioridad", () => {
  const order = tightItems(base).map((i) => i.key);
  assert.deepEqual(order, [
    "bill:alq",
    "bill:luz",
    "loan:l",
    "card-min:a",
    "card-min:b",
    "bill:mono",
    "bill:net",
    "bill:nfx",
    "card-rest:b", // TNA más alta primero
    "card-rest:a",
  ]);
  assert.equal(tightItems(base).find((i) => i.kind === "loan")!.name, "Cuota préstamo Galicia");
});

test("alcanza para todo", () => {
  const r = computeTight({ ...base, availNet: 2_000_000, amount: null });
  assert.equal(r.isShort, false);
  assert.equal(r.skip.length, 0);
  assert.match(r.title, /^Alcanza para todo y te sobran/);
});

test("no alcanza: lo importante primero y bloquea lo de menor nivel", () => {
  // Lo importante = 450+40+190+60+40+60+25 = 865 mil. Con 700 mil entra hasta el préstamo y un mínimo.
  const r = computeTight({ ...base, availNet: 700_000, amount: null });
  assert.equal(r.needEss, 865_000);
  assert.equal(r.isShort, true);
  assert.deepEqual(
    r.pay.map((p) => p.key),
    ["bill:alq", "bill:luz", "loan:l"],
  );
  assert.equal(r.blocked?.key, "card-min:a");
  // El de igual nivel que el bloqueado puede pagarse si entra (Master 40 mil con 20 mil libres: no entra)
  assert.equal(r.left, 20_000);
  assert.ok(r.skip.some((s) => s.key === "bill:nfx"));
  assert.equal(r.title, "Te faltan $ 165.000 para cubrir lo importante");
});

test("el resto de la tarjeta se paga en parte", () => {
  const r = computeTight({ ...base, availNet: 900_000, amount: null });
  const part = r.pay.find((p) => p.key === "card-rest:b");
  assert.ok(part && part.paidAmount > 0 && part.paidAmount < part.full);
  assert.ok(r.skip.some((s) => s.key === "card-rest:b"));
});

test("el monto escrito no cambia isShort", () => {
  const r = computeTight({ ...base, availNet: 2_000_000, amount: 100_000 });
  assert.equal(r.isShort, false);
  assert.ok(r.short > 0);
});
