import { prisma } from "@/lib/db";
import { ApiError, handle } from "@/lib/http";
import { requireUserId } from "@/lib/auth/session";

type Ctx = { params: Promise<{ id: string }> };

/** DELETE /categories/:id: borra una categoría propia si no tiene movimientos, gastos fijos ni gastos compartidos. */
export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  const userId = await requireUserId(req);
  const { id } = await params;
  const cat = await prisma.category.findFirst({ where: { id, userId, deletedAt: null } });
  if (!cat) throw new ApiError(404, "not_found", "No encontramos esa categoría.");
  const [txs, bills, shared] = await Promise.all([
    prisma.transaction.count({ where: { userId, categoryId: id, deletedAt: null } }),
    prisma.bill.count({ where: { userId, categoryId: id, deletedAt: null } }),
    prisma.sharedExpense.count({ where: { categoryId: id, deletedAt: null } }),
  ]);
  if (txs + bills + shared > 0)
    throw new ApiError(409, "in_use", `${cat.name} tiene movimientos o gastos fijos. Pasalos a otra categoría antes de borrarla.`);
  // También se van sus presupuestos, las reglas aprendidas y las sugerencias pendientes que la usaban.
  await prisma.$transaction([
    prisma.budget.deleteMany({ where: { userId, categoryId: id } }),
    prisma.merchantRule.deleteMany({ where: { userId, categoryId: id } }),
    prisma.detectedExpense.updateMany({ where: { userId, status: "pending", suggestedCategoryId: id }, data: { suggestedCategoryId: "otros", learned: false } }),
    prisma.category.update({ where: { id }, data: { deletedAt: new Date() } }),
  ]);
  return new Response(null, { status: 204 });
});
