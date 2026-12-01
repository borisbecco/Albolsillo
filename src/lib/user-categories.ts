// Categorías del lado del servidor: las de la app más las propias de cada persona.
// (La lista de src/lib/categories.ts es compartida entre usuarios: acá nunca se modifica.)

import type { Category as CategoryRow, Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "./db";
import { ApiError } from "./http";
import { CATEGORY_BY_ID, CUSTOM_CATEGORY_ID, type Category } from "./categories";

type Db = PrismaClient | Prisma.TransactionClient;

/** Forma de la API (igual que las de la app). */
export function categoryDto(c: CategoryRow): Category {
  return { id: c.id, name: c.name, type: c.type === "in" ? "in" : "out", kind: c.kind, icon: c.icon, hue: c.hue, budget: c.defaultBudget ? Number(c.defaultBudget) : null, custom: true };
}

/** Sirve como validación previa (zod): de la app o con forma de propia. Lo real se valida con categoriesOf. */
export const looksLikeCategory = (id: string) => id in CATEGORY_BY_ID || CUSTOM_CATEGORY_ID.test(id);

/** Las categorías propias de la persona. */
export async function userCategories(userId: string, db: Db = prisma) {
  const rows = await db.category.findMany({ where: { userId, deletedAt: null }, orderBy: { createdAt: "asc" } });
  return rows.map(categoryDto);
}

/** Todas las que puede usar la persona, por id. */
export async function categoriesOf(userId: string, db: Db = prisma): Promise<Record<string, Category>> {
  const own = await userCategories(userId, db);
  return { ...CATEGORY_BY_ID, ...Object.fromEntries(own.map((c) => [c.id, c])) };
}

/** Devuelve la categoría o corta con 422 si no existe para esa persona (o no es del tipo pedido). */
export function requireCategory(map: Record<string, Category>, id: string, type?: "in" | "out"): Category {
  const c = map[id];
  if (!c || (type && c.type !== type)) throw new ApiError(422, "validation", type === "out" ? "Elegí una categoría de gasto." : "Revisá la categoría.");
  return c;
}
