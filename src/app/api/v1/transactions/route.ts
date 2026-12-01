import { categoriesOf } from "@/lib/user-categories";
import { installmentAmount } from "@/lib/cards";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError, handle, readBody } from "@/lib/http";
import { requireUserId } from "@/lib/auth/session";
import { txDto } from "@/lib/dto";
import { merchantDomain } from "@/lib/merchants";
import { TxInput, applyToBalance, checkTxRefs, monthRange, toDate } from "@/lib/transactions";
import { learnRule } from "@/lib/rules";

const PAGE = 200;

const Query = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  type: z.enum(["in", "out"]).optional(),
  category: z.string().optional(),
  account: z.uuid().optional(),
  card: z.uuid().optional(),
  q: z.string().trim().max(80).optional(),
  cursor: z.uuid().optional(),
});

// GET /transactions?month=&type=&category=&account=&card=&q=&cursor=
export const GET = handle(async (req: Request) => {
  const userId = await requireUserId(req);
  const parsed = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) throw new ApiError(400, "validation", "Revisá los filtros.");
  const f = parsed.data;

  const where: Prisma.TransactionWhereInput = {
    userId,
    deletedAt: null,
    ...(f.month && { date: monthRange(f.month) }),
    ...(f.type && { type: f.type }),
    ...(f.category && { categoryId: f.category }),
    ...(f.account && { accountId: f.account }),
    ...(f.card && { cardId: f.card }),
    ...(f.q && { description: { contains: f.q, mode: "insensitive" as const } }),
  };

  const rows = await prisma.transaction.findMany({
    where,
    orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    take: PAGE + 1,
    ...(f.cursor && { cursor: { id: f.cursor }, skip: 1 }),
  });

  const hasMore = rows.length > PAGE;
  const page = rows.slice(0, PAGE);
  return Response.json({ transactions: page.map(txDto), next_cursor: hasMore ? page[page.length - 1].id : null });
});

// POST /transactions
export const POST = handle(async (req: Request) => {
  const userId = await requireUserId(req);
  const t = await readBody(req, TxInput);

  if (t.id) {
    // Idempotente por client_id: si ya existe, devolvemos el guardado.
    const existing = await prisma.transaction.findUnique({ where: { id: t.id } });
    if (existing) {
      if (existing.userId !== userId) throw new ApiError(409, "conflict", "Ese movimiento ya existe.");
      return Response.json({ transaction: txDto(existing) });
    }
  }

  const cats = await categoriesOf(userId);
  const description = t.description || (cats[t.category_id]?.name ?? "Movimiento");
  const cuotas = t.installments;
  if (cuotas > 1) {
    if (!t.card_id || t.type !== "out") throw new ApiError(400, "validation", "Las cuotas son solo para compras con tarjeta.");
    if (t.currency === "USD") throw new ApiError(400, "validation", "Las compras en dólares van en un pago.");
  }
  const created = await prisma
    .$transaction(async (db) => {
    await checkTxRefs(db, userId, t);
    if (cuotas > 1) {
      // Compra en cuotas: se registra la compra en la tarjeta y el gasto de la cuota 1.
      const each = installmentAmount(t.amount, cuotas);
      const q = await db.cardInstallment.create({
        data: { userId, cardId: t.card_id!, name: description, n: 1, of: cuotas, amount: each, categoryId: t.category_id, total: t.amount },
      });
      const row = await db.transaction.create({
        data: {
          ...(t.id && { id: t.id }),
          userId,
          type: "out",
          date: toDate(t.date),
          description: `${description} (cuota 1/${cuotas})`,
          categoryId: t.category_id,
          amount: each,
          grossAmount: each,
          currency: "ARS",
          cardId: t.card_id,
          recurring: false,
          merchantDomain: merchantDomain(description),
          installmentId: q.id,
          installmentNumber: 1,
        },
      });
      await db.cardInstallment.update({ where: { id: q.id }, data: { firstTransactionId: row.id } });
      return row;
    }
    const row = await db.transaction.create({
      data: {
        ...(t.id && { id: t.id }),
        userId,
        type: t.type,
        date: toDate(t.date),
        description,
        categoryId: t.category_id,
        amount: t.amount,
        grossAmount: t.amount,
        currency: t.currency,
        accountId: t.account_id,
        cardId: t.card_id,
        recurring: t.recurring,
        merchantDomain: merchantDomain(description),
      },
    });
    await applyToBalance(db, row, 1);
    return row;
    })
    .catch(async (e) => {
      // Dos envíos simultáneos del mismo client_id: el segundo devuelve el que ganó.
      if (t.id && e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        const row = await prisma.transaction.findFirst({ where: { id: t.id, userId } });
        if (row) return Object.assign(row, { duplicate: true as const });
      }
      throw e;
    });

  const status = "duplicate" in created ? 200 : 201;
  // La categoría elegida para un comercio se aprende (la próxima vez se sugiere sola).
  if (status === 201 && t.type === "out" && t.description) await learnRule(prisma, userId, t.description, t.category_id).catch(() => false);
  return Response.json({ transaction: txDto(created) }, { status });
});
