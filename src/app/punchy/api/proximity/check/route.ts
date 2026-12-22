import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyWebCardKey } from "@/lib/web-card-key";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { proximitySchema } from "@/lib/validation";
import { locationsContaining } from "@/lib/geo";
import { pickBody, type LocalizedBodies } from "@/lib/messages";
import type { Locale } from "@/i18n/config";

export const runtime = "nodejs";

/**
 * A customer's device checks in with coordinates. Returns active proximity
 * messages for the geofences it is actually inside, localized to that customer.
 */
export async function POST(request: Request) {
  const rl = await rateLimit(`proximity:${clientIp(request.headers)}`, 30, 60);
  if (!rl.allowed) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const parsed = proximitySchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
  const { lat, lng, serialNumber } = parsed.data;
  if (!verifyWebCardKey(serialNumber, new URL(request.url).searchParams.get("k"))) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  const pass = await prisma.pass.findUnique({ where: { serialNumber }, include: { customer: true } });
  if (!pass) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const locations = await prisma.location.findMany({ where: { businessId: pass.businessId } });
  const inside = locationsContaining(locations.map((l) => ({ ...l, radiusM: undefined })), lat, lng);
  if (inside.length === 0) return NextResponse.json({ locations: [], messages: [] });
  const messages = await prisma.message.findMany({
    where: { businessId: pass.businessId, status: "SENT", channel: "PUSH", locationId: { in: inside.map((l) => l.id) } },
    orderBy: { sentAt: "desc" }, take: 5,
  });
  const out = messages.map((m) => {
    const picked = pickBody(m.localizedBodies as LocalizedBodies, pass.customer.preferredLocale as Locale);
    return { id: m.id, subject: m.subject, body: picked?.body ?? "", locale: picked?.locale ?? "es", locationId: m.locationId };
  }).filter((m) => m.body);
  for (const m of out) {
    await prisma.messageDelivery.upsert({
      where: { messageId_customerId: { messageId: m.id, customerId: pass.customerId } },
      create: { businessId: pass.businessId, messageId: m.id, customerId: pass.customerId, locale: m.locale, channel: "PROXIMITY", status: "SENT" },
      update: {},
    }).catch(() => {});
  }
  return NextResponse.json({ locations: inside.map((l) => ({ id: l.id, name: l.name, distanceM: Math.round(l.distanceM) })), messages: out });
}
