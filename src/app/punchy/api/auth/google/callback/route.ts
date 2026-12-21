import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { signSession, OWNER_COOKIE, cookieOptions } from "@/lib/auth";
import { createTrialCustomer } from "@/lib/stripe";
import { sendEmail } from "@/lib/email";
import { absoluteUrl } from "@/lib/urls";
import { verifyState } from "../route";
import { isSecureRequest } from "@/lib/request";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") ?? "";
  if (!code || !(await verifyState(state))) return NextResponse.redirect(absoluteUrl("/login?error=googleUnavailable"), 302);
  const redirectUri = process.env.GOOGLE_REDIRECT_URI ?? absoluteUrl("/api/auth/google/callback");
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, client_id: process.env.GOOGLE_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: redirectUri, grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) return NextResponse.redirect(absoluteUrl("/login?error=googleUnavailable"), 302);
  const tokens = await tokenRes.json() as { access_token: string };
  const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", { headers: { authorization: `Bearer ${tokens.access_token}` } });
  if (!profileRes.ok) return NextResponse.redirect(absoluteUrl("/login?error=googleUnavailable"), 302);
  const profile = await profileRes.json() as { sub: string; email: string; name: string };
  const existing = await prisma.user.findUnique({ where: { googleId: profile.sub }, include: { business: true } });
  if (existing) {
    const token = await signSession({ sub: existing.id, businessId: existing.businessId, kind: "owner", locale: existing.locale });
    const res = NextResponse.redirect(absoluteUrl("/dashboard"), 303);
    res.cookies.set(OWNER_COOKIE, token, cookieOptions(undefined, isSecureRequest(request)));
    return res;
  }
  const trialEndsAt = new Date(Date.now() + Number(process.env.STRIPE_TRIAL_DAYS ?? 7) * 86_400_000);
  const business = await prisma.business.create({
    data: {
      name: profile.name || profile.email.split("@")[0],
      slug: `google-${profile.sub.slice(0, 10)}`, defaultLocale: "en", trialEndsAt,
      users: { create: { email: profile.email, name: profile.name || profile.email, googleId: profile.sub, locale: "en" } },
      staff: { create: { name: "Staff", pinHash: "" } },
      locations: { create: { name: "Main" } },
      subscription: { create: { plan: "PRO", status: "TRIALING", trialEndsAt } },
    },
    include: { users: true },
  });
  const user = business.users[0];
  await createTrialCustomer({ businessId: business.id, email: user.email, name: user.name, businessName: business.name }).catch(() => null);
  await sendEmail({ to: user.email, locale: "en", template: "welcome", values: { name: user.name, date: trialEndsAt.toISOString().slice(0, 10) } });
  const token = await signSession({ sub: user.id, businessId: business.id, kind: "owner", locale: "en" });
  const res = NextResponse.redirect(absoluteUrl("/onboarding"), 303);
  res.cookies.set(OWNER_COOKIE, token, cookieOptions(undefined, isSecureRequest(request)));
  return res;
}
