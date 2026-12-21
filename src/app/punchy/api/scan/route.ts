import { NextResponse } from "next/server";
import { getStaffSession, getOwnerSession } from "@/lib/auth";
import { assertCsrf } from "@/lib/csrf";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { scanSchema } from "@/lib/validation";
import { recordAction, stateForSerial } from "@/lib/rewards-db";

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

  const result = await recordAction({
    businessId: session.businessId,
    serialNumber: parsed.data.serialNumber,
    action: parsed.data.action,
    amount: parsed.data.amount,
    idempotencyKey: parsed.data.idempotencyKey,
    staffId: session.kind === "staff" ? session.sub : null,
    ip: clientIp(request.headers),
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error, messageKey: MESSAGE[result.error ?? ""] ?? "error" }, { status: 409 });
  }
  const state = await stateForSerial(session.businessId, parsed.data.serialNumber);
  return NextResponse.json({
    ok: true, idempotentHit: Boolean(result.idempotentHit), transactionId: result.transactionId,
    state: state ? { stamps: state.stamps, points: state.points, redemptions: state.redemptions } : null,
    messageKey: parsed.data.action === "VOID" ? "voided" : result.idempotentHit ? "success" : "success",
    ...result.response,
  });
}
