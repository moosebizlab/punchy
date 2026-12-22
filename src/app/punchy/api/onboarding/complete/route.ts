import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { assertCsrf } from "@/lib/csrf";
import { requireOwner } from "@/lib/auth";
import { entitlements, withinCap } from "@/lib/entitlements";
import { audit } from "@/lib/audit";
import { localeUrl } from "@/lib/urls";
import { translate } from "@/lib/i18n-server";
import { z } from "zod";
import { cardTypeSchema, localeSchema } from "@/lib/validation";
import { locales } from "@/i18n/config";

const schema = z.object({
  businessName: z.string().min(2).max(120),
  cardName: z.string().min(2).max(120),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  type: cardTypeSchema,
  stampsRequired: z.number().int().min(2).max(50).default(10),
  pointsPerVisit: z.number().int().min(1).max(100).default(1),
  rewardDescription: z.string().max(500).default(""),
  terms: z.string().max(1000).default(""),
  defaultLanguage: localeSchema,
  logoUrl: z.string().nullable().optional(),
  locale: localeSchema,
});

export async function POST(request: Request) {
  let session;
  try { session = await requireOwner(); } catch { return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }); }
  try { await assertCsrf(request.method, request.headers.get("x-csrf-token")); }
  catch { return NextResponse.json({ error: "CSRF" }, { status: 403 }); }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
  const d = parsed.data;
  const [business, cardCount] = await Promise.all([
    prisma.business.findUnique({ where: { id: session.businessId }, include: { subscription: true } }),
    prisma.card.count({ where: { businessId: session.businessId } }),
  ]);
  if (!business) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const ent = entitlements({
    plan: (business.subscription?.plan ?? "PRO") as "STARTER" | "GROWTH" | "PRO" | "ELITE",
    status: (business.subscription?.status ?? "TRIALING") as "TRIALING" | "ACTIVE" | "PAST_DUE" | "CANCELED" | "EXPIRED",
    trialEndsAt: business.subscription?.trialEndsAt, pastDueSince: business.subscription?.pastDueSince,
  });
  if (!withinCap(ent, "cards", cardCount)) return NextResponse.json({ error: "CARD_LIMIT" }, { status: 403 });

  await prisma.business.update({
    where: { id: business.id },
    data: { name: d.businessName, brandColor: d.brandColor, defaultLocale: d.defaultLanguage, logoUrl: d.logoUrl ?? null },
  });
  const slug = `${d.cardName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32) || "card"}-${Math.random().toString(36).slice(2, 8)}`;
  const card = await prisma.card.create({
    data: {
      businessId: business.id, name: d.cardName, slug, type: d.type, defaultLocale: d.defaultLanguage,
      design: { brandColor: d.brandColor, backgroundColor: "#1B1B1F", foregroundColor: "#FFFFFF", labelColor: d.brandColor, ...(d.logoUrl ? { logoUrl: d.logoUrl } : {}) },
      rules: { type: d.type, stampsRequired: d.stampsRequired, pointsPerVisit: d.pointsPerVisit, collectBirthday: true, collectPhone: false, rewardTiers: d.type === "POINTS" ? [{ points: 100, name: d.rewardDescription || d.cardName }] : [] },
      texts: { create: await Promise.all(locales.map(async (loc) => ({
        businessId: business.id, locale: loc, headerTitle: d.cardName,
        rewardDescription: d.rewardDescription || d.cardName,
        terms: d.terms || (loc === d.defaultLanguage ? d.terms : await translate(loc, "designer.suggestedTerms")),
      }))) },
    },
  });
  await audit({ businessId: business.id, actorType: "owner", actorId: session.sub, action: "card.created", targetType: "Card", targetId: card.id });
  return NextResponse.json({ ok: true, cardId: card.id, redirectTo: localeUrl(d.locale, "/dashboard/designer") });
}
