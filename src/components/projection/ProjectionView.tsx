"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/money";
import { MONTH_FULL, MONTH_SHORT, addMonths } from "@/lib/month";
import { CUOTA_OPTS, freeAfter, paysCuota, simulate, type ProjectedMonth } from "@/lib/projection";
import { Bolsi } from "@/components/bolsi/Bolsi";
import { useData } from "@/components/data/DataContext";
import { useShell } from "@/components/shell/ShellContext";
import { useSummary } from "@/components/home/useSummary";
import { DEFAULT_ASSUMPTIONS, useProjection, type Assumptions, type Scenario } from "./useProjection";
import p from "./projection.module.css";

const AS_KEY = "ab-proj-assumptions";
const OFF_KEY = "ab-proj-offset";
const readJson = <T,>(k: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? { ...fallback, ...JSON.parse(v) } : fallback;
  } catch {
    return fallback;
  }
};
const writeJson = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};
const SAVED_KEY = "ab-proj-saved";
type SavedSim = { id: string; desc: string; amount: number; cuotas: number; surcharge: string; offset: number };
const SCENARIOS: [Scenario, string, string][] = [
  ["base", "Base", "Tus ingresos y gastos siguen como hasta ahora."],
  ["opt", "Optimista", "Tus ingresos suben un 10% desde el mes que viene."],
  ["pes", "Pesimista", "Tus ingresos bajan un 10% y el gasto variable sube un 10% desde el mes que viene."],
];
const digitsOnly = (v: string) => v.replace(/\D/g, "").slice(0, 12);

const monthName = (ym: string) => MONTH_FULL[Number(ym.slice(5)) - 1];
const fullName = (ym: string) => `${monthName(ym)} ${ym.slice(0, 4)}`;

