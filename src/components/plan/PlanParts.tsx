"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/money";
import type { Strategy } from "@/lib/plan";
import { compareStrategies, monthsLabel } from "@/lib/strategies";
import { useData } from "@/components/data/DataContext";
import { useShell } from "@/components/shell/ShellContext";
import { useSummary } from "@/components/home/useSummary";
import { useProjection } from "@/components/projection/useProjection";
import p from "./plan.module.css";

const useFmt = () => {
  const { user } = useShell();
  const { toDisplay } = useData();
  return (n: number) => formatMoney(toDisplay(n, "ARS"), user.display_currency);
};

/** "Cómo calculamos cuánto pagar": de los ingresos a lo que va a tarjetas y lo que sobra. Cerrado por defecto. */
export function PlanCalc() {
  const { plan, income, C, pendingFixed, reserve } = useSummary();
  const fmt = useFmt();
  const [open, setOpen] = useState(false);
  const rows: [string, string | null, number, boolean?][] = [
    ["Ingresos del mes", "Lo que cargaste como ingreso", income],
    ["Gastos que ya hiciste", null, -C.out],
    ["Fijos y cuotas que faltan pagar", "Servicios, alquiler y préstamos que todavía no pagaste", -pendingFixed],
    ["Reserva para gastos variables", "Lo que te queda del presupuesto de súper, transporte y otros gastos del día a día", -reserve],
    ["Disponible para tarjetas", null, plan.available, true],
    ...(plan.paid > 0 ? ([["Ya pagaste en tarjetas", null, -plan.paid]] as [string, null, number][]) : []),
    ["Mínimos que faltan", "Van primero, en todas las tarjetas, para no caer en mora", -plan.mins],
    ["Extra según tu estrategia", "Lo que sobra va a la tarjeta que indica la estrategia elegida", -Math.max(0, plan.cardsTotal - plan.mins)],
    ["Te sobra", null, plan.leftover, true],
  ];
  return (
    <section className={p.calc}>
      <button className={p.calcToggle} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="material-symbols-rounded">calculate</span>
        <span>Cómo calculamos cuánto pagar</span>
        <span className="material-symbols-rounded">{open ? "expand_less" : "expand_more"}</span>
      </button>
      {open && (
        <dl className={p.calcList}>
          {rows.map(([label, note, v, total]) => (
            <div key={label} className={p.calcRow} data-total={total || undefined}>
              <dt>
                {label}
                {note && <small>{note}</small>}
              </dt>
              <dd>{v < 0 ? `− ${fmt(-v)}` : fmt(v)}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

const STRAT_LABEL: Record<Strategy, string> = { intereses: "Evitar intereses", avalancha: "Avalancha", bola: "Bola de nieve" };
const STRAT_WHY: Record<Strategy, string> = {
  intereses: "no se te pasa ningún vencimiento",
  bola: "cerrás tarjetas antes y tenés menos pagos por mes",
  avalancha: "atacás primero la tasa más alta",
};

/** "Qué pasa con cada estrategia": interés y tiempo hasta saldar; la fila elegida es la estrategia. */
export function StrategyTable() {
  const { user, updatePrefs } = useShell();
  const { plan } = useSummary();
  const { freeAvg } = useProjection();
  const fmt = useFmt();
  const cards = plan.rows.map((r) => ({ id: r.id, balance: r.balance, paid: r.paid ?? 0, min: r.min, tna: r.tna, dueDay: r.dueDay })).filter((c) => c.balance - c.paid > 0.5);
  if (!cards.length) return null;
  const cmp = compareStrategies(cards, freeAvg);
  const sel = user.pay_strategy;
  const r = cmp.results;
  const bestInt = r[cmp.best].interest;
  const minInfo = cmp.onlyMin.done ? ` y ${monthsLabel(cmp.onlyMin)}` : ", durante más de 10 años";

  let verdict: string;
  if (cmp.tight)
    verdict = `Hoy te alcanza solo para los mínimos, así que todas las estrategias dan lo mismo: ${fmt(r[sel].interest)} de interés y ${monthsLabel(r[sel])}. La estrategia empieza a importar cuando te sobra algo para pagar de más.`;
  else if (cmp.allEqual)
    verdict = `Con ${fmt(cmp.budget)} por mes cancelás todo en ${monthsLabel(r[sel])} con cualquier estrategia: el orden casi no cambia el interés (${fmt(r[sel].interest)}). Lo que sí importa es no pagar solo el mínimo: serían ${fmt(cmp.onlyMin.interest)}${cmp.onlyMin.done ? ` y ${monthsLabel(cmp.onlyMin)}` : " durante más de 10 años"}.`;
  else if (Math.abs(r[sel].interest - bestInt) < 1)
    verdict = `Con ${STRAT_LABEL[sel]} pagás lo menos posible de interés: ${fmt(r[sel].interest)} en total, y terminás de pagar las tarjetas en ${monthsLabel(r[sel])}. Pagando solo el mínimo serían ${fmt(cmp.onlyMin.interest)}${minInfo}.`;
  else {
    const a = r[sel];
    const b = r[cmp.best];
    const when = a.months === b.months ? ", en el mismo tiempo" : ` y terminás ${a.months > b.months ? "después" : "antes"} (${monthsLabel(a)} contra ${monthsLabel(b)})`;
    verdict = `Con ${STRAT_LABEL[sel]} pagás ${fmt(a.interest - bestInt)} más de interés que con ${STRAT_LABEL[cmp.best]}${when}. A cambio, ${STRAT_WHY[sel]}.`;
  }

  const strategies: Strategy[] = ["intereses", "avalancha", "bola"];
  return (
    <section className={p.compare}>
      <div className={p.compareHead}>
        <strong>Qué pasa con cada estrategia</strong>
        <span>Tocá una fila para elegirla</span>
      </div>
      <div className={p.compareTable} role="table" aria-label="Comparación de estrategias">
        <div className={p.compareRow} role="row" data-head>
          <span role="columnheader">Estrategia</span>
          <span role="columnheader">Intereses</span>
          <span role="columnheader">Sin deuda en</span>
          <span role="columnheader">Diferencia</span>
        </div>
        {strategies.map((s) => {
          const on = s === sel;
          const isBest = !cmp.allEqual && s === cmp.best;
          return (
            <button key={s} className={p.compareRow} role="row" data-on={on || undefined} aria-selected={on} onClick={() => updatePrefs({ pay_strategy: s })}>
              <span role="cell" className={p.compareName}>
                <span className="material-symbols-rounded" style={{ color: on ? "var(--acc)" : "var(--dim)" }}>
                  {on ? "radio_button_checked" : "radio_button_unchecked"}
                </span>
                <span>
                  <strong>{STRAT_LABEL[s]}</strong>
                  <small style={{ color: on ? "var(--acc)" : isBest ? "var(--pos)" : "var(--mut)" }}>{on ? "La que usás" : isBest ? "Menos interés" : "Tocá para elegirla"}</small>
                </span>
              </span>
              <span role="cell">{fmt(r[s].interest)}</span>
              <span role="cell">{monthsLabel(r[s])}</span>
              <span role="cell" style={{ color: cmp.allEqual || isBest ? "var(--pos)" : "var(--amb)" }}>
                {cmp.allEqual ? "Igual" : isBest ? "La más barata" : `+${fmt(r[s].interest - bestInt)}`}
              </span>
            </button>
          );
        })}
        <div className={p.compareRow} role="row" data-min>
          <span role="cell" className={p.compareName}>
            <span className="material-symbols-rounded" style={{ color: "var(--red)" }}>
              warning
            </span>
            <span>
              <strong>Pagar solo el mínimo</strong>
              <small>Para comparar</small>
            </span>
          </span>
          <span role="cell">{fmt(cmp.onlyMin.interest)}</span>
          <span role="cell">{monthsLabel(cmp.onlyMin)}</span>
          <span role="cell" style={{ color: "var(--red)" }}>
            +{fmt(cmp.onlyMin.interest - bestInt)}
          </span>
        </div>
      </div>
      <p className={p.compareNote}>Suponemos que cada mes destinás {fmt(cmp.budget)} a las tarjetas, que no sumás compras nuevas y que las tasas no cambian.</p>
      <div className={p.compareVerdict}>
        <span className="material-symbols-rounded">lightbulb</span>
        <span>{verdict}</span>
      </div>
    </section>
  );
}
