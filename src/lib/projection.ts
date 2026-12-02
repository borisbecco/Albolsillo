// Proyección de los próximos 12 meses y simulador "¿Me lo puedo permitir?" (handoff v11 › Proyección).
// Lógica pura: la vista le pasa los números del mes y las cuotas que ya existen.

export const CUOTA_OPTS = [1, 3, 6, 9, 12, 18] as const;

export type ProjectionInput = {
  /** Mes actual "YYYY-MM". */
  month: string;
  /** Libre de este mes: ingresos − gastos hechos − fijos pendientes − reserva variable. */
  freeNow: number;
  /** Ingresos estimados por mes (desde el mes que viene). */
  income: number;
  /** Gastos fijos por mes (todos, pagados o no). */
  billsMonthly: number;
  /** Gasto variable promedio por mes. */
  variableMonthly: number;
  /** Préstamos: cuota, cuotas pagadas, total y si la de este mes ya se pagó. */
  loans: { name: string; installment: number; n: number; of: number; paidThisMonth: boolean }[];
  /** Compras en cuotas con tarjeta: cuota actual (n) de of. */
  installments: { name: string; amount: number; n: number; of: number }[];
  /** Lo que se aparta por mes para las metas (0 si no se separa). */
  goalsMonthly?: number;
  /** Saldo de tarjetas que queda después del plan de este mes: los meses siguientes lo libre va primero ahí. */
  cardDebt?: number;
};

export type ProjectedMonth = {
  k: number;
  /** "YYYY-MM" */
  ym: string;
  loansA: number;
  cuotasA: number;
  /** Lo que ese mes va a terminar de pagar el saldo de las tarjetas. */
  cardsA: number;
  free: number;
  ends: { name: string; amt: number }[];
};

export type Simulation = {
  amount: number;
  cuotas: number;
  /** Recargo total en %. */
  surcharge: number;
  /** Mes de la primera cuota: 0 = este mes, 1 = el que viene, 2 = en dos meses. */
  offset?: number;
};

export type Verdict = "none" | "ok" | "tight" | "no" | "pre";

const ymAdd = (ym: string, k: number) => {
  const [y, m] = ym.split("-").map(Number);
  const t = y * 12 + (m - 1) + k;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
};

/** Los 12 meses desde el actual, sin la compra. */
export function projectMonths(i: ProjectionInput): ProjectedMonth[] {
  let debt = Math.max(0, i.cardDebt ?? 0);
  return Array.from({ length: 12 }, (_, k) => {
    const ln = i.loans.map((l) => ({ l, idx: l.n + (l.paidThisMonth ? k : k + 1) })).filter((o) => o.idx <= o.l.of);
    const cq = i.installments.map((x) => ({ x, idx: x.n + k })).filter((o) => o.idx <= o.x.of);
    const loansA = ln.reduce((s, o) => s + o.l.installment, 0);
    const cuotasA = cq.reduce((s, o) => s + o.x.amount, 0);
    const ends = [...ln.filter((o) => o.idx === o.l.of).map((o) => ({ name: o.l.name, amt: o.l.installment })), ...cq.filter((o) => o.idx === o.x.of).map((o) => ({ name: o.x.name, amt: o.x.amount }))];
    const g = i.goalsMonthly ?? 0;
    const base = k === 0 ? i.freeNow - g : i.income - i.billsMonthly - loansA - cuotasA - i.variableMonthly - g;
    // Desde el mes que viene, lo que sobra termina de pagar las tarjetas (como hace el plan de pagos).
    const cardsA = k === 0 ? 0 : Math.min(debt, Math.max(0, base));
    debt -= cardsA;
    return { k, ym: ymAdd(i.month, k), loansA, cuotasA, cardsA, free: base - cardsA, ends };
  });
}

/** ¿El mes k paga cuota? (desde `offset` y durante n meses) */
export const paysCuota = (k: number, n: number, offset = 0) => k >= offset && k < offset + n;

/** Libre de un mes con la compra. */
export const freeAfter = (m: ProjectedMonth, cuota: number, n: number, offset = 0) => m.free - (paysCuota(m.k, n, offset) ? cuota : 0);

/** Simula la compra: cuota, mes más ajustado, veredicto y, si no entra, con cuántas cuotas sí. */
export function simulate(months: ProjectedMonth[], income: number, sim: Simulation) {
  const total = sim.amount * (1 + Math.max(0, sim.surcharge) / 100);
  const n = sim.cuotas;
  const off = sim.offset ?? 0;
  const cuota = total / n;
  const has = sim.amount > 0;
  const buffer = income * 0.05;
  // El mes más ajustado entre los que pagan cuota (los que ya venían en rojo se cuentan aparte).
  const worstOf = (cuotas: number) => {
    const q = total / cuotas;
    const ms = months.slice(off, off + cuotas).filter((m) => m.free >= 0);
    return ms.length ? ms.reduce((w, m) => (freeAfter(m, q, cuotas, off) < freeAfter(w, q, cuotas, off) ? m : w)) : null;
  };
  const worst = worstOf(n);
  const worstFree = worst ? freeAfter(worst, cuota, n, off) : 0;
  const alreadyRed = months.slice(off, off + n).filter((m) => m.free < 0);
  const verdict: Verdict = !has ? "none" : !worst ? "pre" : worstFree < 0 ? "no" : worstFree < buffer ? "tight" : "ok";
  const better =
    verdict === "no" || verdict === "tight"
      ? (CUOTA_OPTS.filter((o) => o > n).find((o) => {
          const w = worstOf(o);
          return !!w && freeAfter(w, total / o, o, off) >= buffer;
        }) ?? null)
      : null;
  return { total, cuota, has, buffer, worst, worstFree, alreadyRed, verdict, better };
}
