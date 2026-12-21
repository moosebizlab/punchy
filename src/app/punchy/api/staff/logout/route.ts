import { NextResponse } from "next/server";
import { STAFF_COOKIE, cookieOptions } from "@/lib/auth";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(STAFF_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  return res;
}
