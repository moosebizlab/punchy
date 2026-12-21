import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { assertCsrf } from "@/lib/csrf";
import { checkPin, signSession, STAFF_COOKIE, cookieOptions } from "@/lib/auth";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { staffLoginSchema } from "@/lib/validation";
import { z } from "zod";
import { isSecureRequest } from "@/lib/request";

const schema = staffLoginSchema.extend({ businessSlug: z.string().min(1).max(100) });

export async function POST(request: Request) {
  const rl = await rateLimit(`staff-login:${clientIp(request.headers)}`, 20, 600);
  if (!rl.allowed) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  try { await assertCsrf(request.method, request.headers.get("x-csrf-token")); }
  catch { return NextResponse.json({ error: "CSRF" }, { status: 403 }); }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
  const business = await prisma.business.findUnique({ where: { slug: parsed.data.businessSlug }, include: { staff: true } });
  if (!business) return NextResponse.json({ error: "INVALID_PIN" }, { status: 401 });
  for (const member of business.staff) {
    if (member.active && member.pinHash && await checkPin(parsed.data.pin, member.pinHash)) {
      const token = await signSession({ sub: member.id, businessId: business.id, kind: "staff", locale: business.defaultLocale });
      const res = NextResponse.json({ ok: true });
      res.cookies.set(STAFF_COOKIE, token, cookieOptions(undefined, isSecureRequest(request))); // host-only
      return res;
    }
  }
  return NextResponse.json({ error: "INVALID_PIN" }, { status: 401 });
}
