import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";

/** PIPEDA data export. The unsubscribe token is the customer's capability key. */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (!token) return NextResponse.json({ error: "TOKEN_REQUIRED" }, { status: 400 });
  const customer = await prisma.customer.findUnique({ where: { unsubscribeToken: token }, include: { business: true } });
  if (!customer) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const transactions = await prisma.transaction.findMany({
    where: { businessId: customer.businessId, customerId: customer.id },
    select: { id: true, type: true, amount: true, balanceAfter: true, createdAt: true, voidedBy: true },
    orderBy: { createdAt: "asc" },
  });
  await prisma.auditLog.create({
    data: { businessId: customer.businessId, actorType: "customer", action: "privacy.export", targetType: "Customer", targetId: customer.id },
  });
  // Customer's preferred language drives the response labels.
  const t = await getTranslations({ locale: customer.preferredLocale as Locale, namespace: "legal" });
  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    notice: t("rights"),
    business: { name: customer.business.name },
    customer: {
      name: customer.name, email: customer.email, phone: customer.phone, birthday: customer.birthday,
      preferredLocale: customer.preferredLocale, marketingConsent: customer.marketingConsent,
      consentTimestamp: customer.consentTimestamp, consentSource: customer.consentSource, createdAt: customer.createdAt,
    },
    transactions,
  });
}
