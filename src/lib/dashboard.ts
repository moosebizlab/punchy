import "server-only";
import { getOwnerSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { entitlements, type Entitlements } from "@/lib/entitlements";

export async function dashboardContext(): Promise<{
  session: { sub: string; businessId: string; locale?: string };
  business: { id: string; name: string; slug: string; brandColor: string; defaultLocale: string; stripeCustomerId: string | null; logoUrl: string | null };
  ent: Entitlements;
} | null> {
  const session = await getOwnerSession();
  if (!session) return null;
  const business = await prisma.business.findFirst({
    where: { id: session.businessId },
    include: { subscription: true },
  });
  if (!business) return null;
  const ent = entitlements({
    plan: (business.subscription?.plan ?? "PRO") as "STARTER" | "GROWTH" | "PRO" | "ELITE",
    status: (business.subscription?.status ?? "TRIALING") as "TRIALING" | "ACTIVE" | "PAST_DUE" | "CANCELED" | "EXPIRED",
    trialEndsAt: business.subscription?.trialEndsAt,
    pastDueSince: business.subscription?.pastDueSince,
    graceDays: Number(process.env.STRIPE_GRACE_DAYS ?? 7),
    comped: business.subscription?.comped ?? false,
  });
  return { session, business, ent };
}
