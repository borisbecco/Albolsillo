"use client";

import { useState } from "react";
import { PartialPay, billPaidMessage } from "@/components/debts/PartialPay";
import { formatMoney } from "@/lib/money";
import { MONTH_FULL, currentMonth } from "@/lib/month";
import { merchantDomain } from "@/lib/merchants";
import { useData } from "@/components/data/DataContext";
import { useShell } from "@/components/shell/ShellContext";
import { useSummary } from "@/components/home/useSummary";
import { daysInMonth } from "@/components/debts/obligations";
import { TxIcon } from "@/components/tx/parts";
import p from "./plan.module.css";

/**
 * "Tu plan de diciembre" (revisión de diseño): primero qué hacer, cuánto pagar y cuándo.
 * La comparación de estrategias y los intereses quedan en el detalle.
 */
export function PlanSummary() {
  const { user, flash, setDebtSheet, isPastMonth } = useShell();
  const { cards, toDisplay, payBill } = useData();
  const [partialFor, setPartialFor] = useState<string | null>(null);
  const { plan, pendingBills, pendingLoans, reserve, freeAfterPlan } = useSummary();
  const fmt = (n: number) => formatMoney(toDisplay(n, "ARS"), user.display_currency);
  const month = currentMonth();
  const mName = MONTH_FULL[Number(month.slice(5)) - 1].toLowerCase();
  const last = daysInMonth(month);

  type Row = { key: string; day: number; node: React.ReactNode; extra?: React.ReactNode };
  const rows: Row[] = [
    ...pendingBills.map((b) => {
      const day = Math.min(b.due_day, last);
      return {
        key: `b${b.id}`,
        day,
        node: (
          <div className={p.payRow}>
            <TxIcon categoryId={b.category_id} domain={merchantDomain(b.name)} size={36} />
            <span className={p.payName}>
              <strong>{b.name}</strong>
              <span>
                Vence el {day} de {mName}
                {b.full > Number(b.amount) ? ` · pagaste ${formatMoney(b.full - Number(b.amount), b.currency)} de ${formatMoney(b.full, b.currency)}` : ""}
              </span>
            </span>
            <span className={p.payAmt}>{formatMoney(Number(b.amount), b.currency)}</span>
            {!isPastMonth && (
              <button className={p.partLink} onClick={() => setPartialFor(partialFor === b.id ? null : b.id)} title="Pagar una parte (p. ej. expensas en dos veces)">
                Una parte
              </button>
            )}
            <button
              className={p.payBtn}
              disabled={isPastMonth}
              onClick={async () => {
                const r = await payBill(b.id, month);
                if (r) flash(billPaidMessage(b.name, r, b.full, b.currency), "gasto");
              }}
            >
              {b.full > Number(b.amount) ? "Pagar el resto" : "Ya lo pagué"}
            </button>
          </div>
        ),
        extra:
          partialFor === b.id ? (
            <PartialPay billId={b.id} name={b.name} total={b.full} left={Number(b.amount)} currency={b.currency} month={month} onDone={() => setPartialFor(null)} />
          ) : null,
      };
    }),
    ...pendingLoans.map((l) => {
      const day = Math.min(l.due_day, last);
      return {
        key: `l${l.id}`,
        day,
        node: (
          <div className={p.payRow}>
            <TxIcon categoryId="prestamo" domain={null} size={36} />
            <span className={p.payName}>
              <strong>{l.name.replace(/Préstamo personal/i, "Préstamo")}</strong>
              <span>
                Cuota {l.n + 1} de {l.of} · vence el {day} de {mName}
              </span>
            </span>
            <span className={p.payAmt}>{fmt(Number(l.installment))}</span>
            <button className={p.payBtn} disabled={isPastMonth} onClick={() => setDebtSheet({ kind: "loanpay", id: l.id })}>
              Pagar cuota
            </button>
          </div>
        ),
      };
    }),
    ...plan.rows
      .filter((r) => !r.done)
      .map((r, i) => {
        const c = cards.find((x) => x.id === r.id);
        const day = Math.min(r.dueDay, last);
        const paid = r.paid ?? 0;
        const statement = r.balance;
        const cover = statement > 0 ? Math.min(1, (paid + r.pay) / statement) : 1;
        return {
          key: `c${r.id}`,
          day,
          node: (
            <div className={p.payCard} data-tour={i === 0 ? "plancard" : undefined}>
              <div className={p.payRow}>
                <span className={`${p.payCardIcon} material-symbols-rounded`}>credit_card</span>
                <span className={p.payName}>
                  <strong>{r.name}</strong>
                  <span>
                    Vence el {day} de {mName}
                    {paid > 0 ? ` · ya pagaste ${fmt(paid)}` : ""}
                  </span>
                </span>
                <span className={p.payAmt}>
                  {fmt(r.pay)}
                  <small style={{ color: r.tagColor }}>{r.tag}</small>
                </span>
                {c && (
                  <button className={p.payBtn} disabled={isPastMonth} onClick={() => setDebtSheet({ kind: "cardpay", id: c.id })}>
                    Registrar pago
                  </button>
                )}
              </div>
              <div className={p.payCover}>
                <span>
                  Cobertura del resumen <strong>{Math.round(cover * 100)}%</strong>
                </span>
                <div className={p.payTrack} role="progressbar" aria-label={`Cobertura del resumen de ${r.name}`} aria-valuetext={`${Math.round(cover * 100)}%`}>
                  <div style={{ width: `${cover * 100}%`, background: r.tagColor }} />
                </div>
                <span>
                  Saldo pendiente después del pago <strong>{fmt(r.left)}</strong>
                </span>
              </div>
            </div>
          ),
        };
      }),
  ].sort((a, b) => a.day - b.day);

  const usdBills = pendingBills.some((b) => b.currency === "USD");

  return (
    <section className={p.summary} data-screen-label="Plan · Tu plan del mes">
      <div className={p.summaryHead}>
        <span>Tu plan de {mName}</span>
        <strong>{fmt(Math.max(0, plan.available - plan.paid))}</strong>
        <small>Disponible para pagar tarjetas{plan.paid > 0 ? ` (ya pagaste ${fmt(plan.paid)})` : ""}</small>
      </div>

      <div className={p.summaryBlock}>
        <strong className={p.summaryTitle}>Qué tenés que pagar</strong>
        {rows.length ? rows.map((r) => <div key={r.key}>{r.node}{r.extra}</div>) : <span className={p.summaryEmpty}>Estás al día con todo lo de {mName}.</span>}
        {usdBills && <small className={p.summaryNote}>Los gastos fijos en dólares se muestran en dólares.</small>}
      </div>

      <div className={p.summaryFoot}>
        <div>
          <span className="material-symbols-rounded">shopping_basket</span>
          <span>Reserva para tus gastos diarios</span>
          <strong>{fmt(reserve)}</strong>
        </div>
        <div>
          <span className="material-symbols-rounded">savings</span>
          <span>{freeAfterPlan < 0 ? "Te falta este mes" : "Sobrante del mes"}</span>
          <strong style={{ color: freeAfterPlan < 0 ? "var(--red)" : freeAfterPlan > 0 ? "var(--pos)" : "var(--fg)" }}>{fmt(Math.abs(freeAfterPlan))}</strong>
        </div>
      </div>
      <small className={p.summaryNote}>
        Ordenado por fecha de vencimiento. La comparación de estrategias y el cálculo de intereses están en el detalle, más abajo.
      </small>
    </section>
  );
}
