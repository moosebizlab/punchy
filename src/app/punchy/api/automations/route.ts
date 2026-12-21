import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth";
import { assertCsrf } from "@/lib/csrf";
import { dashboardContext } from "@/lib/dashboard";
import { canAutomate } from "@/lib/capabilities";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { automationSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  let session;
  try { session = await requireOwner(); } catch { return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }); }
  const [automations, cards] = await Promise.all([
    prisma.automation.findMany({ where: { businessId: session.businessId }, orderBy: { type: "asc" } }),
    prisma.card.findMany({ where: { businessId: session.businessId }, select: { id: true, name: true } }),
  ]);
  return NextResponse.json({ automations, cards });
}

export async function POST(request: Request) {
  let session;
  try { session = await requireOwner(); } catch { return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }); }
  try { await assertCsrf(request.method, request.headers.get("x-csrf-token")); }
  catch { return NextResponse.json({ error: "CSRF" }, { status: 403 }); }
  const ctx = await dashboardContext();
  if (!ctx) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (!canAutomate(ctx.ent)) return NextResponse.json({ error: "UPGRADE_REQUIRED" }, { status: 403 });
  const parsed = automationSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
  const d = parsed.data;
  const cardId = d.cardId ?? (await prisma.card.findFirst({ where: { businessId: ctx.business.id }, select: { id: true } }))?.id ?? null;
  const bodies = JSON.parse(JSON.stringify(d.bodies));
  const existing = await prisma.automation.findFirst({ where: { businessId: ctx.business.id, cardId, type: d.type } });
  const automation = existing
    ? await prisma.automation.update({ where: { id: existing.id }, data: { enabled: d.enabled, delayDays: d.delayDays, localizedBodies: bodies } })
    : await prisma.automation.create({ data: { businessId: ctx.business.id, cardId, type: d.type, enabled: d.enabled, delayDays: d.delayDays, localizedBodies: bodies } });
  await audit({ businessId: ctx.business.id, actorType: "owner", actorId: session.sub, action: "automation.updated", targetType: "Automation", targetId: automation.id });
  return NextResponse.json({ ok: true, automation });
}
