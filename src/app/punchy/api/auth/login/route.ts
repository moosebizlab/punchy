import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { loginSchema } from "@/lib/validation";
import { assertCsrf } from "@/lib/csrf";
import { checkPassword, signSession, OWNER_COOKIE, cookieOptions } from "@/lib/auth";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { absoluteUrl } from "@/lib/urls";
import { isSecureRequest } from "@/lib/request";
import type { Locale } from "@/i18n/config";

export async function POST(request: Request) {
  const form = await request.formData();
  const ip = clientIp(request.headers);
  const limit = await rateLimit(`login:${ip}`, 15, 900);
  if (!limit.allowed) return NextResponse.redirect(absoluteUrl("/login?error=rateLimited"), 303);
  try { await assertCsrf(request.method, form.get("csrf")?.toString()); }
  catch { return NextResponse.redirect(absoluteUrl("/login?error=csrf"), 303); }
  const parsed = loginSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return NextResponse.redirect(absoluteUrl("/login?error=invalidCredentials"), 303);
  const user = await prisma.user.findFirst({ where: { email: parsed.data.email }, include: { business: true } });
  if (!user?.passwordHash || !(await checkPassword(parsed.data.password, user.passwordHash))) {
    return NextResponse.redirect(absoluteUrl("/login?error=invalidCredentials"), 303);
  }
  const locale = user.locale as Locale;
  const token = await signSession({ sub: user.id, businessId: user.businessId, kind: "owner", locale });
  const res = NextResponse.redirect(absoluteUrl(locale === "es" ? "/dashboard" : `/${locale}/dashboard`), 303);
  res.cookies.set(OWNER_COOKIE, token, cookieOptions(undefined, isSecureRequest(request)));
  return res;
}
