// Posibles duplicados (v13 › Duplicados con tolerancia): mismo tipo, descripción (sin distinguir mayúsculas),
// monto y moneda, con 0 o 1 día de diferencia. Se marca el más nuevo; las cuotas no cuentan.

type DupTx = {
  id: string;
  type: string;
  date: string; // AAAA-MM-DD
  description: string;
  amount: string;
  currency: string;
  installment_id?: string | null;
  updated_at?: string;
};

const dayNum = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) / 86_400_000;

/** Devuelve, por cada movimiento que parece repetido, el id del original. */
export function findDuplicates(list: DupTx[]): Map<string, string> {
  const groups = new Map<string, DupTx[]>();
  for (const t of list) {
    if (t.installment_id) continue;
    const k = `${t.type}|${t.description.trim().toLowerCase()}|${Number(t.amount)}|${t.currency}`;
    const g = groups.get(k);
    if (g) g.push(t);
    else groups.set(k, [t]);
  }
  const out = new Map<string, string>();
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    // Del más viejo al más nuevo: cada uno se compara con el anterior que no fue marcado.
    g.sort((a, b) => (a.date === b.date ? (a.updated_at ?? "").localeCompare(b.updated_at ?? "") : a.date.localeCompare(b.date)));
    let base = g[0];
    for (const t of g.slice(1)) {
      if (dayNum(t.date) - dayNum(base.date) <= 1) out.set(t.id, base.id);
      else base = t;
    }
  }
  return out;
}
