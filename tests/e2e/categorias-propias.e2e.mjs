// Categorías propias: crearlas desde Presupuesto, usarlas en movimientos y presupuestos, y que sean de cada persona.
import { BASE, run, newUser, login, today } from "./lib.mjs";

run("Categorías propias", async ({ check, ctx }) => {
  const u = await newUser("ccat");
  const acc = await u.account("Galicia");

  // API
  let r = await u.call("POST", "/categories", { name: "Mascotas", kind: "var", budget: "50000" });
  check("crear categoría", r.status === 201 && /^c_[a-z0-9]{8}$/.test(r.body.category.id) && r.body.category.budget === 50000, JSON.stringify(r.body));
  const cat = r.body.category;
  check("no repite nombres", (await u.call("POST", "/categories", { name: "mascotas", kind: "var", budget: null })).status === 409);
  check("no repite las de la app", (await u.call("POST", "/categories", { name: "Supermercado", kind: "var", budget: null })).status === 409);
  const tx = await u.tx({ description: "Veterinaria", category_id: cat.id, amount: "42000", account_id: acc.id });
  check("movimiento con la categoría propia", tx?.category_id === cat.id, JSON.stringify(tx));
  check("presupuesto con la categoría propia", (await u.call("PUT", "/budgets", { month: today.slice(0, 7), category_id: cat.id, amount: "60000" })).status < 300);
  const boot = await u.get("/me/bootstrap");
  check("el bootstrap la trae", boot.categories?.some((c) => c.id === cat.id && c.name === "Mascotas"));
  check("no se borra si tiene movimientos", (await u.call("DELETE", `/categories/${cat.id}`)).status === 409);

  // Otra persona no puede usarla
  const v = await newUser("ccat2");
  const vacc = await v.account("Galicia");
  r = await v.call("POST", "/transactions", { id: crypto.randomUUID(), type: "out", date: today, description: "X", category_id: cat.id, amount: "1000", currency: "ARS", account_id: vacc.id, card_id: null, recurring: false });
  check("es de cada persona", r.status === 400 || r.status === 422, String(r.status));

  // Pantalla: crear desde Presupuesto y usarla al cargar un gasto
  const page = await login(ctx, u);
  await page.goto(BASE + "/presupuesto");
  await page.waitForSelector("text=Nueva categoría");
  check("Mascotas aparece en Presupuesto", (await page.locator("strong:text-is('Mascotas')").count()) >= 1);
  await page.getByPlaceholder("Ej. Mascotas, Gimnasio, Regalos").fill("Gimnasio");
  await page.locator("[role=group][aria-label='Tipo de categoría'] button:has-text('Fijo')").click();
  await page.click("button:has-text('Crear categoría')");
  await page.waitForSelector("text=Creamos Gimnasio", { timeout: 8000 });
  check("crea desde la pantalla", (await page.locator("strong:text-is('Gimnasio')").count()) >= 1);
  await page.keyboard.press("n");
  const dlg = page.locator("[role=dialog]").last();
  await dlg.waitFor();
  check("aparece al cargar un gasto", (await dlg.locator("button:has-text('Gimnasio')").count()) >= 1 && (await dlg.locator("button:has-text('Mascotas')").count()) >= 1);
  await page.keyboard.press("Escape");
  // Borrar la que no tiene movimientos
  const gym = (await u.get("/categories")).categories.find((c) => c.name === "Gimnasio");
  check("borrar la que no se usa", (await u.call("DELETE", `/categories/${gym.id}`)).status === 204);
  check("sin errores", !ctx.errors.length, ctx.errors.join(" | "));
});
