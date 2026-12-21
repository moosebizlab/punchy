import "server-only";
import { prisma } from "@/lib/db";

export async function overview(businessId: string, days = 30) {
  const since = new Date(Date.now() - days * 86_400_000);
  const [newMembers, visits, redemptions, customers] = await Promise.all([
    prisma.customer.count({ where: { businessId, createdAt: { gte: since } } }),
    prisma.transaction.count({ where: { businessId, createdAt: { gte: since }, type: { in: ["STAMP", "POINTS"] }, voidedBy: null } }),
    prisma.transaction.count({ where: { businessId, createdAt: { gte: since }, type: "REDEEM", voidedBy: null } }),
    prisma.customer.findMany({ where: { businessId }, include: { transactions: { where: { voidedBy: null, type: { in: ["STAMP", "POINTS"] } }, select: { id: true } } } }),
  ]);
  const repeat = customers.filter((c) => c.transactions.length > 1).length;
  return { newMembers, visits, redemptions, repeatRate: customers.length ? repeat / customers.length : 0, totalCustomers: customers.length, days };
}
