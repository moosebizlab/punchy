import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth";
import { assertCsrf } from "@/lib/csrf";
import { hashPin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";

export async function POST(request: Request) {
  let session;
  try { session = await requireOwner(); } catch { return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }); }
  try { await assertCsrf(request.method, request.headers.get("x-csrf-token")); }
  catch { return NextResponse.json({ error: "CSRF" }, { status: 403 }); }
  const pin = String(Math.floor(1000 + Math.random() * 9000));
  const staff = await prisma.staffMember.findFirst({ where: { businessId: session.businessId } });
  if (staff) await prisma.staffMember.update({ where: { id: staff.id }, data: { pinHash: await hashPin(pin), active: true } });
  else await prisma.staffMember.create({ data: { businessId: session.businessId, name: "Staff", pinHash: await hashPin(pin) } });
  await audit({ businessId: session.businessId, actorType: "owner", actorId: session.sub, action: "staff.pin_reset", targetType: "StaffMember", targetId: staff?.id ?? undefined });
  return NextResponse.json({ ok: true, pin });
}