/** Planificar › Proyección: "¿Me lo puedo permitir?" y lo que queda libre los próximos 12 meses. */
export function ProjectionView() {
  const { user, openNewTxWith, flash } = useShell();
  const { cards, toDisplay } = useData();
  const { C, pendingFixed, reserve, income, plan, cardsPlanned } = useSummary();
  const cur = user.display_currency;
  const fmt = (n: number) => formatMoney(toDisplay(n, "ARS"), cur);

  const [amountRaw, setAmountRaw] = useState("");
  const [desc, setDesc] = useState("");
  const [cuotas, setCuotas] = useState(6);
  const [surchargeRaw, setSurchargeRaw] = useState("");
  const [sel, setSel] = useState(0);

  const amount = Number(amountRaw) || 0;
  const surcharge = Math.max(0, Number.parseFloat(surchargeRaw.replace(",", ".")) || 0);

  // Supuestos y mes de la primera cuota: se recuerdan en este dispositivo.
  const [as, setAs] = useState<Assumptions>(() => readJson(AS_KEY, DEFAULT_ASSUMPTIONS));
  const [offset, setOffsetState] = useState<number>(() => readJson(OFF_KEY, { v: 0 }).v);
  const updateAs = (patch: Partial<Assumptions>) =>
    setAs((prev) => {
      const next = { ...prev, ...patch };
      writeJson(AS_KEY, next);
      return next;
    });
  const setOffset = (v: number) => {
    setOffsetState(v);
    writeJson(OFF_KEY, { v });
  };
  const custom = as.scenario !== "base" || as.income !== null || as.variable !== null || as.goals;

  const { months, variableMonthly, variableAvg, incomeLater, billsM, goalsMonthly, goalsNeed, activeGoals } = useProjection(as);

  const r = simulate(months, income, { amount, cuotas, surcharge, offset });
  const colOf = (v: number) => (v < 0 ? "var(--red)" : v < r.buffer ? "var(--amb)" : "var(--acc)");

  const worstName = r.worst ? fullName(r.worst.ym).toLowerCase() : "";
  const verdict = {
    none: ["Probá con una compra", "Poné el importe y la cantidad de cuotas. Te mostramos cómo quedan tus próximos 12 meses.", "var(--mut)"],
    ok: ["Te alcanza", `En el mes más ajustado (${worstName}) te quedan ${fmt(r.worstFree)} libres.`, "var(--pos)"],
    tight: ["Entra, pero justo", `En ${worstName} te quedarían ${fmt(r.worstFree)}. Cualquier gasto imprevisto te deja en rojo.`, "var(--amb)"],
    no: ["No te alcanza", `En ${worstName} te faltarían ${fmt(-r.worstFree)}.`, "var(--red)"],
    pre: ["Primero ordená tus cuentas", "Todos los meses de las cuotas ya vienen en rojo sin esta compra. Revisá el plan de pagos antes de sumar otra.", "var(--red)"],
  }[r.verdict] as [string, string, string];

  const red = r.alreadyRed;
  const preNote =
    r.has && red.length
      ? `${red.length === 1 ? fullName(red[0].ym) : `${red.length} meses`} ${red.length === 1 ? "ya venía" : "ya venían"} en rojo sin esta compra (${fmt(red[0].free)}${red.length > 1 ? ` en ${fullName(red[0].ym).toLowerCase()}` : ""}). La cuota lo empeora en ${fmt(r.cuota)}.`
      : "";
  const tip0 =
    !r.has || r.verdict === "ok" || r.verdict === "pre"
      ? ""
      : r.better
        ? `Con ${r.better} cuotas de ${fmt(r.total / r.better)} sí entra con margen.`
        : "Ni en 18 cuotas entra con margen. Conviene esperar a que terminen otras cuotas o juntar una parte antes.";
  const tip = [preNote, tip0].filter(Boolean).join(" ");

  const freeNow = months[0].free;
  const cuotaNow = offset === 0 ? r.cuota : 0;
  const pct = freeNow > 0 ? Math.min(100, (cuotaNow / freeNow) * 100) : cuotaNow ? 100 : 0;
  const maxV = Math.max(1, ...months.map((m) => Math.max(m.free, freeAfter(m, r.cuota, cuotas, offset))));
  const offNote = offset === 0 ? "La primera cuota cuenta en el mes de la compra." : `La primera cuota cae en ${fullName(addMonths(months[0].ym, offset)).toLowerCase()}.`;
  const PX = 150;

  const M: ProjectedMonth = months[Math.min(11, sel)];
  const mq = r.has && paysCuota(M.k, cuotas, offset) ? r.cuota : 0;
  const rows: { label: string; value: number; acc?: boolean }[] =
    M.k === 0
      ? [
          { label: "Ingresos del mes", value: income },
          { label: "Gastos ya realizados", value: -C.out },
          { label: "Obligaciones fijas pendientes", value: -pendingFixed },
          { label: "Reserva gastos variables", value: -reserve },
          { label: "Pagos a tarjetas (plan del mes)", value: -(plan.paid + cardsPlanned) },
        ]
      : [
          { label: "Ingresos estimados", value: incomeLater },
          { label: "Gastos fijos", value: -billsM },
          { label: "Préstamos", value: -M.loansA },
          { label: "Cuotas que ya tenés", value: -M.cuotasA },
          { label: as.variable !== null ? "Gasto variable (tu supuesto)" : "Gasto variable (promedio 3 meses)", value: -variableMonthly },
        ];
  if (M.cardsA) rows.push({ label: "Saldo de tarjetas que queda", value: -M.cardsA });
  if (goalsMonthly) rows.push({ label: "Aportes a metas", value: -goalsMonthly });
  if (mq) rows.push({ label: `Esta compra (cuota ${M.k - offset + 1}/${cuotas})`, value: -mq, acc: true });
  const selFree = M.free - mq;

  const [saved, setSaved] = useState<SavedSim[]>(() => readJson(SAVED_KEY, { list: [] as SavedSim[] }).list);
  const storeSaved = (list: SavedSim[]) => {
    setSaved(list);
    writeJson(SAVED_KEY, { list });
  };
  const saveSim = () => {
    const item: SavedSim = { id: `${Date.now()}`, desc: desc.trim() || "Compra", amount, cuotas, surcharge: surchargeRaw, offset };
    storeSaved([item, ...saved.filter((x) => !(x.desc === item.desc && x.amount === item.amount && x.cuotas === item.cuotas))].slice(0, 8));
    flash(`Guardamos ${item.desc} como compra futura. No se cargó como gasto`, "meta");
  };
  const openSim = (x: SavedSim) => {
    setAmountRaw(String(x.amount));
    setDesc(x.desc === "Compra" ? "" : x.desc);
    setCuotas(x.cuotas);
    setSurchargeRaw(x.surcharge);
    setOffset(x.offset);
  };

  const load = () => {
    const card = cards[0];
    openNewTxWith({ amount: Math.round(r.total).toLocaleString("es-AR"), description: desc, source: card ? `card:${card.id}` : undefined, cuotas: card ? cuotas : 1 });
  };

  return (
    <div className={p.wrap}>
      <section className={p.panel}>
        <div className={p.head}>
          <div>
            <strong className={p.title}>¿Me lo puedo permitir?</strong>
            <span className={p.sub}>Probá una compra antes de hacerla y mirá cómo quedan tus próximos meses.</span>
          </div>
          <button
            className={`${p.clear} material-symbols-rounded`}
            title="Limpiar"
            onClick={() => {
              setAmountRaw("");
              setDesc("");
              setSurchargeRaw("");
              setCuotas(6);
            }}
          >
            restart_alt
          </button>
        </div>

        <label className={p.field}>
          Importe de la compra
          <span className={p.amountBox}>
            <span>$</span>
            <input value={amount ? amount.toLocaleString("es-AR") : ""} onChange={(e) => setAmountRaw(e.target.value.replace(/\D/g, "").slice(0, 12))} inputMode="numeric" placeholder="0" aria-label="Importe" />
          </span>
        </label>
        <label className={p.field}>
          Qué es (opcional)
          <input className={p.input} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ej. Lavarropas" maxLength={60} />
        </label>
        <div className={p.row}>
          <div className={p.field}>
            Cuotas
            <div className={p.seg} role="group" aria-label="Cuotas">
              {CUOTA_OPTS.map((n) => (
                <button key={n} aria-pressed={n === cuotas} onClick={() => setCuotas(n)}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          <label className={p.field}>
            Recargo total
            <span className={p.pctBox}>
              <input value={surchargeRaw} onChange={(e) => setSurchargeRaw(e.target.value.replace(/[^\d.,]/g, "").slice(0, 6))} inputMode="decimal" placeholder="0" aria-label="Recargo" />
              <span>%</span>
            </span>
          </label>
        </div>

        <div className={p.field}>
          Primera cuota
          <div className={p.seg} role="group" aria-label="Primera cuota">
            {["Este mes", "El mes que viene", "En 2 meses"].map((l, i) => (
              <button key={l} aria-pressed={offset === i} onClick={() => setOffset(i)}>
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className={p.sep} />
        <div className={p.verdict} style={{ background: `color-mix(in oklch, ${verdict[2]} 12%, var(--panel))`, borderColor: `color-mix(in oklch, ${verdict[2]} 35%, var(--line2))` }}>
          <Bolsi key={r.verdict} pose={r.verdict === "ok" ? "meta" : r.verdict === "none" ? "bienvenida" : "alerta"} width={56} height={62} />
          <div className={p.verdictText}>
            <strong style={{ color: verdict[2] }}>{verdict[0]}</strong>
            {r.has && r.worst && (
              <span className={p.bigFree}>
                <b style={{ color: colOf(r.worstFree) }}>{fmt(r.worstFree)}</b>
                <small>libres en el mes más ajustado ({worstName})</small>
              </span>
            )}
            <span>{verdict[1]}</span>
            {tip && <span className={p.tip}>{tip}</span>}
          </div>
        </div>
        {/* Sin importe: solo el formulario y el mensaje de Bolsi (v16). */}
        {r.has && (
        <>
        <div className={p.figures}>
          <div>
            <span>Cuota mensual</span>
            <strong>{r.has ? fmt(r.cuota) : "—"}</strong>
          </div>
          <div>
            <span>Te queda libre este mes</span>
            <strong style={{ color: colOf(freeNow - cuotaNow) }}>{fmt(freeNow - cuotaNow)}</strong>
          </div>
          <div>
            <span>{r.has && r.worst ? `Mes más ajustado · ${worstName}` : "Mes más ajustado"}</span>
            <strong style={{ color: r.has && r.worst ? colOf(r.worstFree) : "var(--fg)" }}>{r.has && r.worst ? fmt(r.worstFree) : "—"}</strong>
          </div>
        </div>
        <div className={p.meter}>
          <div className={p.meterHead}>
            <span>Cuánto se come de tu libre de este mes</span>
            <strong>{r.has ? `${(Math.round(pct * 10) / 10).toLocaleString("es-AR")}%` : "0%"}</strong>
          </div>
          <div className={p.meterTrack}>
            <div style={{ width: `${pct}%`, background: colOf(freeNow - cuotaNow) }} />
          </div>
        </div>
        </>
        )}

        {r.has && (
        <span className={p.foot}>
          Total {fmt(r.total)}. {surcharge > 0 ? `Con el recargo pagás ${fmt(r.total - amount)} más que de contado.` : "Sin recargo."} {offNote}
        </span>
        )}
        {r.has && (
          <div className={p.actions}>
            <button className={p.saveSim} onClick={saveSim}>
              <span className="material-symbols-rounded">bookmark_add</span>
              Guardar como compra futura
            </button>
            {cards.length > 0 && (
              <button className={p.load} onClick={load}>
                <span className="material-symbols-rounded">add_card</span>
                La hice: cargar la compra
              </button>
            )}
          </div>
        )}
        {saved.length > 0 && (
          <div className={p.saved}>
            <strong>Compras que estás pensando</strong>
            <small>Guardadas en este dispositivo. No cuentan como gasto.</small>
            {saved.map((x) => (
              <div key={x.id} className={p.savedRow}>
                <button className={p.savedMain} onClick={() => openSim(x)} title="Abrir en el simulador">
                  <span>{x.desc}</span>
                  <small>
                    {fmt(x.amount)} · {x.cuotas === 1 ? "1 pago" : `${x.cuotas} cuotas`}
                  </small>
                </button>
                <button className={`${p.savedDel} material-symbols-rounded`} aria-label={`Quitar ${x.desc}`} onClick={() => storeSaved(saved.filter((y) => y.id !== x.id))}>
                  close
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className={p.side}>
        <section className={p.panel}>
          <div className={p.chartHead}>
            <strong>Lo que te queda libre cada mes</strong>
            <span className={p.keys}>
              <span>
                <i style={{ background: "var(--acc)" }} />
                Con la compra
              </span>
              <span>
                <i className={p.ghostKey} />
                Sin la compra
              </span>
              <span>
                <i className={p.dotKey} />
                Termina una cuota
              </span>
            </span>
          </div>
          <div className={p.bars}>
            {months.map((m) => {
              const a = r.has ? freeAfter(m, r.cuota, cuotas, offset) : m.free;
              const on = m.k === sel;
              return (
                <button key={m.ym} className={p.bar} aria-pressed={on} title={`${fullName(m.ym)} · libre ${fmt(a)}`} onClick={() => setSel(m.k)}>
                  <div className={p.barTop} style={{ height: PX }}>
                    <div className={p.ghost} style={{ height: (Math.max(0, m.free) / maxV) * PX, opacity: r.has && paysCuota(m.k, cuotas, offset) ? 1 : 0 }} />
                    <div className={p.pos} style={{ height: (Math.max(0, a) / maxV) * PX, background: colOf(a) }} />
                  </div>
                  <div className={p.axis} />
                  <div className={p.barBottom}>
                    <div className={p.neg} style={{ height: Math.min(40, (Math.max(0, -a) / maxV) * PX) }} />
                  </div>
                  <span className={p.barLabel}>
                    <i style={{ background: m.ends.length ? "var(--pos)" : "transparent" }} />
                    {MONTH_SHORT[Number(m.ym.slice(5)) - 1].replace(/^./, (c) => c.toUpperCase())}
                    <small>{m.k === 0 ? "hoy" : m.ym.slice(2, 4)}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className={p.panel}>
          <strong className={p.selTitle}>{fullName(M.ym)}</strong>
          {rows.map((row) => (
            <div key={row.label} className={p.selRow} style={{ color: row.acc ? "var(--acc)" : undefined }}>
              <span>{row.label}</span>
              <span>{fmt(row.value)}</span>
            </div>
          ))}
          <div className={p.sep} />
          <div className={p.selFree}>
            <span>Libre</span>
            <span style={{ color: colOf(selFree) }}>{fmt(selFree)}</span>
          </div>
          {M.ends.map((e) => (
            <div key={e.name} className={p.ends}>
              <span className="material-symbols-rounded">event_available</span>
              <span>
                <strong>{e.name}</strong>
                <span>
                  Última cuota. Desde {monthName(addMonths(M.ym, 1)).toLowerCase()} se liberan {fmt(e.amt)} por mes.
                </span>
              </span>
            </div>
          ))}
          <span className={p.note}>
            {M.k === 0
              ? "Este mes usamos lo que ya pasó: ingresos y gastos reales, más lo que falta pagar."
              : `Estimado con ${as.income !== null ? "el ingreso que pusiste" : "tus ingresos de este mes"}, tus gastos fijos, las cuotas que siguen y ${as.variable !== null ? "el gasto variable que pusiste" : "tu gasto variable promedio de los últimos 3 meses"}${as.scenario === "opt" ? " · escenario optimista" : as.scenario === "pes" ? " · escenario pesimista" : ""}.`}
          </span>
        </section>

        <section className={p.panel}>
          <div className={p.asHead}>
            <span>
              <strong className={p.selTitle}>Supuestos</strong>
              <span className={p.sub}>Cambialos y la proyección se recalcula.</span>
            </span>
            {custom && (
              <button className={p.reset} onClick={() => updateAs(DEFAULT_ASSUMPTIONS)}>
                Restablecer
              </button>
            )}
          </div>
          <div className={p.field}>
            Escenario
            <div className={p.seg} role="group" aria-label="Escenario">
              {SCENARIOS.map(([id, label]) => (
                <button key={id} aria-pressed={as.scenario === id} onClick={() => updateAs({ scenario: id })}>
                  {label}
                </button>
              ))}
            </div>
            <small className={p.asNote}>{SCENARIOS.find((x) => x[0] === as.scenario)?.[2]}</small>
          </div>
          <div className={p.row}>
            <label className={p.field}>
              Ingreso por mes ($)
              <input
                className={p.input}
                inputMode="numeric"
                placeholder={Math.round(income).toLocaleString("es-AR")}
                value={as.income !== null ? as.income.toLocaleString("es-AR") : ""}
                onChange={(e) => updateAs({ income: digitsOnly(e.target.value) ? Number(digitsOnly(e.target.value)) : null })}
              />
            </label>
            <label className={p.field}>
              Gasto variable por mes ($)
              <input
                className={p.input}
                inputMode="numeric"
                placeholder={Math.round(variableAvg).toLocaleString("es-AR")}
                value={as.variable !== null ? as.variable.toLocaleString("es-AR") : ""}
                onChange={(e) => updateAs({ variable: digitsOnly(e.target.value) ? Number(digitsOnly(e.target.value)) : null })}
              />
            </label>
          </div>
          <button className={p.switchRow} role="switch" aria-checked={as.goals} onClick={() => updateAs({ goals: !as.goals })} disabled={!activeGoals}>
            <span>
              <strong>Separar los aportes a metas</strong>
              <small>{activeGoals ? `Restamos ${fmt(goalsNeed)} por mes para llegar a tus metas a tiempo.` : "No tenés metas activas."}</small>
            </span>
            <span className={p.switch} data-on={as.goals || undefined} aria-hidden />
          </button>
        </section>
      </div>
    </div>
  );
}
