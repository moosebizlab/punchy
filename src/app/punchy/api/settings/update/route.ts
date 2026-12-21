import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth";
import { assertCsrf } from "@/lib/csrf";
import { prisma } from "@/lib/db";
import { localeSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { absoluteUrl } from "@/lib/urls";
import { isSecureRequest } from "@/lib/request";

export async function POST(request: Request) {
  let session;
  try { session = await requireOwner(); } catch { return NextResponse.redirect(absoluteUrl("/login"), 303); }
  const form = await request.formData();
  try { await assertCsrf(request.method, form.get("csrf")?.toString()); }
  catch { return NextResponse.json({ error: "CSRF" }, { status: 403 }); }
  const parsed = localeSchema.safeParse(form.get("locale"));
  if (!parsed.success) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
  await prisma.user.update({ where: { id: session.sub }, data: { locale: parsed.data } });
  await prisma.business.update({ where: { id: session.businessId }, data: { defaultLocale: parsed.data } });
  await audit({ businessId: session.businessId, actorType: "owner", actorId: session.sub, action: "settings.locale", targetType: "Business", targetId: session.businessId });
  const res = NextResponse.redirect(absoluteUrl(parsed.data === "en" ? "/dashboard/settings?saved=1" : `/${parsed.data}/dashboard/settings?saved=1`), 303);
  res.cookies.set("punchy_locale", parsed.data, { path: "/", sameSite: "lax", secure: isSecureRequest(request), maxAge: 31536000 });
  return res;
}
