import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth";
import { assertCsrf } from "@/lib/csrf";
import { prisma } from "@/lib/db";
import { createCheckoutSession } from "@/lib/stripe";
import { PLAN_ORDER } from "@/lib/plans";
import { absoluteUrl } from "@/lib/urls";
import { z } from "zod";
import { locales } from "@/i18n/config";

const schema = z.object({
  plan: z.enum(["STARTER", "GROWTH", "PRO", "ELITE"]),
  interval: z.enum(["monthly", "annual"]),
  locale: z.enum(locales).default("en"),
});

export async function POST(request: Request) {
  let session;
  try { session = await requireOwner(); } catch { return NextResponse.redirect(absoluteUrl("/login"), 303); }
  const form = await request.formData();
  try { await assertCsrf(request.method, form.get("csrf")?.toString()); }
  catch { return NextResponse.json({ error: "CSRF" }, { status: 403 }); }
  const parsed = schema.safeParse({ plan: form.get("plan"), interval: form.get("interval"), locale: form.get("locale") ?? "en" });
  if (!parsed.success || !PLAN_ORDER.includes(parsed.data.plan)) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
  const business = await prisma.business.findUnique({ where: { id: session.businessId }, include: { subscription: true } });
  if (!business) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  if (business.subscription?.comped) return NextResponse.redirect(absoluteUrl("/dashboard/settings?billing=comped"), 303);
  const customerId = business.stripeCustomerId;
  if (!customerId || !process.env.STRIPE_SECRET_KEY) {
    return NextResponse.redirect(absoluteUrl("/dashboard/settings?billing=unconfigured"), 303);
  }
  const url = await createCheckoutSession({
    businessId: business.id, stripeCustomerId: customerId,
    plan: parsed.data.plan, interval: parsed.data.interval,
    locale: parsed.data.locale, trialEndsAt: business.subscription?.trialEndsAt ?? null,
    promoCodeId: process.env.STRIPE_WELCOME_PROMO_CODE_ID || undefined,
  });
  return NextResponse.redirect(url, 303);
}
