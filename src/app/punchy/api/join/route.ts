import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { assertCsrf } from "@/lib/csrf";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { joinSchema } from "@/lib/validation";
import { issuePass } from "@/lib/wallet";
import { webCardKey } from "@/lib/web-card-key";
import { webCardUrl, absoluteUrl } from "@/lib/urls";
import { audit } from "@/lib/audit";
import { logger } from "@/lib/logger";

export async function POST(request: Request) {
  const form = await request.formData();
  const slug = String(form.get("slug") ?? "");
  const localeRaw = String(form.get("locale") ?? "es");
  const rl = await rateLimit(`join:${clientIp(request.headers)}`, 20, 600);
  const joinPath = `/join/${encodeURIComponent(slug)}`;
  if (!rl.allowed) return NextResponse.redirect(absoluteUrl(`${joinPath}?error=rateLimited`), 303);
  try { await assertCsrf(request.method, form.get("csrf")?.toString()); }
  catch { return NextResponse.redirect(absoluteUrl(`${joinPath}?error=csrf`), 303); }
  const parsed = joinSchema.safeParse({
    name: form.get("name"), email: form.get("email"),
    phone: form.get("phone") || undefined, birthday: form.get("birthday") || undefined,
    marketingConsent: form.get("marketingConsent") === "1",
    wallet: "WEB", locale: localeRaw,
    consentSource: form.get("consentSource") === "NFC_TAG" ? "NFC_TAG" : "JOIN_LINK",
  });
  if (!parsed.success) return NextResponse.redirect(absoluteUrl(`${joinPath}?error=invalid`), 303);
  const d = parsed.data;

  const card = await prisma.card.findFirst({ where: { slug, isActive: true }, include: { business: { include: { subscription: true } } } });
  if (!card) return NextResponse.redirect(absoluteUrl(`${joinPath}?error=closed`), 303);
  // Read-only businesses keep existing cards visible but accept no new members.
  if (card.business.readOnly) return NextResponse.redirect(absoluteUrl(`${joinPath}?error=closed`), 303);
  // Plan limit for customers is enforced server-side, never only in UI.
  const customerCount = await prisma.customer.count({ where: { businessId: card.businessId } });
  const entPlan = card.business.subscription?.plan ?? "PRO";
  const isTrial = card.business.subscription?.status === "TRIALING";
  const maxCustomers = isTrial || entPlan !== "STARTER" ? Infinity : 100;
  if (customerCount >= maxCustomers) return NextResponse.redirect(absoluteUrl(`${joinPath}?error=closed`), 303);

  const customer = await prisma.customer.upsert({
    where: { businessId_email: { businessId: card.businessId, email: d.email } },
    create: {
      businessId: card.businessId, name: d.name, email: d.email,
      phone: d.phone ?? null, birthday: d.birthday ? new Date(d.birthday) : null,
      preferredLocale: d.locale, marketingConsent: d.marketingConsent,
      consentTimestamp: d.marketingConsent ? new Date() : null,
      consentSource: d.marketingConsent ? d.consentSource : null,
      consentText: d.marketingConsent ? "join.form.consent" : null,
    },
    update: { name: d.name, phone: d.phone ?? undefined, birthday: d.birthday ? new Date(d.birthday) : undefined },
  });
  const issued = await issuePass({ businessId: card.businessId, customerId: customer.id, cardId: card.id, walletType: "WEB" });
  await audit({ businessId: card.businessId, actorType: "customer", actorId: customer.id, action: "customer.joined", targetType: "Pass", targetId: issued.id });
  logger.info("join.completed", { businessId: card.businessId, cardId: card.id, customerId: customer.id, locale: d.locale });
  return NextResponse.redirect(webCardUrl(issued.serialNumber, d.locale, webCardKey(issued.serialNumber)), 303);
}
