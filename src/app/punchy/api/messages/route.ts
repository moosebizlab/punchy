import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth";
import { assertCsrf } from "@/lib/csrf";
import { dashboardContext } from "@/lib/dashboard";
import { canSendPush, canUseProximity, hasCap } from "@/lib/capabilities";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { messageSchema } from "@/lib/validation";
import { pickBody, type LocalizedBodies } from "@/lib/messages";
import { sendWalletMessage } from "@/lib/wallet";
import { sendMarketingEmail } from "@/lib/email";
import type { Locale } from "@/i18n/config";
import { computeState, type TxLike } from "@/lib/rewards";

export const runtime = "nodejs";

export async function GET() {
  let session;
  try { session = await requireOwner(); } catch { return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }); }
  const messages = await prisma.message.findMany({
    where: { businessId: session.businessId }, orderBy: { createdAt: "desc" }, take: 50,
    include: { location: true, _count: { select: { deliveries: true } } },
  });
  return NextResponse.json({ messages });
}

/** Send a promo to consenting customers, in each customer's own language. */
export async function POST(request: Request) {
  let session;
  try { session = await requireOwner(); } catch { return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }); }
  try { await assertCsrf(request.method, request.headers.get("x-csrf-token")); }
  catch { return NextResponse.json({ error: "CSRF" }, { status: 403 }); }
  const ctx = await dashboardContext();
  if (!ctx) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (ctx.ent.readOnly) return NextResponse.json({ error: "READ_ONLY" }, { status: 403 });
  const parsed = messageSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
  const d = parsed.data;
  const bodies: LocalizedBodies = { en: d.bodies.en, fr: d.bodies.fr, es: d.bodies.es };
  if (!pickBody(bodies, ctx.business.defaultLocale as Locale)) return NextResponse.json({ error: "EMPTY_BODY" }, { status: 400 });

  const proximity = Boolean(d.locationId);
  if (proximity && !canUseProximity(ctx.ent)) return NextResponse.json({ error: "UPGRADE_REQUIRED", cap: "proximityMessages" }, { status: 403 });
  if (d.channel === "EMAIL" && !hasCap(ctx.ent, "customerManagement")) return NextResponse.json({ error: "UPGRADE_REQUIRED", cap: "customerManagement" }, { status: 403 });

  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const sentThisMonth = await prisma.message.count({ where: { businessId: ctx.business.id, status: "SENT", sentAt: { gte: monthStart } } });
  if (!canSendPush(ctx.ent, sentThisMonth)) return NextResponse.json({ error: "MESSAGE_LIMIT", cap: "pushMessagesPerMonth" }, { status: 403 });

  if (d.locationId) {
    const location = await prisma.location.findFirst({ where: { id: d.locationId, businessId: ctx.business.id } });
    if (!location) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  // LFPDPPP: explicit, unchecked-by-default consent is the ONLY audience for marketing.
  const card = await prisma.card.findFirst({ where: { businessId: ctx.business.id } });
  const required = Number((card?.rules as Record<string, unknown> | null)?.stampsRequired ?? 10);
  const allCustomers = await prisma.customer.findMany({
    where: { businessId: ctx.business.id, marketingConsent: true },
    include: { transactions: true },
  });
  const customers = allCustomers.filter((c) => {
    if (d.segment === "ALL") return true;
    const txs = [...c.transactions].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()) as unknown as TxLike[];
    const state = computeState(txs);
    if (d.segment === "NEAR_REWARD") return state.stamps === required - 1;
    const last = txs.length ? new Date(txs[txs.length - 1].createdAt) : null;
    return d.segment === "WIN_BACK" && last !== null && now.getTime() - last.getTime() >= 30 * 86_400_000;
  });
  const message = await prisma.message.create({ data: {
    businessId: ctx.business.id, subject: d.subject, localizedBodies: JSON.parse(JSON.stringify(bodies)),
    channel: d.channel, locationId: d.locationId ?? null, radiusM: d.radiusM ?? null,
    status: "SENT", sentAt: now,
  } });

  let sent = 0;
  for (const customer of customers) {
    const picked = pickBody(bodies, customer.preferredLocale as Locale, ctx.business.defaultLocale as Locale);
    if (!picked) continue;
    let status = "SENT"; let err: string | null = null;
    try {
      if (d.channel === "PUSH") {
        const passes = await prisma.pass.findMany({ where: { businessId: ctx.business.id, customerId: customer.id } });
        for (const pass of passes) await sendWalletMessage(pass.serialNumber, bodies);
      } else {
        await sendMarketingEmail({
          to: customer.email, locale: picked.locale, subject: d.subject, body: picked.body,
          businessName: ctx.business.name, brandColor: ctx.business.brandColor,
          unsubscribeToken: customer.unsubscribeToken,
        });
      }
    } catch (error) { status = "FAILED"; err = String(error).slice(0, 400); }
    await prisma.messageDelivery.create({ data: {
      businessId: ctx.business.id, messageId: message.id, customerId: customer.id,
      locale: picked.locale, channel: d.channel, status, error: err,
    } }).catch(() => { /* unique (messageId, customerId) — already delivered */ });
    if (status === "SENT") sent++;
  }
  await prisma.message.update({ where: { id: message.id }, data: { sentCount: sent } });
  await audit({ businessId: ctx.business.id, actorType: "owner", actorId: session.sub, action: "message.sent", targetType: "Message", targetId: message.id });
  return NextResponse.json({ ok: true, messageId: message.id, sent, audience: customers.length, proximity });
}
