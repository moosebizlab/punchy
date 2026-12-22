import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { translate } from "@/lib/i18n-server";
import type { Locale } from "@/i18n/config";

/** LFPDPPP: every marketing message carries this link. */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  const customer = token ? await prisma.customer.findUnique({ where: { unsubscribeToken: token } }) : null;
  const locale = (customer?.preferredLocale ?? new URL(request.url).searchParams.get("lang") ?? "es") as Locale;
  if (customer) {
    await prisma.customer.update({ where: { id: customer.id }, data: { marketingConsent: false } });
    await prisma.auditLog.create({
      data: { businessId: customer.businessId, actorType: "customer", action: "privacy.unsubscribe", targetType: "Customer", targetId: customer.id },
    });
  }
  const message = await translate(locale, "compliance.unsubscribeNote");
  return new NextResponse(`<!doctype html><html lang="${locale}"><meta charset="utf-8"><title>${message}</title><body style="font-family:system-ui;padding:40px"><p>${message}</p></body></html>`, {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
