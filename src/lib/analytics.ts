import "server-only";
import { prisma } from "@/lib/db";

export async function visitsByDay(businessId: string, days = 7): Promise<{ label: string; count: number }[]> {
  const rows = await prisma.transaction.findMany({
    where: { businessId, type: { in: ["STAMP", "POINTS"] }, voidedBy: null,
      createdAt: { gte: new Date(Date.now() - days * 86_400_000) } },
    select: { createdAt: true },
  });
  const out: { label: string; count: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(Date.now() - i * 86_400_000);
    const key = day.toISOString().slice(0, 10);
    out.push({ label: day.toLocaleDateString("en-CA", { weekday: "narrow" }), count: rows.filter((r) => r.createdAt.toISOString().slice(0, 10) === key).length });
  }
  return out;
}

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
