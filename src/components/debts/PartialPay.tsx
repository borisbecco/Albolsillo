"use client";

import { useState } from "react";
import { formatMoney, maskAmountEvent, parseAmount, toDecimal, type Currency } from "@/lib/money";
import { useData } from "@/components/data/DataContext";
import { useShell } from "@/components/shell/ShellContext";
import d from "./debts.module.css";

type PayResult = { account: string | null; complete: boolean; paid: number };

/** Aviso después de pagar un gasto fijo (completo o una parte). */
export function billPaidMessage(name: string, r: PayResult, total: number, currency: Currency) {
  const from = r.account ? ` (de ${r.account})` : "";
  if (r.complete) return r.account ? `${name} pagado: lo descontamos de ${r.account}` : `${name} marcado como pagado`;
  return `Pago parcial de ${name}${from}: llevás ${formatMoney(r.paid, currency)} de ${formatMoney(total, currency)}`;
}

/** "Pagar una parte" de un gasto fijo del mes (p. ej. las expensas en dos veces). */
export function PartialPay({
  billId,
  name,
  total,
  left,
  currency,
  month,
  onDone,
}: {
  billId: string;
  name: string;
  total: number;
  left: number;
  currency: Currency;
  month: string;
  onDone: () => void;
}) {
  const { payBill } = useData();
  const { flash } = useShell();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const sym = currency === "USD" ? "US$" : "$";

  const pay = async () => {
    const v = parseAmount(text);
    if (!v) return flash("Poné cuánto pagaste", "alerta");
    setBusy(true);
    // Si pone más de lo que falta, se paga lo que falta.
    const r = await payBill(billId, month, toDecimal(Math.min(v, left)));
    setBusy(false);
    if (!r) return;
    flash(billPaidMessage(name, r, total, currency), r.complete ? "gasto" : "bienvenida");
    onDone();
  };

  return (
    <div className={d.partial}>
      <label>
        <span>¿Cuánto pagaste de {name}?</span>
        <span className={d.partialInput}>
          {sym}
          <input
            autoFocus
            inputMode="decimal"
            value={text}
            onChange={(e) => setText(maskAmountEvent(e))}
            onKeyDown={(e) => e.key === "Enter" && void pay()}
            placeholder={Math.round(left).toLocaleString("es-AR")}
            aria-label={`Monto pagado de ${name}`}
          />
        </span>
      </label>
      <small>Faltan {formatMoney(left, currency)}. El resto queda pendiente en el mes.</small>
      <div className={d.partialBtns}>
        <button type="button" onClick={onDone}>
          Cancelar
        </button>
        <button type="button" data-primary disabled={busy} onClick={() => void pay()}>
          {busy ? "Guardando…" : "Registrar pago"}
        </button>
      </div>
    </div>
  );
}
