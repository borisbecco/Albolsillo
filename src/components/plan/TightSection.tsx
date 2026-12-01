"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/money";
import { currentMonth } from "@/lib/month";
import { computeTight, type TightItem, type TightTier } from "@/lib/tight";
import { useData } from "@/components/data/DataContext";
import { useShell } from "@/components/shell/ShellContext";
import { useSummary } from "@/components/home/useSummary";
import { TxIcon } from "@/components/tx/parts";
import p from "./plan.module.css";

const TIER_COLOR: Record<TightTier, string> = {
  1: "var(--red)",
  2: "var(--red)",
  3: "var(--amb)",
  4: "var(--amb)",
  5: "var(--acc)",
  6: "var(--mut)",
  7: "var(--pos)",
};

const digits = (v: string) => v.replace(/\D/g, "");

function ItemIcon({ it }: { it: TightItem }) {
  if (it.domain) return <TxIcon categoryId={it.categoryId ?? "otros"} domain={it.domain} size={36} />;
  return (
    <span className={`${p.tightIcon} material-symbols-rounded`} style={{ color: TIER_COLOR[it.tier], background: `color-mix(in oklch, ${TIER_COLOR[it.tier]} 14%, var(--panel))` }}>
      {it.icon}
    </span>
  );
}

/** "¿Qué pago primero si no me alcanza?" (handoff v13/v16). Se abre sola si no alcanza para lo importante. */
export function TightSection() {
  const { user, flash } = useShell();
  const { toDisplay, accounts, pauseBill } = useData();
  const { tightInput, tight: auto, reserve, toArs } = useSummary();
  const [manual, setManual] = useState(false);
  const [raw, setRaw] = useState<string>("");
  const cur = user.display_currency;
  const fmt = (n: number) => formatMoney(toDisplay(n, "ARS"), cur);

  if (!auto.items.length) return null;
  const open = auto.isShort || manual;
  const t = computeTight({ ...tightInput, amount: raw ? Number(raw) : null });

  const tryLess = () => {
    setRaw(String(Math.round((auto.needEss * 0.75) / 10000) * 10000));
    setManual(true);
  };
  const close = () => {
    setManual(false);
    setRaw("");
  };

  const savings = accounts.filter((a) => /ahorro|plazo|fci/i.test(a.name)).reduce((s, a) => s + toArs(Number(a.balance), a.currency), 0);
  const skippedSubs = t.skip.filter((s) => s.pausable);
  const tips = [
    t.short > 0 && reserve > 0 && {
      icon: "content_cut",
      text: `Te quedan ${fmt(reserve)} de presupuesto para gastos variables este mes. Recortar ${fmt(Math.min(reserve, t.short))} de ahí ${reserve >= t.short ? "cubre lo que falta" : "achica la diferencia"}.`,
    },
    t.short > 0 && savings > 0 && { icon: "savings", text: `Tenés ${fmt(savings)} en cuentas de ahorro. Usar una parte cuesta menos que la mora.` },
    t.skip.some((s) => s.tier === 3) && {
      icon: "call",
      text: "Si no llegás a un mínimo o a una cuota, llamá al banco antes del vencimiento. Suelen ofrecer refinanciar el saldo en cuotas fijas.",
    },
    skippedSubs.length > 0 && { icon: "pause_circle", text: `Pausar las suscripciones de la lista te libera ${fmt(skippedSubs.reduce((s, x) => s + x.amount, 0))} este mes.` },
  ].filter(Boolean) as { icon: string; text: string }[];

  const pause = async (it: TightItem) => {
    if (await pauseBill(it.id, currentMonth())) flash(`Pausaste ${it.name} este mes`, "bienvenida");
  };

  return (
    <section className={p.tight} data-screen-label="Plan · Qué pago primero">
      <div className={p.tightHead}>
        <span className={`${p.tightHeadIcon} material-symbols-rounded`}>low_priority</span>
        <div className={p.tightTitle}>
          <strong>¿Qué pago primero si no me alcanza?</strong>
          <span>Ordenamos todo lo que vence este mes según lo que pasa si no lo pagás.</span>
        </div>
        {open && !auto.isShort && (
          <button className={`${p.iconBtn} material-symbols-rounded`} aria-label="Cerrar" onClick={close}>
            close
          </button>
        )}
      </div>

      {!open ? (
        <button className={p.ghostBtn} onClick={tryLess}>
          <span className="material-symbols-rounded">tune</span>Probar con menos plata
        </button>
      ) : (
        <>
          <div className={p.tightSummary}>
            <label className={p.tightCell}>
              <span className={p.tightLabel}>
                <span className="material-symbols-rounded">edit</span>Tenés para pagar
              </span>
              <span className={p.tightInput}>
                $
                <input inputMode="numeric" aria-label="Plata disponible para pagos" value={raw ? Number(raw).toLocaleString("es-AR") : Math.round(auto.auto).toLocaleString("es-AR")} onChange={(e) => setRaw(digits(e.target.value))} />
              </span>
              {raw && Number(raw) !== auto.auto && (
                <button type="button" className={p.linkBtn} onClick={() => setRaw("")}>
                  Volver a {fmt(auto.auto)}
                </button>
              )}
            </label>
            <div className={p.tightCell}>
              <span className={p.tightLabel}>Necesitás para lo importante</span>
              <strong>{fmt(t.needEss)}</strong>
              <small>Todo, con tarjetas completas: {fmt(t.need)}</small>
            </div>
            <div className={p.tightCell}>
              <span className={p.tightLabel}>{t.short > 0 ? "Te faltan" : "Te sobran"}</span>
              <strong style={{ color: t.short > 0 ? "var(--red)" : "var(--pos)" }}>{fmt(t.short > 0 ? t.short : t.spare)}</strong>
              <small>{t.short > 0 ? "para cubrir lo importante" : t.skip.length ? "pero no alcanza para todo" : "después de pagar todo"}</small>
            </div>
          </div>

          {t.blocked && t.left > 0 && (
            <div className={p.tightHold}>
              <span className="material-symbols-rounded">savings</span>
              Te quedan {fmt(t.left)} sin asignar. Guardalos: con {fmt(t.blocked.amount - t.left)} más cubrís {t.blocked.name}, que es lo siguiente en importancia.
            </div>
          )}

          <div className={p.tightBlock}>
            <div className={p.tightBlockHead}>
              <span className="material-symbols-rounded" style={{ color: "var(--pos)" }}>
                check
              </span>
              <strong>Pagá, en este orden</strong>
              <span>{fmt(t.pay.reduce((s, x) => s + x.paidAmount, 0))}</span>
            </div>
            {t.pay.map((it, i) => (
              <div key={it.key} className={p.tightRow}>
                <span className={p.tightN}>{i + 1}</span>
                <ItemIcon it={it} />
                <span className={p.tightName}>
                  <strong>{it.name}</strong>
                  <span>
                    {it.group} · vence el {it.day}
                  </span>
                </span>
                <span className={p.tightAmt}>
                  {fmt(it.paidAmount)}
                  {it.partial && it.paidAmount < it.full && <small>de {fmt(it.full)}</small>}
                </span>
              </div>
            ))}
            {!t.pay.length && <div className={p.tightEmpty}>Con este monto no llegás a cubrir nada completo.</div>}
          </div>

          <div className={p.tightBlock}>
            <div className={p.tightBlockHead}>
              <span className="material-symbols-rounded" style={{ color: "var(--amb)" }}>
                schedule
              </span>
              <strong>Posponé o negociá</strong>
              <span>{fmt(t.skip.reduce((s, x) => s + x.amount, 0))}</span>
            </div>
            {t.skip.map((it) => (
              <div key={it.key} className={`${p.tightRow} ${p.tightSkip}`}>
                <ItemIcon it={it} />
                <span className={p.tightName}>
                  <strong>{it.name}</strong>
                  <span>{it.group}</span>
                  <span className={p.tightCons}>{it.cons}</span>
                  {it.pausable && (
                    <button className={p.linkBtn} onClick={() => void pause(it)}>
                      <span className="material-symbols-rounded">pause</span>Pausar este mes
                    </button>
                  )}
                </span>
                <span className={p.tightAmt}>{fmt(it.amount)}</span>
              </div>
            ))}
            {!t.skip.length && <div className={p.tightEmpty}>Nada. Llegás a pagar todo.</div>}
          </div>

          {tips.length > 0 && (
            <div className={p.tightBlock}>
              <div className={p.tightBlockHead}>
                <span className="material-symbols-rounded" style={{ color: "var(--acc)" }}>
                  lightbulb
                </span>
                <strong>Para achicar la diferencia</strong>
              </div>
              {tips.slice(0, 4).map((x) => (
                <div key={x.icon} className={p.tightTip}>
                  <span className="material-symbols-rounded">{x.icon}</span>
                  {x.text}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
