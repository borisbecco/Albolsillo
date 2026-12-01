import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ApiError, handle, readBody } from "@/lib/http";
import { requireUserId } from "@/lib/auth/session";
import { CATEGORIES, customHue } from "@/lib/categories";
import { categoryDto, userCategories } from "@/lib/user-categories";

const MAX_CUSTOM = 30;

const Body = z.object({
  name: z.string().trim().min(1, "Poné un nombre").max(40, "Usá un nombre más corto"),
  kind: z.enum(["var", "fix"]),
  /** Límite por mes sugerido (pesos). */
  budget: z
    .string()
    .regex(/^\d{1,12}(\.\d{1,2})?$/, "Revisá el límite")
    .nullable()
    .default(null),
});

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();

const newId = () => {
  const abc = "abcdefghijklmnopqrstuvwxyz0123456789";
  return "c_" + [...randomBytes(8)].map((b) => abc[b % abc.length]).join("");
};

/** GET /categories: las categorías propias. */
export const GET = handle(async (req: Request) => {
  const userId = await requireUserId(req);
  return Response.json({ categories: await userCategories(userId) });
});

/** POST /categories { name, kind, budget }: crea una categoría de gasto propia. */
export const POST = handle(async (req: Request) => {
  const userId = await requireUserId(req);
  const b = await readBody(req, Body);
  const own = await userCategories(userId);
  if (own.length >= MAX_CUSTOM) throw new ApiError(422, "limit", `Podés tener hasta ${MAX_CUSTOM} categorías propias.`);
  const taken = [...CATEGORIES, ...own].some((c) => norm(c.name) === norm(b.name));
  if (taken) throw new ApiError(409, "duplicate", "Ya tenés esa categoría");
  const id = newId();
  const row = await prisma.category.create({
    data: { id, userId, name: b.name, type: "out", kind: b.kind, icon: "sell", hue: customHue(id), defaultBudget: b.budget },
  });
  return Response.json({ category: categoryDto(row) }, { status: 201 });
});
