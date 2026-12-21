import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";
import { signupSchema } from "@/lib/validation";
import { assertCsrf } from "@/lib/csrf";
import { hashPassword, hashPin, signSession, OWNER_COOKIE, cookieOptions } from "@/lib/auth";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { createTrialCustomer } from "@/lib/stripe";
import { sendEmail } from "@/lib/email";
import { audit } from "@/lib/audit";
import { logger } from "@/lib/logger";
import { absoluteUrl } from "@/lib/urls";
import { isSecureRequest } from "@/lib/request";
import type { Locale } from "@/i18n/config";

export async function POST(request: Request) {
  const form = await request.formData();
  const ip = clientIp(request.headers);
  const limit = await rateLimit(`signup:${ip}`, 8, 3600);
  if (!limit.allowed) return NextResponse.redirect(absoluteUrl("/signup?error=rateLimited"), 303);
  try {
    await assertCsrf(request.method, form.get("csrf")?.toString());
  } catch {
    return NextResponse.redirect(absoluteUrl("/signup?error=csrf"), 303);
  }
  const parsed = signupSchema.safeParse({
    name: form.get("name"), email: form.get("email"), password: form.get("password"),
    businessName: form.get("businessName"), locale: form.get("locale") || "en",
  });
  if (!parsed.success) return NextResponse.redirect(absoluteUrl("/signup?error=validation"), 303);
  const { name, email, password, businessName, locale } = parsed.data;
  const taken = await prisma.user.findFirst({ where: { email } });
  if (taken) return NextResponse.redirect(absoluteUrl("/signup?error=emailTaken"), 303);

  const slug = `${businessName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "business"}-${randomBytes(3).toString("hex")}`;
  const trialEndsAt = new Date(Date.now() + Number(process.env.STRIPE_TRIAL_DAYS ?? 7) * 86_400_000);
  const business = await prisma.business.create({
    data: {
      name: businessName, slug, defaultLocale: locale, trialEndsAt,
      users: { create: { email, name, passwordHash: await hashPassword(password), locale } },
      staff: { create: { name: "Staff", pinHash: await hashPin(String(Math.floor(1000 + Math.random() * 9000))) } },
      locations: { create: { name: businessName } },
      subscription: { create: { plan: "PRO", status: "TRIALING", trialEndsAt } },
    },
    include: { users: true },
  });
  const user = business.users[0];
  try {
    await createTrialCustomer({ businessId: business.id, email, name, businessName });
  } catch (error) {
    logger.warn("signup.stripe_customer_failed", { businessId: business.id, error: String(error) });
  }
  await audit({ businessId: business.id, actorType: "owner", actorId: user.id, action: "business.signup", targetType: "Business", targetId: business.id, ip });
  await sendEmail({ to: email, locale: locale as Locale, template: "welcome", values: { name, date: trialEndsAt.toISOString().slice(0, 10) } });

  const token = await signSession({ sub: user.id, businessId: business.id, kind: "owner", locale });
  const res = NextResponse.redirect(absoluteUrl(locale === "en" ? "/onboarding" : `/${locale}/onboarding`), 303);
  res.cookies.set(OWNER_COOKIE, token, cookieOptions(undefined, isSecureRequest(request))); // host-only: no Domain
  return res;
}
