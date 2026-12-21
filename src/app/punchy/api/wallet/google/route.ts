import { NextResponse } from "next/server";
import { verifyWebCardKey } from "@/lib/web-card-key";
import { googleSaveUrl, issuePass } from "@/lib/wallet";
import { prisma } from "@/lib/db";

/** "Add to Google Wallet" — issues the GOOGLE pass then redirects to the signed save link. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const serial = url.searchParams.get("serial") ?? "";
  if (!verifyWebCardKey(serial, url.searchParams.get("k"))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const webPass = await prisma.pass.findUnique({ where: { serialNumber: serial } });
  if (!webPass) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  await issuePass({ businessId: webPass.businessId, customerId: webPass.customerId, cardId: webPass.cardId, walletType: "GOOGLE" });
  const saveUrl = await googleSaveUrl(serial);
  if (!saveUrl) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  return NextResponse.redirect(saveUrl, 302);
}
