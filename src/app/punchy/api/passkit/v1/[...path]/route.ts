import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPassAuthToken } from "@/lib/auth";
import { buildPassFor, loadPassBuildInput } from "@/lib/wallet";
import { createPassAuthToken } from "@/lib/auth";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

/** Apple PassKit Web Service. webServiceURL is baked into the pass from PUBLIC_BASE_URL. */
function segments(request: Request): string[] {
  const base = "/api/passkit/v1/";
  const path = new URL(request.url).pathname;
  const idx = path.indexOf(base);
  return (idx === -1 ? path : path.slice(idx + base.length)).split("/").filter(Boolean);
}

function authToken(request: Request): string | null {
  const value = request.headers.get("authorization") ?? "";
  const m = /^ApplePass\s+(.+)$/i.exec(value);
  return m ? m[1] : null;
}

async function authorizedPass(serial: string, request: Request) {
  const token = authToken(request);
  if (!token) return null;
  const pass = await prisma.pass.findUnique({ where: { serialNumber: serial } });
  if (!pass) return null;
  return verifyPassAuthToken(serial, token, pass.authTokenHash) ? pass : null;
}

export async function GET(request: Request) {
  const seg = segments(request);
  // GET /v1/passes/{passTypeIdentifier}/{serialNumber}
  if (seg[0] === "passes" && seg.length >= 3) {
    const serial = seg[2];
    const pass = await authorizedPass(serial, request);
    if (!pass) return NextResponse.json({}, { status: 401 });
    const built = await buildPassFor(serial, "APPLE", createPassAuthToken(serial));
    if (!built) return NextResponse.json({}, { status: 404 });
    return new NextResponse(new Uint8Array(built.body), {
      headers: { "content-type": built.contentType, "last-modified": pass.lastUpdatedAt.toUTCString() },
    });
  }
  // GET /v1/devices/{deviceId}/registrations/{passTypeIdentifier}?passesUpdatedSince=tag
  if (seg[0] === "devices" && seg[2] === "registrations") {
    const deviceId = seg[1];
    const tag = new URL(request.url).searchParams.get("passesUpdatedSince");
    const regs = await prisma.deviceRegistration.findMany({
      where: { deviceLibraryIdentifier: deviceId, pass: { lastUpdatedAt: tag ? { gt: new Date(tag) } : undefined } },
      include: { pass: true },
    });
    const serials = [...new Set(regs.map((r) => r.pass.serialNumber))];
    const newest = regs.reduce((max, r) => (r.pass.lastUpdatedAt > max ? r.pass.lastUpdatedAt : max), new Date(0));
    return NextResponse.json({ lastUpdated: newest.toISOString(), serialNumbers: serials });
  }
  return NextResponse.json({}, { status: 404 });
}

export async function POST(request: Request) {
  const seg = segments(request);
  if (seg[0] === "log") {
    const body = await request.json().catch(() => ({}));
    await prisma.passServiceLog.create({ data: { message: JSON.stringify(body).slice(0, 2000) } });
    return NextResponse.json({});
  }
  // POST /v1/devices/{deviceId}/registrations/{passTypeIdentifier}/{serialNumber}
  if (seg[0] === "devices" && seg[2] === "registrations" && seg.length >= 5) {
    const [deviceId, , , serial] = [seg[1], seg[2], seg[3], seg[4]];
    const pass = await authorizedPass(serial, request);
    if (!pass) return NextResponse.json({}, { status: 401 });
    const body = await request.json().catch(() => ({})) as { pushToken?: string };
    if (!body.pushToken) return NextResponse.json({}, { status: 400 });
    await prisma.deviceRegistration.upsert({
      where: { passId_deviceLibraryIdentifier: { passId: pass.id, deviceLibraryIdentifier: deviceId } },
      create: { businessId: pass.businessId, passId: pass.id, deviceLibraryIdentifier: deviceId, pushToken: body.pushToken },
      update: { pushToken: body.pushToken },
    });
    logger.info("passkit.registered", { serial, deviceId });
    return NextResponse.json({ created: true }, { status: 201 });
  }
  return NextResponse.json({}, { status: 404 });
}

export async function DELETE(request: Request) {
  const seg = segments(request);
  if (seg[0] === "devices" && seg[2] === "registrations" && seg.length >= 5) {
    const serial = seg[4];
    const pass = await authorizedPass(serial, request);
    if (!pass) return NextResponse.json({}, { status: 401 });
    await prisma.deviceRegistration.deleteMany({ where: { passId: pass.id, deviceLibraryIdentifier: seg[1] } });
    logger.info("passkit.unregistered", { serial, deviceId: seg[1] });
    return NextResponse.json({});
  }
  return NextResponse.json({}, { status: 404 });
}
