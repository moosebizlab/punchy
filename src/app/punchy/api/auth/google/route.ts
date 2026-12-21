import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { absoluteUrl } from "@/lib/urls";

const COOKIE = "punchy_google_state";

export async function GET() {
  const id = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI ?? absoluteUrl("/api/auth/google/callback");
  if (!id || !process.env.GOOGLE_CLIENT_SECRET) return NextResponse.redirect(absoluteUrl("/login?error=googleUnavailable"), 302);
  const state = randomBytes(24).toString("hex");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", id);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");
  const res = NextResponse.redirect(url.toString(), 302);
  res.cookies.set(COOKIE, state, { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 600 });
  return res;
}

export async function verifyState(state: string): Promise<boolean> {
  const store = await cookies();
  return store.get(COOKIE)?.value === state;
}
