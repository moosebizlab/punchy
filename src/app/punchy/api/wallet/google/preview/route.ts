import { NextResponse } from "next/server";
import { verifyWebCardKey } from "@/lib/web-card-key";
import { loadPassBuildInput } from "@/lib/wallet";
import { buildGooglePass } from "@/lib/wallet/google";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const serial = url.searchParams.get("serial") ?? "";
  if (!verifyWebCardKey(serial, url.searchParams.get("k"))) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const input = await loadPassBuildInput(serial);
  if (!input) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  return NextResponse.json(buildGooglePass(input).payload);
}
