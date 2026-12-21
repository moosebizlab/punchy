import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createPortalSession } from "@/lib/stripe";
import { absoluteUrl } from "@/lib/urls";

export async function GET(request: Request) {
  let session;
  try { session = await requireOwner(); } catch { return NextResponse.redirect(absoluteUrl("/login"), 303); }
  const business = await prisma.business.findUnique({ where: { id: session.businessId }, include: { subscription: true } });
  if (business?.subscription?.comped) return NextResponse.redirect(absoluteUrl("/dashboard/settings?billing=comped"), 303);
  const locale = (new URL(request.url).searchParams.get("locale") ?? "en") as "en" | "fr" | "es";
  if (!business?.stripeCustomerId || !process.env.STRIPE_SECRET_KEY) {
    return NextResponse.redirect(absoluteUrl("/dashboard/settings?billing=unconfigured"), 303);
  }
  const url = await createPortalSession(business.stripeCustomerId, locale);
  return NextResponse.redirect(url, 303);
}
