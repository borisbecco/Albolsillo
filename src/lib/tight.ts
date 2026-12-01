// "¿Qué pago primero si no me alcanza?" (handoff v13/v16 › Plan de pagos).
// Ordena lo que vence en el mes según lo que pasa si no se paga y reparte la plata disponible en ese orden.

export type TightTier = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type TightItem = {
  key: string;
  kind: "bill" | "loan" | "card-min" | "card-rest";
  /** id del gasto fijo, préstamo o tarjeta */
  id: string;
  name: string;
  tier: TightTier;
  group: string;
  icon: string;
  why: string;
  cons: string;
  amount: number;
  day: number;
  /** Solo "Resto de tarjeta": se puede pagar una parte. */
  partial: boolean;
  tna: number;
  categoryId: string | null;
  domain: string | null;
  bank: string | null;
  /** Suscripción: se puede pausar este mes. */
  pausable: boolean;
};

export type TightInput = {
  bills: { id: string; name: string; amount: number; day: number; categoryId: string; domain?: string | null }[];
  loans: { id: string; name: string; installment: number; day: number; tna: number }[];
  cards: { id: string; name: string; balance: number; paid: number; min: number; day: number; tna: number; bank?: string | null }[];
  /** Ingresos − gastos − reserva − lo ya pagado en tarjetas (sin restar los fijos pendientes). */
  availNet: number;
  pendingFixed: number;
  /** Monto que escribió la persona; null = el calculado. */
  amount: number | null;
};

const BASIC = /luz|gas|agua|edenor|edesur|metrogas|aysa|naturgy|camuzzi/i;
const MONO = /monotributo|aut[oó]nomo/i;

const money = (n: number) => `$ ${Math.round(n).toLocaleString("es-AR")}`;

type BillRule = Pick<TightItem, "tier" | "group" | "icon" | "why" | "cons" | "pausable">;

function billRule(categoryId: string, name: string): BillRule {
  const base = { pausable: false };
  if (categoryId === "alquiler")
    return {
      ...base,
      tier: 1,
      group: "Vivienda",
      icon: "home",
      why: "Es tu casa",
      cons: "Avisale al dueño o a la administración antes del vencimiento y acordá una fecha. Suele haber punitorio por día de atraso.",
    };
  if (categoryId === "servicios" && BASIC.test(name))
    return {
      ...base,
      tier: 2,
      group: "Servicios básicos",
      icon: "bolt",
      why: "Evita cortes",
      cons: "Tiene segundo vencimiento con recargo. El corte llega recién después de varios avisos.",
    };
  if (categoryId === "servicios")
    return { ...base, tier: 5, group: "Otros servicios", icon: "wifi", why: "Se puede atrasar unos días", cons: "Pagalo unos días tarde con recargo, o bajá de plan." };
  if (categoryId === "impuestos" && MONO.test(name))
    return {
      ...base,
      tier: 4,
      group: "Impuestos",
      icon: "account_balance",
      why: "Incluye tu obra social",
      cons: "Se paga después con intereses resarcitorios. Si se acumulan meses, perdés la cobertura de la obra social.",
    };
  if (categoryId === "impuestos")
    return { ...base, tier: 5, group: "Impuestos", icon: "account_balance", why: "Recargo bajo", cons: "El recargo es bajo. Lo podés pagar el mes que viene." };
  if (categoryId === "subs")
    return {
      tier: 6,
      group: "Suscripción",
      icon: "subscriptions",
      why: "Prescindible",
      cons: "Pausala o cancelala este mes y la retomás cuando se acomode.",
      pausable: true,
    };
  return { ...base, tier: 5, group: "Otros servicios", icon: "wifi", why: "Gasto fijo", cons: "Revisá si se puede pagar más adelante." };
}

const restCons = (amount: number, tna: number) => `Queda en la tarjeta y genera ~${money((amount * tna) / 100 / 12)} de interés el mes que viene.`;

