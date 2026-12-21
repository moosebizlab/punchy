import { NextResponse } from "next/server";
import { runAutomationCron } from "@/lib/automation-engine";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = request.headers.get("authorization") ?? "";
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? "dev-cron-secret"}`) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  return NextResponse.json(await runAutomationCron());
}
