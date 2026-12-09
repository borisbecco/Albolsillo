// Pagar un gasto fijo descuenta de una cuenta aunque se haya cargado sin cuenta (los de la bienvenida).
import { run, newUser } from "./lib.mjs";

run("Gastos fijos", async ({ check }) => {
  const u = await newUser("fijos", {
    onboarding: {
      salary: null,
      payday: null,
      usd_income: null,
      cards: [],
      bills: [{ name: "Netflix", amount: "9900.00", currency: "ARS", due_day: 3, category_id: "subs" }],
      strategy: "intereses",
    },
  });
  const acc = await u.account("Galicia", "banco", "100000");
  const bill = u.onboarding.bills[0];
  check("el gasto fijo arranca sin cuenta", bill.account_id === null, JSON.stringify(bill));
  const month = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date()).slice(0, 7);
  const r = await u.call("POST", `/bills/${bill.id}/pay`, { month });
  check("pagar responde con la cuenta", r.status === 201 && r.body.account?.id === acc.id, JSON.stringify(r.body).slice(0, 200));
  check("descuenta de la cuenta", r.body.account?.balance === "90100.00", r.body.account?.balance);
  check("el movimiento sale de esa cuenta", r.body.transaction?.account_id === acc.id);
  const boot = await u.get("/me/bootstrap");
  check("el gasto fijo queda con esa cuenta", boot.bills.find((b) => b.id === bill.id)?.account_id === acc.id);
  // Deshacer el pago devuelve la plata
  const un = await u.call("DELETE", `/bills/${bill.id}/pay?month=${month}`);
  check("deshacer devuelve la plata", un.body.account?.balance === "100000.00", JSON.stringify(un.body));

  // Pago parcial (p. ej. expensas en dos veces)
  let p = await u.call("POST", `/bills/${bill.id}/pay`, { month, amount: "5000" });
  check("pago parcial: no queda pagado", p.status === 201 && p.body.complete === false && p.body.paid_amount === "5000.00", JSON.stringify(p.body).slice(0, 200));
  check("pago parcial: descuenta solo esa parte", p.body.account?.balance === "95000.00");
  const b2 = await u.get("/me/bootstrap");
  check("pago parcial: sigue pendiente", !b2.bill_payments.some((x) => x.bill_id === bill.id && x.month === month));
  p = await u.call("POST", `/bills/${bill.id}/pay`, { month });
  check("pagar el resto: completa", p.body.complete === true && p.body.paid_amount === "9900.00" && p.body.transaction?.amount === "4900.00", JSON.stringify(p.body).slice(0, 200));
  check("pagar el resto: descuenta lo que faltaba", p.body.account?.balance === "90100.00");
  check("ya pagado no se paga de nuevo", (await u.call("POST", `/bills/${bill.id}/pay`, { month })).status === 409);
  const un2 = await u.call("DELETE", `/bills/${bill.id}/pay?month=${month}`);
  check("deshacer borra los dos pagos", un2.body.account?.balance === "100000.00", JSON.stringify(un2.body));
});
