import "server-only";
import { headers, cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { CSRF_COOKIE, cookieOptions } from "./auth";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function newCsrfToken(): string {
  return randomBytes(24).toString("hex");
}

/** Origin check + double-submit token. Called on every state-changing API route. */
export async function assertCsrf(method: string, submittedToken?: string | null): Promise<void> {
  if (SAFE_METHODS.has(method.toUpperCase())) return;
  const h = await headers();
  const origin = h.get("origin");
  const expectedOrigin = (process.env.PUBLIC_BASE_URL ?? "https://punchy.kormexai.com").replace(/\/$/, "");
  const devOrigins = process.env.NODE_ENV === "production"
    ? []
    : ["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:3001"];
  if (origin && new URL(origin).origin !== expectedOrigin && !devOrigins.includes(new URL(origin).origin)) {
    throw new Error("CSRF_ORIGIN_MISMATCH");
  }
  const cookieToken = (await cookies()).get(CSRF_COOKIE)?.value;
  if (!cookieToken || !submittedToken || cookieToken !== submittedToken) {
    throw new Error("CSRF_TOKEN_MISMATCH");
  }
}

export function csrfCookieOptions() {
  return { ...cookieOptions(), httpOnly: false };
}
