"use client";

import { useMemo, useState, type FormEvent } from "react";
import { formatMoney, maskAmountEvent, parseAmount, toDecimal, toInput, type Currency } from "@/lib/money";
import { MONTH_FULL, MONTH_SHORT, todayAR } from "@/lib/month";
import { EMPTY } from "@/lib/nav";
import type { AccountDto } from "@/lib/dto";
import { useData } from "@/components/data/DataContext";
import { EmptyState } from "@/components/shell/EmptyState";
import { useShell } from "@/components/shell/ShellContext";
import { AccountSheet } from "./AccountSheet";
import { ACCOUNT_KINDS, kindColor, kindTint } from "./kinds";
import { entityDomain, norm, sortedEntities } from "@/lib/entities";
import { Logo } from "@/components/shell/Logo";
import a from "./accounts.module.css";

export function AccountsView() {
  const { user, month, accountFormOpen, setAccountFormOpen } = useShell();
  const { accounts, transactions, rate, toDisplay } = useData();
  const [openId, setOpenId] = useState<string | null>(null);

  const ars = (n: number, c: Currency) => (c === "USD" ? (rate ? n * rate : 0) : n);
  const totalArs = accounts.reduce((s, x) => s + ars(Number(x.balance), x.currency), 0);
  const sumCur = (c: Currency) => accounts.filter((x) => x.currency === c).reduce((s, x) => s + Number(x.balance), 0);
  const monthName = MONTH_FULL[Number(month.slice(5)) - 1].toLowerCase();

  const flows = useMemo(() => {
    const map = new Map<string, { in: number; out: number }>();
    for (const t of transactions) {
      if (!t.account_id || !t.date.startsWith(month)) continue;
      const f = map.get(t.account_id) ?? { in: 0, out: 0 };
      f[t.type === "in" ? "in" : "out"] += Number(t.gross_amount);
      map.set(t.account_id, f);
    }
    return map;
  }, [transactions, month]);

  if (!accounts.length && !accountFormOpen) {
    return <EmptyState copy={EMPTY.acc!} />;
  }

  const usd = sumCur("USD");
  const open = accounts.find((x) => x.id === openId);

  return (
    <div className={a.wrap}>
      {accounts.length > 0 && (
        <div className={a.kpis}>
          <div className={`${a.card} ${a.kpi}`}>
            <span className={a.kpiLabel}>Total en cuentas</span>
            <span className={a.kpiValue}>{formatMoney(toDisplay(totalArs, "ARS"), user.display_currency)}</span>
            <span className={a.kpiSub}>
              {accounts.length} {accounts.length === 1 ? "cuenta" : "cuentas"}
            </span>
          </div>
          <div className={`${a.card} ${a.kpi}`}>
            <span className={a.kpiLabel}>En pesos</span>
            <span className={a.kpiValue}>{formatMoney(sumCur("ARS"), "ARS")}</span>
            <span className={a.kpiSub}>Bancos, billeteras y efectivo</span>
          </div>
          <div className={`${a.card} ${a.kpi}`}>
            <span className={a.kpiLabel}>En dólares</span>
            <span className={a.kpiValue} style={{ color: "var(--pos)" }}>
              {formatMoney(usd, "USD")}
            </span>
            <span className={a.kpiSub}>{rate ? `≈ ${formatMoney(usd * rate, "ARS")}` : "Cotización no disponible"}</span>
          </div>
        </div>
      )}

      <div className={a.grid}>
        {accounts.map((acc) => {
          const k = ACCOUNT_KINDS[acc.kind];
          const bal = Number(acc.balance);
          const share = totalArs > 0 ? Math.round((ars(bal, acc.currency) / totalArs) * 100) : 0;
          const f = flows.get(acc.id) ?? { in: 0, out: 0 };
          return (
            <div key={acc.id} className={`${a.card} ${a.accountBox}`}>
            <button className={a.account} onClick={() => setOpenId(acc.id)}>
              <div className={a.accHead}>
                <Logo
                  domain={acc.kind === "efectivo" ? null : entityDomain(acc.name)}
                  icon={k.icon}
                  size={42}
                  radius={14}
                  iconBg={kindTint(acc.kind)}
                  iconColor={kindColor(acc.kind)}
                />
                <span className={a.accName}>
                  <strong>{acc.name}</strong>
                  <span className={a.dim}>
                    {k.label} · {acc.currency === "USD" ? "dólares" : "pesos"}
                  </span>
                </span>
                <span className={`${a.chev} material-symbols-rounded`}>chevron_right</span>
              </div>
              <div className={a.balance}>
                <strong style={bal < 0 ? { color: "var(--red)" } : undefined}>{formatMoney(bal, acc.currency)}</strong>
                <span className={a.dim}>
                  {acc.currency === "USD" && rate ? `≈ ${formatMoney(bal * rate, "ARS")} · ` : ""}
                  {share}% de tu dinero
                </span>
              </div>
              <div className={a.flow}>
                <span style={{ color: "var(--pos)" }}>Entró {formatMoney(f.in, acc.currency)}</span>
                <span style={{ color: "var(--mut)" }}>
                  Salió {formatMoney(f.out, acc.currency)} en {monthName}
                </span>
              </div>
            </button>
            <Reconcile account={acc} />
            </div>
          );
        })}
        {!accountFormOpen && (
          <button className={a.add} onClick={() => setAccountFormOpen(true)}>
            <span className="material-symbols-rounded">add_card</span>
            Agregar cuenta
          </button>
        )}
      </div>

      {accountFormOpen && <NewAccountForm onDone={() => setAccountFormOpen(false)} />}
      {accounts.length >= 2 && <TransferForm accounts={accounts} />}
      {open && <AccountSheet account={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function NewAccountForm({ onDone }: { onDone: () => void }) {
  const { flash } = useShell();
  const { createAccount } = useData();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<AccountDto["kind"]>("banco");
  const [currency, setCurrency] = useState<Currency>("ARS");
  const [balance, setBalance] = useState("");
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr("Poné un nombre para la cuenta");
    setBusy(true);
    const ok = await createAccount({ name: name.trim(), kind, currency, balance: toDecimal(parseAmount(balance)) });
    setBusy(false);
    if (ok) {
      flash("Cuenta agregada", "ingreso");
      onDone();
    }
  };

  const pickable = kind !== "efectivo";
  const all = pickable ? sortedEntities(kind) : [];
  const nq = norm(q);
  const list = all.filter((e) => !nq || norm(e.name).includes(nq) || e.match.test(q));

  return (
    <form className={`${a.card} ${a.section}`} onSubmit={submit} noValidate>
      <div className={a.formHead}>
        <span className={a.sectionTitle}>Nueva cuenta</span>
        <div className={a.kindSeg} role="group" aria-label="Tipo">
          {(
            [
              ["banco", "Banco"],
              ["billetera", "Billetera"],
              ["efectivo", "Efectivo"],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              type="button"
              aria-pressed={kind === v}
              onClick={() => {
                setKind(v);
                setQ("");
                setName(v === "efectivo" ? "Efectivo" : "");
                setErr("");
              }}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      {pickable && (
        <div className={a.picker}>
          <label className={a.pickSearch}>
            <span className="material-symbols-rounded">search</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={kind === "banco" ? "Buscá tu banco" : "Buscá tu billetera"} aria-label="Buscar" autoFocus />
          </label>
          <div className={a.pickGrid}>
            {list.map((e) => (
              <button
                key={e.name}
                type="button"
                className={a.pickItem}
                aria-pressed={name === e.name}
                onClick={() => {
                  setName(e.name);
                  setErr("");
                }}
              >
                <Logo domain={e.domain} icon="account_balance" size={34} />
                <span>{e.name}</span>
              </button>
            ))}
            {!list.length && <span className={a.pickNone}>No encontramos “{q}”. Escribí el nombre abajo.</span>}
          </div>
          <span className={a.pickCount}>
            {list.length} de {all.length} {kind === "banco" ? "bancos" : "billeteras"}
          </span>
        </div>
      )}
      <div className={a.fields}>
        <label className={a.field}>
          Nombre
          <input
            className={a.input}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErr("");
            }}
            placeholder={pickable ? "Elegilo arriba o escribilo" : "Efectivo, Caja fuerte…"}
            maxLength={60}
          />
        </label>
        <label className={a.field}>
          Moneda
          <select className={a.input} value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
            <option value="ARS">Pesos</option>
            <option value="USD">Dólares</option>
          </select>
        </label>
        <label className={a.field}>
          Saldo actual
          <input className={a.input} value={balance} onChange={(e) => setBalance(maskAmountEvent(e))} inputMode="decimal" placeholder="0" />
        </label>
      </div>
      {err && <span className={a.error}>{err}</span>}
      <div className={a.buttons}>
        <button type="button" className={a.ghost} onClick={onDone}>
          Cancelar
        </button>
        <button type="submit" className={a.primary} disabled={busy}>
          {busy ? "Agregando…" : "Agregar cuenta"}
        </button>
      </div>
    </form>
  );
}

function TransferForm({ accounts }: { accounts: AccountDto[] }) {
  const { flash } = useShell();
  const { transfer, rate } = useData();
  const [from, setFrom] = useState(accounts[0].id);
  const [to, setTo] = useState(accounts[1].id);
  const [amount, setAmount] = useState("");
  const [received, setReceived] = useState("");
  const [receivedTouched, setReceivedTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  const A = accounts.find((x) => x.id === from) ?? accounts[0];
  const B = accounts.find((x) => x.id === to) ?? accounts[1];
  const cross = A.currency !== B.currency;
  const value = parseAmount(amount);

  // Entre monedas distintas, lo recibido se sugiere con la cotización elegida (y se puede corregir).
  const suggested = !cross || !rate || !value ? 0 : A.currency === "ARS" ? value / rate : value * rate;
  const receivedShown = receivedTouched ? received : suggested ? toInput(Math.round(suggested * 100) / 100) : "";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const got = parseAmount(receivedShown);
    if (!value || A.id === B.id || (cross && !got)) return flash("Elegí dos cuentas distintas y un monto");
    setBusy(true);
    const ok = await transfer({
      from_account_id: A.id,
      to_account_id: B.id,
      amount: toDecimal(value),
      ...(cross && { to_amount: toDecimal(got) }),
    });
    setBusy(false);
    if (ok) {
      flash(`Pasaste ${formatMoney(value, A.currency, { decimals: true })} a ${B.name}`);
      setAmount("");
      setReceived("");
      setReceivedTouched(false);
    }
  };

  return (
    <form className={`${a.card} ${a.section}`} onSubmit={submit} noValidate>
      <span className={a.sectionTitle}>Transferir entre cuentas</span>
      <span className={a.sectionSub}>No cuenta como gasto ni como ingreso.</span>
      <div className={a.xfer}>
        <label className={a.field}>
          Desde
          <select className={a.input} value={from} onChange={(e) => setFrom(e.target.value)}>
            {accounts.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <span className={`${a.arrow} material-symbols-rounded`}>arrow_forward</span>
        <label className={a.field}>
          Hacia
          <select className={a.input} value={to} onChange={(e) => setTo(e.target.value)}>
            {accounts.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <label className={`${a.field} ${a.amount}`}>
          Monto ({A.currency === "USD" ? "US$" : "$"})
          <input className={a.input} value={amount} onChange={(e) => setAmount(maskAmountEvent(e))} inputMode="decimal" placeholder="0" />
        </label>
        {cross && (
          <label className={`${a.field} ${a.amount}`}>
            Recibís ({B.currency === "USD" ? "US$" : "$"})
            <input
              className={a.input}
              value={receivedShown}
              onChange={(e) => {
                setReceived(maskAmountEvent(e));
                setReceivedTouched(true);
              }}
              inputMode="decimal"
              placeholder="0"
            />
          </label>
        )}
        <button type="submit" className={a.primary} disabled={busy}>
          {busy ? "Transfiriendo…" : "Transferir"}
        </button>
      </div>
      {cross && rate && <span className={a.rateHint}>Sugerido con el dólar a {formatMoney(rate, "ARS")}. Podés corregirlo.</span>}
    </form>
  );
}

/** Saldo negativo y "Conciliar saldo": ajusta el saldo al real sin contarlo como gasto ni ingreso (v16). */
function Reconcile({ account }: { account: AccountDto }) {
  const { flash } = useShell();
  const { updateAccount } = useData();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const bal = Number(account.balance);
  const real = parseAmount(text);
  const diff = real - bal;
  const at = account.reconciled_at ? new Date(account.reconciled_at) : null;
  // Días entre la conciliación y hoy, contados en fechas de Argentina.
  const days = account.reconciled_at ? Math.round((Date.parse(`${todayAR()}T00:00:00Z`) - Date.parse(`${todayAR(new Date(account.reconciled_at))}T00:00:00Z`)) / 86_400_000) : null;
  const atLabel = at ? `${at.getDate()} ${MONTH_SHORT[at.getMonth()]}` : "";
  // Cuándo se revisó por última vez: un saldo de hace semanas puede no ser el real.
  const status =
    days === null
      ? { icon: "help", text: "Nunca conciliada", color: "var(--amb)" }
      : days === 0
        ? { icon: "verified", text: "Conciliada hoy", color: "var(--pos)" }
        : days <= 30
          ? { icon: "verified", text: `Conciliada el ${atLabel} · hace ${days} ${days === 1 ? "día" : "días"}`, color: "var(--pos)" }
          : { icon: "schedule", text: `Conciliada el ${atLabel} · hace ${days} días`, color: "var(--amb)" };

  const save = async () => {
    if (!text.trim()) return flash("Escribí el saldo real", "alerta");
    const ok = await updateAccount(account.id, { balance: toDecimal(real), reconcile: true });
    if (!ok) return;
    flash(Math.abs(diff) < 1 ? "Saldo conciliado" : `Ajustamos ${formatMoney(diff, account.currency, { sign: true })} en ${account.name}`);
    setOpen(false);
    setText("");
  };

  return (
    <div className={a.recon}>
      {bal < 0 && (
        <div className={a.negative}>
          <span className="material-symbols-rounded">error</span>
          Saldo negativo: puede ser un descubierto o un ingreso sin cargar. Si no coincide con tu cuenta, conciliá el saldo.
        </div>
      )}
      <div className={a.reconLine}>
        <span className={a.reconStatus} title="Conciliar es comparar el saldo con el de tu banco o billetera">
          <span className="material-symbols-rounded" style={{ color: status.color }}>
            {status.icon}
          </span>
          {status.text}
        </span>
        <button className={a.reconLink} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          Conciliar saldo
        </button>
      </div>
      {open && (
        <div className={a.reconPanel}>
          <label className={a.reconField}>
            <span>Saldo real que te muestra {account.name}</span>
            <span className={a.reconInput}>
              <input
                autoFocus
                aria-label="Saldo real"
                inputMode="decimal"
                placeholder={toInput(bal)}
                value={text}
                onChange={(e) => setText(maskAmountEvent(e))}
                onKeyDown={(e) => e.key === "Enter" && void save()}
              />
              <button onClick={() => void save()}>Ajustar</button>
            </span>
          </label>
          <span className={a.reconHelp}>
            {!text.trim()
              ? "Mirá el saldo en tu banco o billetera y escribilo acá. Ajustamos la diferencia sin contarla como gasto ni ingreso."
              : Math.abs(diff) < 1
                ? "Coincide con lo que tenés registrado."
                : `Diferencia: ${formatMoney(diff, account.currency, { sign: true })}. La ajustamos sin contarla como gasto ni ingreso.`}
          </span>
        </div>
      )}
    </div>
  );
}
