"use client";

import Link from "next/link";
import { useState } from "react";
import { CATEGORY_BY_ID } from "@/lib/categories";
import { formatMoney } from "@/lib/money";
import { MONTH_FULL, MONTH_SHORT, currentMonth, todayAR } from "@/lib/month";
import { VIEWS } from "@/lib/nav";
import { merchantDomain } from "@/lib/merchants";
import { useData } from "@/components/data/DataContext";
import { useShell } from "@/components/shell/ShellContext";
import { Bolsi } from "@/components/bolsi/Bolsi";
import { daysInMonth, useObligations } from "@/components/debts/obligations";
import { TxIcon } from "@/components/tx/parts";
import { useSummary } from "./useSummary";
import h from "./dashboard.module.css";

const useFmt = () => {
  const { user } = useShell();
  const { toDisplay } = useData();
  return (n: number) => formatMoney(toDisplay(n, "ARS"), user.display_currency);
};

/** "Tenés en cuentas" y "Debés en tarjetas y préstamos" (v16 › Inicio). */
export function KpiCards() {
  const { accounts, cards, loans, rate } = useData();
  const { toArs } = useSummary();
  const fmt = useFmt();
  const inAccounts = accounts.reduce((s, a) => s + toArs(Number(a.balance), a.currency), 0);
  const owed =
    cards.reduce(
      (s, c) => s + Math.max(0, Number(c.balance) + Number(c.balance_usd) * (rate ?? 0) - (Number(c.cycle_paid) + Number(c.cycle_paid_usd) * (rate ?? 0))),
      0,
    ) + loans.reduce((s, l) => s + Number(l.balance), 0);
  return (
    <div className={h.kpis} data-screen-label="Inicio · Tu situación">
      <Link href={VIEWS.acc.href} className={h.kpi}>
        <span className={`${h.kpiIcon} material-symbols-rounded`} style={{ color: "var(--acc)" }}>
          account_balance_wallet
        </span>
        <span className={h.kpiLabel}>Tenés en cuentas</span>
        <strong className={h.kpiValue}>{fmt(inAccounts)}</strong>
      </Link>
      <Link href={VIEWS.debts.href} className={h.kpi}>
        <span className={`${h.kpiIcon} material-symbols-rounded`} style={{ color: "var(--red)" }}>
          credit_card
        </span>
        <span className={h.kpiLabel}>Debés en tarjetas y préstamos</span>
        <strong className={h.kpiValue}>{fmt(owed)}</strong>
      </Link>
    </div>
  );
}

type Notice = { icon: string; text: string; href: string; color: string };

