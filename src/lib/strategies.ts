// Comparación de estrategias (handoff v16 › Plan de pagos › "Qué pasa con cada estrategia").
// Simula mes a mes cuánto interés se paga y cuándo se termina, destinando lo mismo cada mes a las tarjetas.

import type { Strategy } from "./plan";

export type SimCard = { id: string; balance: number; paid: number; min: number; tna: number; dueDay: number };
export type SimResult = { interest: number; months: number; done: boolean };

const MAX_MONTHS = 120;
/** Parte del capital que cubre como mínimo el pago mínimo, además del interés. */
const MIN_CAPITAL = 0.03;

/** Orden en que cada estrategia reparte lo que sobra después de los mínimos. */
export function strategyOrder<T extends SimCard>(cards: T[], s: Strategy): T[] {
  const list = [...cards];
  if (s === "avalancha") return list.sort((a, b) => b.tna - a.tna);
  if (s === "bola") return list.sort((a, b) => a.balance - a.paid - (b.balance - b.paid));
  return list.sort((a, b) => a.dueDay - b.dueDay);
}

/**
 * Simula pagar con `budget` por mes. Cada mes: mínimos (el del resumen, pero nunca menos que el interés más el 3%
 * del saldo, ni menos de $ 5.000), el resto en orden, después el interés sobre lo que quedó.
 */
export function debtSim(cards: SimCard[], budget: number, order: Strategy | null): SimResult {
  const debts = strategyOrder(
    cards.filter((c) => c.balance - c.paid > 0.5),
    order ?? "intereses",
  ).map((c) => ({ b: c.balance - c.paid, rate: c.tna / 1200, ratio: Math.min(1, Math.max(0.05, c.balance > 0 ? c.min / c.balance : 0.05)) }));
  let interest = 0;
  let months = 0;
  while (months < MAX_MONTHS && debts.some((d) => d.b >= 0.5)) {
    months++;
    let left = budget;
    for (const d of debts) {
      if (d.b < 0.5) continue;
      // El mínimo siempre cubre el interés del mes más una parte del capital (si no, la deuda crecería sin fin).
      const p = Math.min(d.b, Math.max(d.b * d.ratio, d.b * (d.rate + MIN_CAPITAL), 5000));
      d.b -= p;
      left -= p;
    }
    if (order) {
      for (const d of debts) {
        if (left <= 0) break;
        const p = Math.min(d.b, left);
        d.b -= p;
        left -= p;
      }
    }
    for (const d of debts) {
      const i = d.b * d.rate;
      d.b += i;
      interest += i;
    }
  }
  return { interest, months, done: debts.every((d) => d.b < 0.5) };
}

export type Comparison = {
  budget: number;
  /** Solo alcanza para los mínimos: todas dan lo mismo. */
  tight: boolean;
  results: Record<Strategy, SimResult>;
  onlyMin: SimResult;
  best: Strategy;
  allEqual: boolean;
};

/** Compara las 3 estrategias y pagar solo el mínimo. budget = max(libre promedio, suma de mínimos). */
export function compareStrategies(cards: SimCard[], freeAvg: number): Comparison {
  const mins = cards.reduce((s, c) => s + Math.max(0, c.min), 0);
  const budget = Math.max(freeAvg, mins);
  const strategies: Strategy[] = ["intereses", "avalancha", "bola"];
  const results = Object.fromEntries(strategies.map((s) => [s, debtSim(cards, budget, s)])) as Record<Strategy, SimResult>;
  const best = strategies.reduce((a, b) => (results[b].interest < results[a].interest - 0.5 ? b : a));
  const allEqual = strategies.every((s) => Math.abs(results[s].interest - results[best].interest) < 1 && results[s].months === results[best].months);
  return { budget, tight: budget <= mins + 1, results, onlyMin: debtSim(cards, budget, null), best, allEqual };
}

export const monthsLabel = (r: SimResult) => (!r.done ? "Más de 10 años" : r.months <= 1 ? "1 mes" : `${r.months} meses`);
