import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { buildPosterPdf } from "@/lib/poster";
import { isLocale, type Locale } from "@/i18n/config";

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const raw = new URL(request.url).searchParams.get("lang") ?? "es";
  const locale: Locale = isLocale(raw) ? raw : "es";
  const card = await prisma.card.findFirst({ where: { slug }, include: { business: true } });
  if (!card) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const pdf = await buildPosterPdf({ slug, businessName: card.business.name, locale });
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="punchy-${slug}-${locale}.pdf"` },
  });
}
