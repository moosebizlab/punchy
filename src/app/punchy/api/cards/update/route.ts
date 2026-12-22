import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { assertCsrf } from "@/lib/csrf";
import { prisma } from "@/lib/db";
import { entitlements } from "@/lib/entitlements";
import { audit } from "@/lib/audit";
import { cardTypeSchema, localeSchema } from "@/lib/validation";

const schema = z.object({
  cardId: z.string().min(1),
  name: z.string().trim().min(2).max(120),
  type: cardTypeSchema,
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  foregroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  labelColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  stampsRequired: z.number().int().min(2).max(50),
  pointsPerVisit: z.number().int().min(1).max(100),
  collectBirthday: z.boolean().default(true),
  collectPhone: z.boolean().default(false),
  logoUrl: z.string().max(2048).nullable().optional(),
  heroImageUrl: z.string().max(2048).nullable().optional(),
  linkUrl: z.string().max(2048).nullable().optional(),
  stampIcon: z.enum(["coffee", "cookie", "cake", "scissors", "pizza", "bread", "flower", "glass", "heart", "star"]).default("coffee"),
  texts: z.record(z.string(), z.object({ headerTitle: z.string().max(200), rewardDescription: z.string().max(500), terms: z.string().max(1000) })),
  locale: localeSchema,
});

export const runtime = "nodejs";

export async function POST(request: Request) {
  let session;
  try { session = await requireOwner(); } catch { return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }); }
  try { await assertCsrf(request.method, request.headers.get("x-csrf-token")); }
  catch { return NextResponse.json({ error: "CSRF" }, { status: 403 }); }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
  const d = parsed.data;
  const business = await prisma.business.findUnique({ where: { id: session.businessId }, include: { subscription: true } });
  if (!business) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const ent = entitlements({
    plan: (business.subscription?.plan ?? "PRO") as "STARTER" | "GROWTH" | "PRO" | "ELITE",
    status: (business.subscription?.status ?? "TRIALING") as "TRIALING" | "ACTIVE" | "PAST_DUE" | "CANCELED" | "EXPIRED",
    trialEndsAt: business.subscription?.trialEndsAt, pastDueSince: business.subscription?.pastDueSince,
  });
  if (ent.readOnly) return NextResponse.json({ error: "READ_ONLY" }, { status: 403 });
  const card = await prisma.card.findFirst({ where: { id: d.cardId, businessId: business.id } });
  if (!card) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  await prisma.card.update({
    where: { id: card.id },
    data: {
      name: d.name, type: d.type,
      design: { ...(card.design as object), ...(d.logoUrl ? { logoUrl: d.logoUrl } : {}), ...(d.heroImageUrl ? { heroImageUrl: d.heroImageUrl } : {}), ...(d.linkUrl ? { linkUrl: d.linkUrl } : {}), brandColor: d.brandColor, backgroundColor: d.backgroundColor, foregroundColor: d.foregroundColor, labelColor: d.labelColor },
      rules: { ...(card.rules as object), type: d.type, stampsRequired: d.stampsRequired, pointsPerVisit: d.pointsPerVisit, collectBirthday: d.collectBirthday, collectPhone: d.collectPhone, stampIcon: d.stampIcon },
    },
  });
  for (const [loc, text] of Object.entries(d.texts)) {
    if (!["en", "fr", "es"].includes(loc)) continue;
    await prisma.cardText.upsert({
      where: { cardId_locale: { cardId: card.id, locale: loc as "en" | "fr" | "es" } },
      create: { businessId: business.id, cardId: card.id, locale: loc as "en" | "fr" | "es", ...text },
      update: text,
    });
  }
  await audit({ businessId: business.id, actorType: "owner", actorId: session.sub, action: "card.updated", targetType: "Card", targetId: card.id });
  return NextResponse.json({ ok: true });
}