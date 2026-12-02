// Plan de pagos v16: "¿Qué pago primero si no me alcanza?", "Cómo lo calculamos" y la tabla de estrategias.
import { BASE, run, newUser, login, shot } from "./lib.mjs";

run("Plan de pagos", async ({ check, ctx }) => {
  // Ingreso chico frente a alquiler, préstamo y dos tarjetas: no alcanza para lo importante.
  const u = await newUser("plan", {
    onboarding: {
      salary: "900000.00",
      payday: 1,
      usd_income: null,
      cards: [
        { name: "Visa Galicia", balance: "400000.00", min_payment: "60000.00", due_day: 11, tna: "70", last4: null },
        { name: "Master BBVA", balance: "200000.00", min_payment: "30000.00", due_day: 15, tna: "95", last4: null },
      ],
      bills: [
        { name: "Alquiler", amount: "550000.00", currency: "ARS", due_day: 10, category_id: "alquiler" },
        { name: "Edenor", amount: "45000.00", currency: "ARS", due_day: 18, category_id: "servicios" },
        { name: "Netflix", amount: "9000.00", currency: "ARS", due_day: 20, category_id: "subs" },
      ],
      strategy: "intereses",
    },
  });
  await u.post("/loans", { name: "Préstamo personal Galicia", installment: "190000", due_day: 20, n: 3, of: 12, tna: "80", balance: "1700000" });
  // Con cuenta y un movimiento del mes, Inicio deja "Primeros pasos" y muestra el resumen.
  const acc = await u.account("Galicia", "banco", "300000");
  await u.tx({ description: "Coto", category_id: "super", amount: "30000", account_id: acc.id });

  const page = await login(ctx, u, { waitFor: "text=Últimos movimientos" });
  await page.waitForTimeout(800);
  const home = await page.locator("main[class*=main]").innerText();
  check("Inicio: banner de no alcanza", /Te faltan \$ [\d.]+ para cubrir lo importante\. Mirá qué pagar primero\./.test(home));
  await shot(page, "inicio");

  await page.click("a:has-text('Mirá qué pagar primero')");
  await page.waitForURL("**/plan");
  await page.waitForSelector("text=¿Qué pago primero si no me alcanza?");
  let t = await page.locator("main[class*=main]").innerText();
  check("se abre sola si no alcanza", t.includes("Pagá, en este orden") && t.includes("Posponé o negociá"));
  check("el alquiler va primero", /Pagá, en este orden[\s\S]*?1\s*\n[\s\S]*?Alquiler/.test(t));
  check("Netflix se pospone con Pausar", /Posponé o negociá[\s\S]*Netflix[\s\S]*Pausar este mes/.test(t));
  check("resumen: Tu plan del mes y qué tenés que pagar", /Tu plan de \w+/.test(t) && t.includes("Qué tenés que pagar") && t.includes("Cobertura del resumen") && t.includes("Sobrante del mes") || t.includes("Te falta este mes"));
  check("el detalle arranca cerrado", !t.includes("Qué pasa con cada estrategia"));
  await page.click("button:has-text('Detalle: estrategias, intereses y tarjetas')");
  t = await page.locator("main[class*=main]").innerText();
  check("sin las tarjetas de estrategia viejas", !t.includes("MENOS INTERÉS"));
  check("tabla de estrategias", t.includes("Qué pasa con cada estrategia") && t.includes("Pagar solo el mínimo") && t.includes("La que usás"));
  await shot(page, "plan");

  // Cambiar la estrategia desde la tabla
  await page.click("button[role=row]:has-text('Avalancha')");
  await page.waitForTimeout(800);
  check("la tabla elige la estrategia", (await page.locator("button[role=row][aria-selected=true]").innerText()).includes("Avalancha"));

  // Cómo lo calculamos
  await page.click("button:has-text('Cómo calculamos cuánto pagar')");
  t = await page.locator("main[class*=main]").innerText();
  check("Cómo lo calculamos", t.includes("Disponible para tarjetas") && t.includes("Te sobra") && t.includes("Reserva para gastos variables"));

  // Pausar la suscripción
  await page.locator("button:has-text('Pausar este mes')").click();
  await page.waitForSelector("text=Pausaste Netflix este mes", { timeout: 8000 });
  await page.waitForTimeout(500);
  check("Netflix pausada sale de la lista", !(await page.locator("main[class*=main]").innerText()).includes("Pausar este mes"));
  const boot = await u.get("/me/bootstrap");
  check("queda guardada como pausada", boot.bill_payments.some((p) => p.paused === true));

  // Probar con menos plata (con alguien a quien sí le alcanza)
  const v = await newUser("plan2", {
    onboarding: {
      salary: "5000000.00",
      payday: 1,
      usd_income: null,
      cards: [{ name: "Visa", balance: "100000.00", min_payment: "20000.00", due_day: 11, tna: "70", last4: null }],
      bills: [{ name: "Alquiler", amount: "500000.00", currency: "ARS", due_day: 10, category_id: "alquiler" }],
      strategy: "intereses",
    },
  });
  const p2 = await login(ctx, v);
  await p2.goto(BASE + "/plan");
  await p2.waitForSelector("text=¿Qué pago primero si no me alcanza?");
  check("si alcanza, queda cerrada", (await p2.locator("text=Pagá, en este orden").count()) === 0);
  await p2.click("button:has-text('Probar con menos plata')");
  check("Probar con menos plata la abre", (await p2.locator("text=Pagá, en este orden").count()) === 1 && (await p2.locator("button:has-text('Volver a')").count()) === 1);
  await shot(p2, "plan-menos");
  check("sin errores", !ctx.errors.length, ctx.errors.join(" | "));
});
