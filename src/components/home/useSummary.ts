"use client";

import { useMemo } from "react";
import { CATEGORIES } from "@/lib/categories";
import { addMonths, currentMonth } from "@/lib/month";
import { computePlan, interestByStrategy, monthTotals, type PlanCard } from "@/lib/plan";
import type { Currency } from "@/lib/money";
import { computeTight } from "@/lib/tight";
import { merchantDomain } from "@/lib/merchants";
import { daysInMonth } from "@/components/debts/obligations";
import { useData } from "@/components/data/DataContext";
import { useShell } from "@/components/shell/ShellContext";

/** Resumen del mes elegido (S), el anterior (P) y el plan del mes actual. Todo en pesos. */
export function useSummary() {
  const { month, user, months } = useShell();
  const { transactions, bills, cards, loans, isBillPaid, billPaidAmount, rate, budgetFor, customCategories } = useData();

  return useMemo(() => {
    const toArs = (n: number, c: Currency) => (c === "USD" ? (rate ? n * rate : 0) : n);
    const cur = currentMonth();
    const isCurrent = month === cur;
    const prevYm = addMonths(month, -1);
    const hasPrev = months.includes(prevYm);

    const S = monthTotals(transactions, month, toArs);
    const P = hasPrev ? monthTotals(transactions, prevYm, toArs) : null;
    const C = isCurrent ? S : monthTotals(transactions, cur, toArs);

    // Gastos fijos y cuotas de préstamos todavía no pagados este mes.
    // Lo que falta de cada gasto fijo (si pagaste una parte, solo el resto).
    const leftOf = (b: (typeof bills)[number]) => Math.max(0, Number(b.amount) - billPaidAmount(b.id, cur));
    const pendingBills = bills.filter((b) => !isBillPaid(b.id, cur) && leftOf(b) > 0.5).map((b) => ({ ...b, amount: leftOf(b).toFixed(2), full: Number(b.amount) }));
    const pendingLoans = loans.filter((l) => l.n < l.of && l.last_paid_month !== cur);
    const pendingFixed =
      pendingBills.reduce((s, b) => s + toArs(Number(b.amount), b.currency), 0) + pendingLoans.reduce((s, l) => s + Number(l.installment), 0);

    // Presupuesto del mes actual por categoría y reserva variable (lo que falta gastar de lo presupuestado).
    const budgets = CATEGORIES.filter((c) => c.type === "out" && c.id !== "prestamo").map((c) => ({
      ...c,
      limit: budgetFor(cur, c.id).amount,
      spent: C.byCat[c.id] ?? 0,
    }));
    const reserve = budgets.filter((b) => b.kind === "var").reduce((s, b) => s + Math.max(0, b.limit - b.spent), 0);

    // Ingreso del mes: lo cargado o, si es más, lo esperado según el onboarding (sueldo + US$).
    const expected = toArs(Number(user.salary ?? 0), user.salary_currency) + toArs(Number(user.usd_income ?? 0), user.other_income_currency);
    const income = Math.max(C.inc, expected);

    const planCards: PlanCard[] = cards.map((c) => ({
      id: c.id,
      name: c.name,
      // Pesos + dólares al dólar del día; lo pagado del ciclo se descuenta en el plan.
      balance: Number(c.balance) + toArs(Number(c.balance_usd), "USD"),
      paid: Number(c.cycle_paid) + toArs(Number(c.cycle_paid_usd), "USD"),
      min: Number(c.min_payment),
      dueDay: c.due_day,
      tna: Number(c.tna),
    }));
    const planInput = { income, spent: C.out, pendingFixed, reserve, cards: planCards };
    const plan = computePlan({ ...planInput, strategy: user.pay_strategy });
    const interest = interestByStrategy(planInput);

    // Gasto proyectado: lo hecho más los fijos pendientes (solo en el mes actual).
    const projectedOut = S.out + (isCurrent ? pendingFixed : 0);
    const saveRate = S.inc ? (S.inc - projectedOut) / S.inc : 0;
    const prevSaveRate = P && P.inc ? (P.inc - P.out) / P.inc : 0;

    // ¿Qué pago primero si no me alcanza? (con lo que calcula la app)
    const last = daysInMonth(cur);
    const paidCards = planCards.reduce((x, c) => x + (c.paid ?? 0), 0);
    const availNet = income - C.out - reserve - paidCards;
    const tightInput = {
      bills: pendingBills.map((b) => ({
        id: b.id,
        name: b.name,
        amount: toArs(Number(b.amount), b.currency),
        day: Math.min(b.due_day, last),
        categoryId: b.category_id,
        domain: merchantDomain(b.name),
      })),
      loans: pendingLoans.map((l) => ({ id: l.id, name: l.name, installment: Number(l.installment), day: Math.min(l.due_day, last), tna: Number(l.tna) })),
      cards: cards.map((c, i) => ({ ...planCards[i], paid: planCards[i].paid ?? 0, day: Math.min(c.due_day, last), bank: c.bank })),
      availNet,
      pendingFixed,
    };
    const tight = computeTight({ ...tightInput, amount: null });
    // Antes del plan: ingresos − gastado − fijos pendientes − reserva del día a día (lo que queda para tarjetas).
    const endOfMonth = income - C.out - pendingFixed - reserve;
    // "Te queda libre a fin de mes": además, lo ya pagado y lo que el plan destina a tarjetas (si no alcanza
    // para los mínimos, el faltante sale negativo).
    const cardsPlanned = Math.max(plan.cardsTotal, plan.mins);
    const freeAfterPlan = endOfMonth - plan.paid - cardsPlanned;
    const plannedPayments = pendingFixed + cardsPlanned;

    return { toArs, isCurrent, budgets, tightInput, tight, endOfMonth, freeAfterPlan, plannedPayments, cardsPlanned, availNet, prevYm, S, P, C, pendingFixed, pendingBills, pendingLoans, reserve, income, plan, interest, projectedOut, saveRate, prevSaveRate };
    // customCategories: la lista de categorías cambia al crear una propia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, months, user, transactions, bills, cards, loans, isBillPaid, billPaidAmount, rate, budgetFor, customCategories]);
}
