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
  const lang = (new URL(request.url).searchParams.get("lang") ?? ctx.business.defaultLocale ?? "es") as Locale;
  const locale: Locale = isLocale(lang) ? lang : defaultLocale;
  const rows = await prisma.transaction.findMany({
    where: { businessId: ctx.business.id }, orderBy: { createdAt: "asc" },
    include: { customer: true, location: true }, take: 100000,
  });
  const headers = await Promise.all(["date", "customer", "email", "action", "amount", "balanceAfter", "location", "staffId", "voided"].map((k) => translate(locale, `export.transactions.${k}`)));
  const csv = toCsv(headers, rows.map((t) => [
    t.createdAt, t.customer.name, t.customer.email, t.type, t.amount, t.balanceAfter,
    t.location?.name ?? "", t.staffId ?? "", t.voidedBy ? "yes" : "no",
  ]));
  await audit({ businessId: ctx.business.id, actorType: "owner", actorId: ctx.session.sub, action: "export.transactions", targetType: "Transaction", targetId: String(rows.length) });
  return new NextResponse(csv, { headers: {
    "content-type": "text/csv; charset=utf-8",
    "content-disposition": `attachment; filename="punchy-transactions-${new Date().toISOString().slice(0, 10)}.csv"`,
    "cache-control": "private, no-store",
  } });
}
