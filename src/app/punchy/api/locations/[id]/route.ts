import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth";
import { assertCsrf } from "@/lib/csrf";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { locationSchema } from "@/lib/validation";

export const runtime = "nodejs";

async function owned(id: string, businessId: string) {
  return prisma.location.findFirst({ where: { id, businessId } });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  let session;
  try { session = await requireOwner(); } catch { return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }); }
  try { await assertCsrf(request.method, request.headers.get("x-csrf-token")); }
  catch { return NextResponse.json({ error: "CSRF" }, { status: 403 }); }
  const { id } = await params;
  if (!await owned(id, session.businessId)) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const parsed = locationSchema.partial().safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
  const d = parsed.data;
  const location = await prisma.location.update({ where: { id }, data: {
    ...(d.name !== undefined ? { name: d.name } : {}),
    ...(d.address !== undefined ? { address: d.address || null } : {}),
    ...(d.latitude !== undefined ? { latitude: d.latitude } : {}),
    ...(d.longitude !== undefined ? { longitude: d.longitude } : {}),
    ...(d.geofenceRadiusM !== undefined ? { geofenceRadiusM: d.geofenceRadiusM } : {}),
  } });
  await audit({ businessId: session.businessId, actorType: "owner", actorId: session.sub, action: "location.updated", targetType: "Location", targetId: id });
  return NextResponse.json({ ok: true, location });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  let session;
  try { session = await requireOwner(); } catch { return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }); }
  try { await assertCsrf(request.method, request.headers.get("x-csrf-token")); }
  catch { return NextResponse.json({ error: "CSRF" }, { status: 403 }); }
  const { id } = await params;
  if (!await owned(id, session.businessId)) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  await prisma.location.delete({ where: { id } });
  await audit({ businessId: session.businessId, actorType: "owner", actorId: session.sub, action: "location.deleted", targetType: "Location", targetId: id });
  return NextResponse.json({ ok: true });
}
