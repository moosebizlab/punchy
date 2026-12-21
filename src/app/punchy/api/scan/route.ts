import { NextResponse } from "next/server";
import { getStaffSession, getOwnerSession } from "@/lib/auth";
import { assertCsrf } from "@/lib/csrf";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { scanSchema } from "@/lib/validation";
import { recordAction, stateForSerial } from "@/lib/rewards-db";
import { prisma } from "@/lib/db";
import { sendReceiptEmail } from "@/lib/email";
import { formatDateTime } from "@/lib/format";
import type { Locale } from "@/i18n/config";
import { shortCodeFor } from "@/lib/short-code";

const MESSAGE: Record<string, string> = {
  NOT_FOUND: "notFound", READ_ONLY: "readOnly", COOLDOWN: "cooldown",
  NOTHING_TO_REDEEM: "error", NOTHING_TO_VOID: "nothingToVoid", CONFLICT: "error",
  INVALID_ACTION: "error", INVALID_AMOUNT: "error", MEMBERSHIP_STATIC: "error",
};

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = (await getStaffSession()) ?? (await getOwnerSession());
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  try { await assertCsrf(request.method, request.headers.get("x-csrf-token")); }
  catch { return NextResponse.json({ error: "CSRF" }, { status: 403 }); }
  const rl = await rateLimit(`scan:${session.businessId}:${clientIp(request.headers)}`, 120, 60);
  if (!rl.allowed) return NextResponse.json({ error: "RATE_LIMITED", messageKey: "cooldown" }, { status: 429 });
  const parsed = scanSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });

  let serial = parsed.data.serialNumber;
  if (/^\d{6}$/.test(serial)) {
    const passes = await prisma.pass.findMany({ where: { businessId: session.businessId }, select: { serialNumber: true } });
    const hit = passes.find((x) => shortCodeFor(x.serialNumber) === serial);
    if (hit) serial = hit.serialNumber;
  }
  const result = await recordAction({
    businessId: session.businessId,
    serialNumber: serial,
    action: parsed.data.action,
    amount: parsed.data.amount,
    idempotencyKey: parsed.data.idempotencyKey,
    staffId: session.kind === "staff" ? session.sub : null,
    ip: clientIp(request.headers),
    locationId: parsed.data.locationId ?? null,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error, messageKey: MESSAGE[result.error ?? ""] ?? "error" }, { status: 409 });
  }
  const state = await stateForSerial(session.businessId, serial);
  // Branded, localized receipt — best effort, never blocks the stamp.
  try {
    const pass = await prisma.pass.findFirst({ where: { serialNumber: serial }, include: { customer: true, card: true, business: true } });
    if (pass?.customer?.email && !result.idempotentHit && parsed.data.action !== "VOID") {
      const loc = (parsed.data.locationId ? await prisma.location.findFirst({ where: { id: parsed.data.locationId, businessId: session.businessId } }) : null)?.name ?? "";
      const locale = pass.customer.preferredLocale as Locale;
      await sendReceiptEmail({
        to: pass.customer.email, locale, name: pass.customer.name,
        businessName: pass.business.name, brandColor: pass.business.brandColor,
        action: parsed.data.action, balance: String(state?.stamps ?? state?.points ?? 0),
        when: formatDateTime(new Date(), locale), location: loc,
      });
    }
  } catch (error) { console.error("receipt_failed", String(error)); }
  return NextResponse.json({
    ok: true, idempotentHit: Boolean(result.idempotentHit), transactionId: result.transactionId,
    state: state ? { stamps: state.stamps, points: state.points, redemptions: state.redemptions } : null,
    messageKey: parsed.data.action === "VOID" ? "voided" : result.idempotentHit ? "success" : "success",
    ...result.response,
  });
}
