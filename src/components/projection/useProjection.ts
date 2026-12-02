"use client";

import { useMemo } from "react";
import { CATEGORIES } from "@/lib/categories";
import { addMonths, currentMonth } from "@/lib/month";
import { monthTotals } from "@/lib/plan";
import { projectMonths } from "@/lib/projection";
import { useData } from "@/components/data/DataContext";
import { useSummary } from "@/components/home/useSummary";

export type Scenario = "base" | "opt" | "pes";

/** Supuestos de la proyección (v16 › Proyección › Supuestos). Vacíos = los de la app. */
export type Assumptions = {
  scenario: Scenario;
  /** Ingreso por mes que escribió la persona. */
  income: number | null;
  /** Gasto variable por mes que escribió la persona. */
  variable: number | null;
  /** Separar los aportes a metas. */
  goals: boolean;
};

export const DEFAULT_ASSUMPTIONS: Assumptions = { scenario: "base", income: null, variable: null, goals: false };

/** Meses que faltan hasta el mes objetivo (mínimo 1; sin fecha, 12). */
const monthsLeft = (due: string | null) => {
  if (!due) return 12;
  const [y, m] = due.split("-").map(Number);
  const [cy, cm] = currentMonth().split("-").map(Number);
  return Math.max(1, y * 12 + m - (cy * 12 + cm));
};

/**
 * Los próximos 12 meses (libre de cada uno) y el libre promedio de los meses 1 a 6.
 * Lo usan Proyección (con supuestos), el Plan de pagos y Metas (con los de la app).
 */
export function useProjection(a: Assumptions = DEFAULT_ASSUMPTIONS) {
  const { transactions, bills, loans, installments, budgetFor, goals, customCategories } = useData();
  const { pendingFixed, income, toArs, freeAfterPlan, plan, cardsPlanned } = useSummary();
  const month = currentMonth();
  return useMemo(() => {
    const varIds = CATEGORIES.filter((c) => c.type === "out" && c.kind === "var").map((c) => c.id);
    // Gasto variable promedio de los 3 meses anteriores con movimientos; sin historia, lo presupuestado.
    const prev = [1, 2, 3].map((k) => monthTotals(transactions, addMonths(month, -k), toArs)).filter((t) => t.out > 0);
    const variableAvg = prev.length
      ? prev.reduce((s, t) => s + varIds.reduce((x, id) => x + (t.byCat[id] ?? 0), 0), 0) / prev.length
      : varIds.reduce((s, id) => s + budgetFor(month, id).amount, 0);
    const billsMonthly = bills.reduce((s, b) => s + toArs(Number(b.amount), b.currency), 0);

    // Lo que piden las metas por mes para llegar a tiempo.
    const active = goals.filter((g) => Number(g.saved) < Number(g.target));
    const goalsNeed = active.reduce((s, g) => s + toArs((Number(g.target) - Number(g.saved)) / monthsLeft(g.due_month), g.currency), 0);
    const goalsMonthly = a.goals ? goalsNeed : 0;

    // Escenario: desde el mes que viene.
    const incomeLater = (a.income ?? income) * (a.scenario === "opt" ? 1.1 : a.scenario === "pes" ? 0.9 : 1);
    const variableLater = (a.variable ?? variableAvg) * (a.scenario === "pes" ? 1.1 : 1);

    const months = projectMonths({
      month,
      // Este mes: lo libre después del plan de tarjetas (igual que Inicio).
      freeNow: freeAfterPlan,
      // Lo que queda debiendo en tarjetas después de lo que se paga este mes.
      cardDebt: Math.max(0, plan.rows.reduce((x, r) => x + Math.max(0, r.balance - (r.paid ?? 0)), 0) - cardsPlanned),
      income: incomeLater,
      billsMonthly,
      variableMonthly: variableLater,
      goalsMonthly,
      loans: loans.map((l) => ({ name: l.name, installment: Number(l.installment), n: l.n, of: l.of, paidThisMonth: l.last_paid_month === month })),
      installments: installments.map((q) => ({ name: q.name, amount: Number(q.amount), n: q.n, of: q.of })),
    });
    const next = months.slice(1, 7);
    // Para la tabla de estrategias: lo que queda por mes para tarjetas (antes de pagarlas y de las metas).
    const freeAvg = next.reduce((s, m) => s + m.free + m.cardsA + goalsMonthly, 0) / Math.max(1, next.length);
    // Para las metas: lo que queda libre después de terminar de pagar las tarjetas.
    const freeAvgAfterCards = next.reduce((s, m) => s + m.free + goalsMonthly, 0) / Math.max(1, next.length);
    return {
      months,
      /** Gasto variable usado desde el mes que viene */
      variableMonthly: variableLater,
      variableAvg,
      incomeLater,
      billsM: billsMonthly,
      freeAvg,
      freeAvgAfterCards,
      goalsNeed,
      goalsMonthly,
      activeGoals: active.length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customCategories, transactions, bills, loans, installments, budgetFor, goals, month, income, freeAfterPlan, plan, cardsPlanned, pendingFixed, toArs, a.scenario, a.income, a.variable, a.goals]);
}
