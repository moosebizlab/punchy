import "server-only";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"] });
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

/** Rejects any attempt to query a tenant row without a businessId scope. */
export function tenant<T extends { businessId: string }>(where: T, businessId: string): T & { businessId: string } {
  if (!businessId) throw new Error("tenant isolation violation: missing businessId");
  return { ...where, businessId };
}
