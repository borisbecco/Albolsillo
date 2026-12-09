import { z } from "zod";
import { prisma } from "@/lib/db";
import { ApiError, handle, readBody } from "@/lib/http";
import { requireUserId } from "@/lib/auth/session";
import { accountDto, txDto } from "@/lib/dto";
import { month as Month } from "@/lib/debts";
import { paymentDate } from "@/lib/bills";
import { merchantDomain } from "@/lib/merchants";
import { Prisma } from "@prisma/client";
import { applyToBalance, monthRange, toDate } from "@/lib/transactions";

type Ctx = { params: Promise<{ id: string }> };

const Body = z.object({
  month: Month,
  today: z.iso.date().optional(),
  paused: z.boolean().optional(),
  account_id: z.uuid().optional(),
  /** Pago parcial (p. ej. una parte de las expensas). Sin monto, se paga lo que falta. */
  amount: z
    .string()
    .regex(/^\d{1,12}(\.\d{1,2})?$/, "Revisá el monto")
    .refine((v) => Number(v) > 0, "Poné el monto")
    .optional(),
});

/**
 * POST /bills/:id/pay { month, amount? }: "Marcar como pagado". Crea un movimiento (gasto recurrente con bill_id)
 * que descuenta de la cuenta del gasto fijo. Se puede pagar en partes: lo pagado del mes es la suma de esos
 * movimientos, y el gasto queda pagado (fila en bill_payments) cuando cubre el monto.
 * Con { paused: true } (pausar una suscripción este mes) se marca resuelto sin movimiento.
 */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const userId = await requireUserId(req);
  const { id } = await params;
  const { month, today, paused, account_id, amount } = await readBody(req, Body);

  const result = await prisma.$transaction(async (db) => {
    const bill = await db.bill.findFirst({ where: { id, userId, deletedAt: null } });
    if (!bill) throw new ApiError(404, "not_found", "No encontramos ese gasto fijo.");
    const existing = await db.billPayment.findUnique({ where: { billId_month: { billId: id, month } } });
    if (existing && !existing.deletedAt) throw new ApiError(409, "already_paid", `${bill.name} ya está pagado este mes.`);
    // Lo que ya se pagó este mes en pagos parciales.
    const before = await db.transaction.aggregate({ where: { userId, billId: id, deletedAt: null, date: monthRange(month) }, _sum: { grossAmount: true } });
    const paidBefore = new Prisma.Decimal(before._sum.grossAmount ?? 0);
    const remaining = Prisma.Decimal.max(new Prisma.Decimal(0), new Prisma.Decimal(bill.amount).minus(paidBefore));

    if (paused) {
      const data = { deletedAt: null, paidAt: null, transactionId: null, paused: true };
      const payment = existing
        ? await db.billPayment.update({ where: { id: existing.id }, data })
        : await db.billPayment.create({ data: { userId, billId: id, month, paused: true } });
      return { payment, tx: null, acc: null, paid: new Prisma.Decimal(0), complete: true };
    }
    // De qué cuenta sale: la elegida, la del gasto fijo o, si no tiene (los de la bienvenida), la del sueldo o la
    // primera cuenta en esa moneda. Si se paga con tarjeta, va a la tarjeta y no a una cuenta.
    let account = null;
    if (!bill.cardId) {
      const user = await db.user.findUnique({ where: { id: userId }, select: { salaryAccountId: true } });
      const tryIds = [account_id, bill.accountId, user?.salaryAccountId].filter((x): x is string => !!x);
      for (const accId of tryIds) {
        account = await db.account.findFirst({ where: { id: accId, userId, deletedAt: null, currency: bill.currency } });
        if (account) break;
      }
      account ??= await db.account.findFirst({ where: { userId, deletedAt: null, currency: bill.currency }, orderBy: { createdAt: "asc" } });
      // La próxima vez sale de la misma cuenta.
      if (account && bill.accountId !== account.id) await db.bill.update({ where: { id: bill.id }, data: { accountId: account.id } });
    }
    const payNow = amount ? new Prisma.Decimal(amount) : remaining;
    if (payNow.lte(0)) throw new ApiError(409, "already_paid", `${bill.name} ya está pagado este mes.`);
    const complete = paidBefore.plus(payNow).gte(bill.amount);
    const tx = await db.transaction.create({
      data: {
        userId,
        type: "out",
        date: toDate(paymentDate(month, bill.dueDay, today ?? new Date().toISOString().slice(0, 10))),
        description: bill.name,
        categoryId: bill.categoryId,
        amount: payNow,
        grossAmount: payNow,
        currency: bill.currency,
        accountId: account?.id ?? null,
        cardId: bill.cardId,
        recurring: true,
        billId: bill.id,
        merchantDomain: merchantDomain(bill.name),
      },
    });
    await applyToBalance(db, tx, 1);
    // Queda pagado recién cuando lo pagado cubre el monto; si no, es un pago parcial.
    const payment = !complete
      ? null
      : existing
        ? await db.billPayment.update({ where: { id: existing.id }, data: { deletedAt: null, paidAt: new Date(), transactionId: tx.id, paused: false } })
        : await db.billPayment.create({ data: { userId, billId: id, month, paidAt: new Date(), transactionId: tx.id } });
    const acc = tx.accountId ? await db.account.findUnique({ where: { id: tx.accountId } }) : null;
    return { payment, tx, acc, paid: paidBefore.plus(payNow), complete };
  });

  return Response.json(
    {
      payment: result.payment
        ? { bill_id: id, month, paid_at: result.payment.paidAt?.toISOString() ?? null, transaction_id: result.tx?.id ?? null, paused: result.payment.paused }
        : null,
      /** Lo pagado en el mes (suma de los pagos) y si ya cubre el monto. */
      paid_amount: result.paid.toFixed(2),
      complete: result.complete,
      transaction: result.tx ? txDto(result.tx) : null,
      account: result.acc ? accountDto(result.acc) : null,
    },
    { status: 201 },
  );
});

/** DELETE /bills/:id/pay?month=YYYY-MM: deshace el pago del mes y borra sus movimientos (también los parciales). */
export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  const userId = await requireUserId(req);
  const { id } = await params;
  const parsed = Month.safeParse(new URL(req.url).searchParams.get("month"));
  if (!parsed.success) throw new ApiError(400, "validation", "Revisá el mes.");
  const month = parsed.data;

  const acc = await prisma.$transaction(async (db) => {
    const payment = await db.billPayment.findFirst({ where: { billId: id, month, userId, deletedAt: null } });
    const txs = await db.transaction.findMany({ where: { userId, billId: id, deletedAt: null, date: monthRange(month) } });
    if (!payment && !txs.length) throw new ApiError(404, "not_found", "Ese gasto fijo no está pagado este mes.");
    if (payment) await db.billPayment.update({ where: { id: payment.id }, data: { deletedAt: new Date(), transactionId: null } });
    let accountId: string | null = null;
    for (const tx of txs) {
      await db.transaction.update({ where: { id: tx.id }, data: { deletedAt: new Date() } });
      await applyToBalance(db, tx, -1);
      accountId ??= tx.accountId;
    }
    return accountId ? db.account.findUnique({ where: { id: accountId } }) : null;
  });

  return Response.json({ transaction_removed: true, account: acc ? accountDto(acc) : null });
});
