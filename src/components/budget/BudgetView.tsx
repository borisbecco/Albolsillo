"use client";

import { useState, type FormEvent } from "react";
import { CATEGORIES, catColor } from "@/lib/categories";
import { formatMoney, maskAmountEvent, parseAmount, toDecimal, toInput } from "@/lib/money";
import { MONTH_FULL } from "@/lib/month";
import { monthTotals } from "@/lib/plan";
import { useData } from "@/components/data/DataContext";
import { useShell } from "@/components/shell/ShellContext";
import b from "./budget.module.css";

const RING = 326.7; // 2πr con r = 52
const VIEW_KEY = "ab-budget-view";

/** "A, B y C" */
const joinNames = (l: string[]) => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}`);

/** Presupuesto del mes: límite por categoría (editable), gastado y restante. */
export function BudgetView() {
  const { month, isPastMonth, flash } = useShell();
  const { transactions, budgetFor, saveBudget, rate, deleteCategory, bills, isBillPaid, billPaidAmount } = useData();
  const removeCategory = async (id: string, name: string) => {
    if (await deleteCategory(id)) flash(`Borramos ${name}`);
  };
  const toArs = (n: number, c: "ARS" | "USD") => (c === "USD" ? (rate ? n * rate : 0) : n);
  const totals = monthTotals(transactions, month, toArs);
  // Comprometido: gastos fijos de este mes que todavía no pagaste (no son gasto todavía, pero ya están previstos).
  const committedBy: Record<string, number> = {};
  if (!isPastMonth)
    for (const bl of bills)
      if (!isBillPaid(bl.id, month)) committedBy[bl.category_id] = (committedBy[bl.category_id] ?? 0) + toArs(Math.max(0, Number(bl.amount) - billPaidAmount(bl.id, month)), bl.currency);
  const mName = MONTH_FULL[Number(month.slice(5)) - 1].toLowerCase();

  // Primero las que están más cerca del límite; las que no tienen límite, al final.
  const rows = CATEGORIES.filter((c) => c.type === "out" && c.id !== "prestamo")
    .map((c) => {
      const { amount, custom: ownLimit } = budgetFor(month, c.id);
      return { ...c, limit: amount, ownLimit, spent: totals.byCat[c.id] ?? 0, committed: committedBy[c.id] ?? 0 };
    })
    .sort((a, b) => (b.limit ? b.spent / b.limit : -1) - (a.limit ? a.spent / a.limit : -1));
  // Alertas: solo categorías variables (las fijas llegan al 100% siempre).
  const alerts = rows.filter((r) => r.kind !== "fix" && r.limit > 0 && r.spent >= 0.8 * r.limit);
  const over = alerts.filter((r) => r.spent > r.limit);
  const near = alerts.filter((r) => r.spent <= r.limit);
  const alertText = [
    over.length === 1 ? `Te pasaste en ${over[0].name} (${formatMoney(over[0].spent - over[0].limit, "ARS")} de más).` : over.length ? `Te pasaste en ${joinNames(over.map((r) => r.name))}.` : "",
    near.length ? `Cerca del límite: ${joinNames(near.map((r) => r.name))}.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const [view, setView] = useState<"cards" | "compact">(() => {
    try {
      const saved = localStorage.getItem(VIEW_KEY);
      if (saved === "compact" || saved === "cards") return saved;
      return window.matchMedia("(min-width: 760px)").matches ? "compact" : "cards";
    } catch {
      return "compact";
    }
  });
  const pickView = (v: "cards" | "compact") => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {}
  };
  const budgeted = rows.reduce((s, r) => s + r.limit, 0);
  const spent = rows.reduce((s, r) => s + r.spent, 0);
  const committed = rows.reduce((s, r) => s + r.committed, 0);
  // Lo que queda solo cuenta las categorías con límite (las que no tienen no se pueden "pasar").
  const left = rows.filter((r) => r.limit > 0).reduce((s, r) => s + r.limit - r.spent, 0);

  return (
    <div className={b.wrap}>
      <div className={b.kpis}>
        <div className={b.kpi}>
          <span>Presupuestado</span>
          <strong>{formatMoney(budgeted, "ARS")}</strong>
        </div>
        <div className={b.kpi}>
          <span>Gastado en {mName}</span>
          <strong>{formatMoney(spent, "ARS")}</strong>
          {committed > 0 && <small className={b.kpiSub}>+ {formatMoney(committed, "ARS")} comprometido</small>}
        </div>
        <div className={b.kpi}>
          <span>Restante</span>
          <strong style={{ color: left < 0 ? "var(--red)" : "var(--pos)" }}>{formatMoney(left, "ARS")}</strong>
        </div>
      </div>

      {alertText && (
        <div className={b.alert} data-tone={over.length ? "red" : "amb"} role="status">
          <span className="material-symbols-rounded">{over.length ? "error" : "warning"}</span>
          {alertText}
        </div>
      )}

      <div className={b.head}>
        <span className={b.headText}>
          <strong>Categorías</strong>
          <span>{isPastMonth ? "En un mes pasado no se puede editar" : "Primero las que están más cerca del límite. Tocá el límite para editarlo."}</span>
        </span>
        <div className={b.seg} role="group" aria-label="Vista">
          <button aria-pressed={view === "cards"} onClick={() => pickView("cards")}>
            Tarjetas
          </button>
          <button aria-pressed={view === "compact"} onClick={() => pickView("compact")}>
            Compacta
          </button>
        </div>
      </div>

      {view === "compact" && (
        <div className={b.compact}>
          {rows.map((r) => {
            const noLimit = !r.limit;
            const p = noLimit ? 0 : r.spent / r.limit;
            const pc = noLimit ? 0 : r.committed / r.limit;
            const color = noLimit ? "var(--mut)" : p >= 1 ? "var(--red)" : p >= 0.8 ? "var(--amb)" : "var(--acc)";
            return (
              <div key={r.id} className={b.crow}>
                <span className={`${b.cicon} material-symbols-rounded`} style={{ color: catColor(r.id) }}>
                  {r.icon}
                </span>
                <span className={b.cname}>
                  <strong>{r.name}</strong>
                  <span>
                    {noLimit ? `${formatMoney(r.spent, "ARS")} · sin límite` : `${formatMoney(r.spent, "ARS")} de ${formatMoney(r.limit, "ARS")}`}
                    {r.committed > 0 && ` · ${formatMoney(r.committed, "ARS")} por pagar`}
                  </span>
                </span>
                <span className={b.cbar} title={r.committed > 0 ? `Gastado ${formatMoney(r.spent, "ARS")} · comprometido ${formatMoney(r.committed, "ARS")}` : undefined}>
                  <span style={{ width: `${Math.min(100, p * 100)}%`, background: color }} />
                  {pc > 0 && <span className={b.cbarCommitted} style={{ width: `${Math.max(0, Math.min(100 - p * 100, pc * 100))}%` }} />}
                </span>
                <span className={b.cpct} style={{ color }}>
                  {noLimit ? "—" : `${Math.round(p * 100)}%`}
                </span>
                <LimitInput
                  key={`${month}-${r.limit}`}
                  value={r.limit}
                  custom={r.ownLimit}
                  disabled={isPastMonth}
                  label={`Límite de ${r.name}`}
                  onSave={async (v) => {
                    if (v === r.limit) return;
                    if (await saveBudget(month, r.id, toDecimal(v))) flash(`Límite de ${r.name}: ${formatMoney(v, "ARS")}`);
                  }}
                />
              </div>
            );
          })}
        </div>
      )}

      {view === "cards" && (
      <div className={b.grid}>
        {rows.map((r) => {
          // Sin límite: se muestra lo gastado, sin porcentaje ni alarma.
          const noLimit = !r.limit;
          const p = noLimit ? 0 : r.spent / r.limit;
          const color = noLimit ? "var(--mut)" : p >= 1 ? "var(--red)" : p >= 0.8 ? "var(--amb)" : "var(--acc)";
          const rest = r.limit - r.spent;
          return (
            <section key={r.id} className={b.card}>
              <div className={b.cardTop}>
                <span className={b.kind}>
                  {r.kind === "fix" ? "Fijo" : "Variable"}
                  {c_(r.id) ? " · Propia" : ""}
                </span>
                <span style={{ color, fontWeight: 600, fontSize: 12 }}>{noLimit ? "Sin límite" : `${Math.round(p * 100)}%`}</span>
              </div>
              <div className={b.ring}>
                <svg viewBox="0 0 120 120" aria-hidden>
                  <circle cx="60" cy="60" r="52" className={b.track} />
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    className={b.bar}
                    style={{ stroke: color, strokeDasharray: `${(Math.min(1, p) * RING).toFixed(1)} ${RING}` }}
                  />
                </svg>
                <span className={`${b.icon} material-symbols-rounded`} style={{ color: catColor(r.id) }}>
                  {r.icon}
                </span>
              </div>
              <div className={b.info}>
                <strong>{r.name}</strong>
                <span className={b.spent}>{formatMoney(r.spent, "ARS")}</span>
                {r.committed > 0 && <span className={b.committed}>+ {formatMoney(r.committed, "ARS")} por pagar</span>}
                <span style={{ color: !noLimit && rest < 0 ? "var(--red)" : "var(--mut)" }}>
                  {noLimit ? "Poné un límite si querés controlarla" : rest < 0 ? `Excedido ${formatMoney(-rest, "ARS")}` : `Quedan ${formatMoney(rest, "ARS")}`}
                </span>
              </div>
              <LimitInput
                key={`${month}-${r.limit}`}
                value={r.limit}
                custom={r.ownLimit}
                disabled={isPastMonth}
                label={`Límite de ${r.name}`}
                onSave={async (v) => {
                  if (v === r.limit) return;
                  if (await saveBudget(month, r.id, toDecimal(v))) flash(`Límite de ${r.name}: ${formatMoney(v, "ARS")}`);
                }}
              />
              {r.id.startsWith("c_") && !isPastMonth && (
                <button className={b.delCat} onClick={() => void removeCategory(r.id, r.name)}>
                  Borrar categoría
                </button>
              )}
            </section>
          );
        })}
      </div>
      )}

      {!isPastMonth && <NewCategory />}
    </div>
  );
}

