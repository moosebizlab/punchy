import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth";
import { dashboardContext } from "@/lib/dashboard";
import { canExport } from "@/lib/capabilities";
import { prisma } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import { translate } from "@/lib/i18n-server";
import { audit } from "@/lib/audit";
import { defaultLocale, isLocale, type Locale } from "@/i18n/config";

export const runtime = "nodejs";

async function gate() {
  try { await requireOwner(); } catch { return null; }
  return dashboardContext();
}

export async function GET(request: Request) {
  const ctx = await gate();
  if (!ctx) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (!canExport(ctx.ent)) return NextResponse.json({ error: "UPGRADE_REQUIRED" }, { status: 403 });
  const lang = (new URL(request.url).searchParams.get("lang") ?? ctx.business.defaultLocale ?? "en") as Locale;
  const locale: Locale = isLocale(lang) ? lang : defaultLocale;
  const rows = await prisma.customer.findMany({ where: { businessId: ctx.business.id }, orderBy: { createdAt: "asc" } });
  const headers = await Promise.all(["name", "email", "phone", "birthday", "locale", "consent", "consentAt", "createdAt"].map((k) => translate(locale, `export.customers.${k}`)));
  const csv = toCsv(headers, rows.map((c) => [
    c.name, c.email, c.phone, c.birthday, c.preferredLocale, c.marketingConsent ? "yes" : "no", c.consentTimestamp, c.createdAt,
  ]));
  await audit({ businessId: ctx.business.id, actorType: "owner", actorId: ctx.session.sub, action: "export.customers", targetType: "Customer", targetId: String(rows.length) });
  return new NextResponse(csv, { headers: {
    "content-type": "text/csv; charset=utf-8",
    "content-disposition": `attachment; filename="punchy-customers-${new Date().toISOString().slice(0, 10)}.csv"`,
    "cache-control": "private, no-store",
  } });
}
