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
});