const c_ = (id: string) => id.startsWith("c_");

/** "Nueva categoría": categoría de gasto propia, con límite y tipo (v16). */
function NewCategory() {
  const { flash } = useShell();
  const { createCategory } = useData();
  const [name, setName] = useState("");
  const [limit, setLimit] = useState("");
  const [kind, setKind] = useState<"var" | "fix">("var");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return flash("Poné un nombre", "alerta");
    const n = name.trim().toLowerCase();
    if (CATEGORIES.some((c) => c.name.toLowerCase() === n)) return flash("Ya tenés esa categoría", "alerta");
    setBusy(true);
    const c = await createCategory({ name: name.trim(), kind, budget: parseAmount(limit) ? toDecimal(parseAmount(limit)) : null });
    setBusy(false);
    if (!c) return;
    flash(`Creamos ${c.name}. Ya la podés usar al cargar gastos`, "meta");
    setName("");
    setLimit("");
    setKind("var");
  };
  return (
    <form className={b.newCat} onSubmit={submit} noValidate>
      <strong className={b.newCatTitle}>
        <span className="material-symbols-rounded">add_circle</span>Nueva categoría
      </strong>
      <div className={b.newCatRow}>
        <label className={b.newCatField}>
          Nombre
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Mascotas, Gimnasio, Regalos" maxLength={40} />
        </label>
        <label className={b.newCatField}>
          Límite por mes ($)
          <input value={limit} onChange={(e) => setLimit(maskAmountEvent(e))} inputMode="numeric" placeholder="Sin límite" />
        </label>
        <div className={b.newCatField}>
          Tipo
          <div className={b.seg} role="group" aria-label="Tipo de categoría">
            <button type="button" aria-pressed={kind === "var"} onClick={() => setKind("var")}>
              Variable
            </button>
            <button type="button" aria-pressed={kind === "fix"} onClick={() => setKind("fix")}>
              Fijo
            </button>
          </div>
        </div>
        <button type="submit" className={b.newCatBtn} disabled={busy}>
          {busy ? "Creando…" : "Crear categoría"}
        </button>
      </div>
    </form>
  );
}

function LimitInput({ value, custom, disabled, label, onSave }: { value: number; custom: boolean; disabled: boolean; label: string; onSave: (v: number) => void }) {
  const [text, setText] = useState(value ? toInput(value) : "");
  const commit = () => {
    const v = parseAmount(text);
    setText(v ? toInput(v) : "");
    onSave(v);
  };
  return (
    <label className={b.limit} data-disabled={disabled || undefined} title={disabled ? undefined : custom ? "Tocá para cambiar tu límite" : "Límite sugerido · tocá para cambiarlo"}>
      Límite $
      <input
        value={text}
        onChange={(e) => setText(maskAmountEvent(e))}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        inputMode="numeric"
        placeholder="Sin límite"
        disabled={disabled}
        aria-label={label}
        data-custom={custom}
      />
      {!disabled && (
        <span className={`${b.limitEdit} material-symbols-rounded`} aria-hidden>
          edit
        </span>
      )}
    </label>
  );
}
