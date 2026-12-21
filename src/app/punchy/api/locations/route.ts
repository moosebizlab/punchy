import { NextResponse } from "next/server";
import { requireOwner, getStaffSession } from "@/lib/auth";
import { assertCsrf } from "@/lib/csrf";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { locationSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  let session;
  try { session = await requireOwner(); } catch {
    const staff = await getStaffSession();
    if (!staff) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    session = staff;
  }
  const rows = await prisma.location.findMany({ where: { businessId: session.businessId }, orderBy: { createdAt: "asc" } });
  return NextResponse.json({ locations: rows });
}

export async function POST(request: Request) {
  let session;
  try { session = await requireOwner(); } catch { return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }); }
  try { await assertCsrf(request.method, request.headers.get("x-csrf-token")); }
  catch { return NextResponse.json({ error: "CSRF" }, { status: 403 }); }
  const parsed = locationSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
  const d = parsed.data;
  const location = await prisma.location.create({ data: {
    businessId: session.businessId, name: d.name, address: d.address || null,
    latitude: d.latitude ?? null, longitude: d.longitude ?? null,
    geofenceRadiusM: d.geofenceRadiusM,
  } });
  await audit({ businessId: session.businessId, actorType: "owner", actorId: session.sub, action: "location.created", targetType: "Location", targetId: location.id });
  return NextResponse.json({ ok: true, location });
}
