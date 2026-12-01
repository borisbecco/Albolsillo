"use client";

import { useMemo } from "react";
import { CATEGORIES } from "@/lib/categories";
import { addMonths, currentMonth } from "@/lib/month";
import { monthTotals } from "@/lib/plan";
import { projectMonths } from "@/lib/projection";
import { useData } from "@/components/data/DataContext";
import { useSummary } from "@/components/home/useSummary";

/** Los próximos 12 meses (libre de cada uno) y el libre promedio de los meses 1 a 6. Lo usan Proyección y el Plan de pagos. */
export function useProjection() {
  const { transactions, bills, loans, installments, budgetFor } = useData();
  const { C, pendingFixed, reserve, income, toArs } = useSummary();
  const month = currentMonth();
  return useMemo(() => {
    const varIds = CATEGORIES.filter((c) => c.type === "out" && c.kind === "var").map((c) => c.id);
    // Gasto variable promedio de los 3 meses anteriores con movimientos; sin historia, lo presupuestado.
    const prev = [1, 2, 3].map((k) => monthTotals(transactions, addMonths(month, -k), toArs)).filter((t) => t.out > 0);
    const variableMonthly = prev.length
      ? prev.reduce((s, t) => s + varIds.reduce((a, id) => a + (t.byCat[id] ?? 0), 0), 0) / prev.length
      : varIds.reduce((s, id) => s + budgetFor(month, id).amount, 0);
    const billsMonthly = bills.reduce((s, b) => s + toArs(Number(b.amount), b.currency), 0);
    const months = projectMonths({
      month,
      freeNow: income - C.out - pendingFixed - reserve,
      income,
      billsMonthly,
      variableMonthly,
      loans: loans.map((l) => ({ name: l.name, installment: Number(l.installment), n: l.n, of: l.of, paidThisMonth: l.last_paid_month === month })),
      installments: installments.map((q) => ({ name: q.name, amount: Number(q.amount), n: q.n, of: q.of })),
    });
    const next = months.slice(1, 7);
    const freeAvg = next.reduce((s, m) => s + m.free, 0) / Math.max(1, next.length);
    return { months, variableMonthly, billsM: billsMonthly, freeAvg };
  }, [transactions, bills, loans, installments, budgetFor, month, income, C.out, pendingFixed, reserve, toArs]);
}
