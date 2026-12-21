import { NextResponse } from "next/server";
import { verifyWebCardKey } from "@/lib/web-card-key";
import { buildPassFor, issuePass } from "@/lib/wallet";
import { prisma } from "@/lib/db";
import { walletAvailability } from "@/lib/wallet/availability";

/** Apple .pkpass (or a clearly-marked mock preview until certificates are provisioned). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const serial = url.searchParams.get("serial") ?? "";
  const wallet = url.searchParams.get("wallet") === "APPLE" ? "APPLE" : "GOOGLE";
  if (wallet === "APPLE" && !walletAvailability().apple) {
    return NextResponse.json({ error: "APPLE_WALLET_COMING_SOON" }, { status: 503 });
  }
  if (!verifyWebCardKey(serial, url.searchParams.get("k"))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const webPass = await prisma.pass.findUnique({ where: { serialNumber: serial } });
  if (!webPass) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  // Ensure a pass row of the requested wallet type exists for this customer/card.
  const issued = await issuePass({ businessId: webPass.businessId, customerId: webPass.customerId, cardId: webPass.cardId, walletType: wallet });
  const built = await buildPassFor(issued.serialNumber, wallet, issued.authToken);
  if (!built) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  return new NextResponse(new Uint8Array(built.body), {
    headers: {
      "content-type": built.contentType,
      "content-disposition": `attachment; filename="${built.filename}"`,
      "x-punchy-installable-pass": String(built.installable),
    },
  });
}