/** Arma la lista ordenada de lo pendiente del mes. */
export function tightItems(input: Pick<TightInput, "bills" | "loans" | "cards">): TightItem[] {
  const items: TightItem[] = [];
  const blank = { partial: false, tna: 0, categoryId: null, domain: null, bank: null, pausable: false };
  for (const b of input.bills) {
    items.push({ ...blank, ...billRule(b.categoryId, b.name), key: `bill:${b.id}`, kind: "bill", id: b.id, name: b.name, amount: b.amount, day: b.day, categoryId: b.categoryId, domain: b.domain ?? null });
  }
  for (const l of input.loans) {
    items.push({
      ...blank,
      key: `loan:${l.id}`,
      kind: "loan",
      id: l.id,
      name: "Cuota " + l.name.replace(/Préstamo personal/i, "préstamo"),
      tier: 3,
      group: "Deuda: evitar mora",
      icon: "gpp_maybe",
      why: "Mora cara",
      cons: `Corren punitorios sobre la TNA de ${l.tna}% y a los 31 días de atraso figurás en la central de deudores del BCRA.`,
      amount: l.installment,
      day: l.day,
      tna: l.tna,
      categoryId: "prestamo",
    });
  }
  for (const c of input.cards) {
    const owed = Math.max(0, c.balance - c.paid);
    const mn = Math.min(owed, Math.max(0, c.min - c.paid));
    const card = { ...blank, id: c.id, day: c.day, tna: c.tna, bank: c.bank ?? null };
    if (mn > 0)
      items.push({
        ...card,
        key: `card-min:${c.id}`,
        kind: "card-min",
        name: `Mínimo ${c.name}`,
        tier: 3,
        group: "Deuda: evitar mora",
        icon: "gpp_maybe",
        why: "Evita mora y bloqueo",
        cons: "Sin el mínimo entrás en mora y te bloquean la tarjeta. Si no llegás, llamá al banco antes del vencimiento y pedí un plan de pagos.",
        amount: mn,
      });
    if (owed - mn > 0)
      items.push({
        ...card,
        key: `card-rest:${c.id}`,
        kind: "card-rest",
        name: `Resto ${c.name}`,
        tier: 7,
        group: "Adelantar deuda",
        icon: "trending_down",
        why: `TNA ${c.tna}%`,
        cons: restCons(owed - mn, c.tna),
        amount: owed - mn,
        partial: true,
      });
  }
  return items.sort((a, b) => a.tier - b.tier || (a.tier === 7 ? b.tna - a.tna : a.day - b.day));
}

export type TightResult = {
  items: TightItem[];
  /** Todo, con tarjetas completas */
  need: number;
  /** Lo importante: todo menos suscripciones y el resto de las tarjetas */
  needEss: number;
  /** Lo que calcula la app */
  auto: number;
  /** El monto con el que se reparte (el de la persona o el calculado) */
  amount: number;
  /** Con lo que calcula la app no alcanza para lo importante */
  isShort: boolean;
  pay: (TightItem & { paidAmount: number; full: number })[];
  skip: TightItem[];
  short: number;
  spare: number;
  /** Lo que sobra sin asignar cuando algo importante no entró */
  left: number;
  blocked: TightItem | null;
  title: string;
};

/** Reparte la plata en el orden de prioridad. */
export function computeTight(input: TightInput): TightResult {
  const items = tightItems(input);
  const need = items.reduce((s, i) => s + i.amount, 0);
  const needEss = items.filter((i) => i.tier < 6).reduce((s, i) => s + i.amount, 0);
  const auto = Math.max(0, Math.round(input.availNet + input.pendingFixed));
  const amount = input.amount ?? auto;
  const isShort = auto < needEss - 0.5;

  let left = amount;
  let blocked: TightItem | null = null;
  const pay: TightResult["pay"] = [];
  const skip: TightItem[] = [];
  for (const it of items) {
    if (blocked && it.tier > blocked.tier) {
      skip.push(it);
      continue;
    }
    if (it.partial) {
      const p = Math.min(Math.max(left, 0), it.amount);
      left -= p;
      if (p > 0) pay.push({ ...it, paidAmount: p, full: it.amount });
      const rest = it.amount - p;
      if (rest > 0) skip.push({ ...it, amount: rest, cons: restCons(rest, it.tna) });
      continue;
    }
    if (it.amount <= left + 0.5) {
      left -= it.amount;
      pay.push({ ...it, paidAmount: it.amount, full: it.amount });
    } else {
      skip.push(it);
      if (it.tier <= 3 && !blocked) blocked = it;
    }
  }
  const short = Math.max(0, needEss - amount);
  const spare = Math.max(0, left);
  const title =
    short > 0.5
      ? `Te faltan ${money(short)} para cubrir lo importante`
      : !skip.length
        ? spare >= 1
          ? `Alcanza para todo y te sobran ${money(spare)}`
          : "Alcanza justo para todo"
        : "Alcanza para lo importante, no para todo";
  return { items, need, needEss, auto, amount, isShort, pay, skip, short, spare, left: Math.max(0, left), blocked, title };
}
