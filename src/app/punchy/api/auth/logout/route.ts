import { NextResponse } from "next/server";
import { OWNER_COOKIE, cookieOptions } from "@/lib/auth";
import { absoluteUrl } from "@/lib/urls";

export async function POST(request: Request) {
  const res = NextResponse.redirect(absoluteUrl("/"), 303);
  res.cookies.set(OWNER_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  return res;
}
