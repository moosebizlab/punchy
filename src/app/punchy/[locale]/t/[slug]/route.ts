import { NextResponse } from "next/server";
import { joinUrl } from "@/lib/urls";

/** NFC self-tap tag: a short URL that drops the customer straight onto the join page. */
export async function GET(request: Request, { params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  return NextResponse.redirect(`${joinUrl(slug, locale)}?src=NFC_TAG`, 302);
}