/** "Bolsi notó": hasta 3 avisos calculados con reglas, solo en el mes actual. La X los oculta hasta recargar. */
export function BolsiNoticed() {
  const { month } = useShell();
  const { duplicates, transactions } = useData();
  const { isCurrent, budgets, C, P, prevYm, freeAfterPlan, cardsPlanned, tight: tightPay } = useSummary();
  const obligations = useObligations(month);
  const fmt = useFmt();
  const [hidden, setHidden] = useState(false);
  if (!isCurrent || hidden) return null;

  const today = Number(todayAR().slice(8));
  const notes: Notice[] = [];

  // Presupuesto al 80% o más: la categoría variable más comprometida.
  const tight = budgets.filter((b) => b.kind !== "fix" && b.limit > 0 && b.spent >= 0.8 * b.limit).sort((a, b) => b.spent / b.limit - a.spent / a.limit)[0];
  if (tight) {
    notes.push(
      tight.spent > tight.limit
        ? { icon: "error", text: `Te pasaste ${fmt(tight.spent - tight.limit)} en ${tight.name}`, href: VIEWS.budget.href, color: "var(--red)" }
        : { icon: "donut_large", text: `Llevás el ${Math.round((tight.spent / tight.limit) * 100)}% del presupuesto de ${tight.name}`, href: VIEWS.budget.href, color: "var(--amb)" },
    );
  } else if (P && P.out > 0) {
    // Si no, la categoría variable que más subió contra el mes anterior, a la misma altura del mes.
    const share = today / daysInMonth(month);
    const up = Object.entries(C.byCat)
      .filter(([id]) => CATEGORY_BY_ID[id]?.kind === "var")
      .map(([id, v]) => ({ id, d: v - (P.byCat[id] ?? 0) * share }))
      .sort((a, b) => b.d - a.d)[0];
    if (up && up.d > 1000)
      notes.push({
        icon: "trending_up",
        text: `Vas ${fmt(up.d)} arriba en ${CATEGORY_BY_ID[up.id].name} comparado con ${MONTH_FULL[Number(prevYm.slice(5)) - 1].toLowerCase()}`,
        href: `${VIEWS.mov.href}?cat=${up.id}`,
        color: "var(--amb)",
      });
  }

  // Posibles duplicados del mes.
  const dupCount = transactions.filter((t) => duplicates.has(t.id) && t.date.startsWith(month)).length;
  if (dupCount)
    notes.push({
      icon: "content_copy",
      text: dupCount === 1 ? "Hay un movimiento que parece duplicado" : `Hay ${dupCount} movimientos que parecen duplicados`,
      href: VIEWS.mov.href,
      color: "var(--amb)",
    });

  // Vencimiento cercano: lo próximo sin pagar en los siguientes 5 días.
  const next = obligations.find((o) => !o.paid && o.day - today >= 0 && o.day - today <= 5);
  if (next && notes.length < 3) {
    const d = next.day - today;
    notes.push({
      icon: "event",
      text: `${next.name} vence ${d === 0 ? "hoy" : d === 1 ? "mañana" : `en ${d} días`}`,
      href: VIEWS.cal.href,
      color: d <= 1 ? "var(--red)" : "var(--amb)",
    });
  }
  // Todo el excedente va a tarjetas (y la reserva del día a día ya está contemplada).
  if (notes.length < 3 && cardsPlanned > 0 && Math.abs(freeAfterPlan) < 1 && !tightPay.isShort)
    notes.push({
      icon: "credit_card",
      text: "Este mes destinás todo tu excedente a pagar la tarjeta. Tu reserva para los gastos diarios está contemplada.",
      href: VIEWS.plan.href,
      color: "var(--acc)",
    });
  if (!notes.length) return null;

  return (
    <section className={h.noticed} aria-label="Bolsi notó">
      <div className={h.noticedHead}>
        <Bolsi pose="alerta" width={36} height={36} />
        <strong>Bolsi notó</strong>
        <button className={`${h.noticedClose} material-symbols-rounded`} title="Ocultar hasta que vuelvas a abrir la app" aria-label="Ocultar avisos" onClick={() => setHidden(true)}>
          close
        </button>
      </div>
      <div className={h.noticedList}>
        {notes.slice(0, 3).map((n) => (
          <Link key={n.text} href={n.href} className={h.notice}>
            <span className="material-symbols-rounded" style={{ color: n.color }}>
              {n.icon}
            </span>
            <span>{n.text}</span>
            <span className="material-symbols-rounded">arrow_forward</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Banner rojo cuando no alcanza para lo importante (lleva a "¿Qué pago primero?"). */
export function TightBanner() {
  const { tight, isCurrent } = useSummary();
  if (!isCurrent || !tight.isShort) return null;
  return (
    <Link href={VIEWS.plan.href} className={h.shortAlert} role="alert">
      <span className="material-symbols-rounded">warning</span>
      <span style={{ flex: 1 }}>{tight.title}. Mirá qué pagar primero.</span>
      <span className="material-symbols-rounded">arrow_forward</span>
    </Link>
  );
}

/** Etiqueta corta del vencimiento ("Vencido hace 2d", "Vence hoy", "Mañana", "En 5 días", "28 dic"). */
function dueShort(month: string, day: number) {
  const today = Number(todayAR().slice(8));
  const d = day - today;
  if (d < 0) return { label: `Vencido hace ${-d}d`, color: "var(--red)" };
  if (d === 0) return { label: "Vence hoy", color: "var(--red)" };
  if (d === 1) return { label: "Mañana", color: "var(--red)" };
  if (d <= 7) return { label: `En ${d} días`, color: "var(--amb)" };
  return { label: `${day} ${MONTH_SHORT[Number(month.slice(5)) - 1]}`, color: "var(--mut)" };
}

/** "Qué tenés que pagar": lo pendiente del mes (tarjetas con el monto del plan) y los próximos 5. */
export function PayList() {
  const { plan } = useSummary();
  const cur = currentMonth();
  const obligations = useObligations(cur);
  const fmt = useFmt();
  const planPay = new Map(plan.rows.map((r) => [r.id, r.pay]));

  const items = obligations
    .map((o) => {
      if (o.kind !== "card") return o;
      // Tarjeta: lo que sugiere el plan; pagada si ya hubo pagos y el plan no pide más.
      const pay = planPay.get(o.id) ?? 0;
      return { ...o, amount: pay, paid: o.paid || pay <= 0 };
    })
    .filter((o) => !o.paid);
  const total = items.reduce((s, o) => s + (o.currency === "ARS" ? o.amount : 0), 0);
  const n = items.length;

  return (
    <section className={h.listPanel} data-screen-label="Inicio · Qué tenés que pagar">
      <div className={h.listHead}>
        <span className={h.headCol}>
          <strong>Qué tenés que pagar</strong>
          <span className={h.headSub}>{n ? (n === 1 ? "1 pago pendiente" : `${n} pagos pendientes este mes`) : "Nada pendiente"}</span>
        </span>
        {n > 0 && <strong className={h.headTotal}>{fmt(total)}</strong>}
      </div>
      {items.slice(0, 5).map((o) => {
        const due = dueShort(cur, o.day);
        return (
          <Link key={o.key} href={o.kind === "card" ? VIEWS.plan.href : VIEWS.cal.href} className={h.item}>
            {o.kind === "card" ? (
              <span className={`${h.cardIcon} material-symbols-rounded`}>credit_card</span>
            ) : (
              <TxIcon categoryId={o.categoryId ?? "otros"} domain={o.kind === "bill" ? merchantDomain(o.name) : null} />
            )}
            <span className={h.itemName}>{o.kind === "loan" ? o.name.replace(/Préstamo personal/i, "Préstamo") : o.name}</span>
            <span className={`${h.itemDate} ${h.itemDue}`} style={{ color: due.color }}>
              {due.label}
            </span>
            <span className={h.itemAmount}>{o.currency === "ARS" ? fmt(o.amount) : formatMoney(o.amount, o.currency)}</span>
          </Link>
        );
      })}
      {!n && (
        <div className={h.emptyList}>
          <span className="material-symbols-rounded" style={{ color: "var(--pos)", verticalAlign: "middle", marginRight: 6 }}>
            check_circle
          </span>
          Estás al día con todo lo de este mes.
        </div>
      )}
      <Link href={VIEWS.plan.href} className={h.listFoot}>
        Ver pagos →
      </Link>
    </section>
  );
}

/** "Últimos movimientos" del mes, con la marca de posible duplicado. */
export function LatestPanel() {
  const { month, setDetailId } = useShell();
  const { transactions, deleteTxs, duplicates } = useData();
  const list = transactions.filter((t) => t.date.startsWith(month)).slice(0, 6);
  return (
    <section className={h.listPanel} data-screen-label="Inicio · Últimos movimientos">
      <div className={h.listHead}>
        <strong>Últimos movimientos</strong>
        <Link href={VIEWS.mov.href} className={h.more}>
          Ver todos →
        </Link>
      </div>
      {list.map((t) => (
        <div
          key={t.id}
          className={h.item}
          role="button"
          tabIndex={0}
          onClick={() => setDetailId(t.id)}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setDetailId(t.id))}
        >
          <TxIcon categoryId={t.category_id} domain={t.merchant_domain} />
          <span className={h.itemName}>
            <span className={h.itemText}>{t.description}</span>
            {duplicates.has(t.id) && (
              <button
                className={h.dupPill}
                title="Mismo comercio y monto que otro movimiento del mismo día o del día anterior. Tocá para eliminar este."
                onClick={(e) => {
                  e.stopPropagation();
                  void deleteTxs([t.id], "Eliminamos el duplicado");
                }}
              >
                <span className="material-symbols-rounded">content_copy</span>¿Duplicado? Eliminar
              </button>
            )}
          </span>
          <span className={h.itemDate}>
            {Number(t.date.slice(8))} {MONTH_SHORT[Number(t.date.slice(5, 7)) - 1]}
          </span>
          <span className={h.itemAmount} style={{ color: t.type === "in" ? "var(--pos)" : t.type === "card_payment" ? "var(--mut)" : "var(--fg)" }}>
            {t.type === "in" ? "+" : "−"}
            {formatMoney(Number(t.amount), t.currency)}
          </span>
        </div>
      ))}
      {!list.length && <div className={h.emptyList}>Sin movimientos en este mes.</div>}
    </section>
  );
}
