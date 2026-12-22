import "server-only";
import { PUBLIC_BASE_URL } from "@/lib/urls";
import { cookies, headers } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { prisma } from "./db";
import { logger } from "./logger";

export const OWNER_COOKIE = "punchy_owner_session";
export const STAFF_COOKIE = "punchy_staff_session";
export const CSRF_COOKIE = "punchy_csrf";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function key(secret: string): Uint8Array {
  return createHash("sha256").update(secret).digest();
}

function secret(): Uint8Array {
  return key(process.env.SESSION_SECRET ?? "dev-only-insecure-session-secret-change-me");
}

export interface SessionPayload {
  sub: string;       // user id or staff id
  businessId: string;
  kind: "owner" | "staff";
  locale?: string;
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer(new URL(PUBLIC_BASE_URL).host)
    .setAudience("punchy")
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secret());
}

export async function verifySession(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { issuer: new URL(PUBLIC_BASE_URL).host, audience: "punchy" });
    if (typeof payload.sub !== "string" || typeof payload.businessId !== "string") return null;
    return {
      sub: payload.sub,
      businessId: payload.businessId,
      kind: payload.kind === "staff" ? "staff" : "owner",
      locale: typeof payload.locale === "string" ? payload.locale : undefined,
    };
  } catch {
    return null;
  }
}

/** Host-only cookies: no `domain` attribute, so sibling hosts never see them. */
export function cookieOptions(maxAge = SESSION_TTL_SECONDS, secure = process.env.NODE_ENV === "production") {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure,
    path: "/" as const,
    maxAge,
  };
}

export async function getOwnerSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifySession(store.get(OWNER_COOKIE)?.value);
}

export async function getStaffSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifySession(store.get(STAFF_COOKIE)?.value);
}

export async function requireOwner(): Promise<SessionPayload> {
  const session = await getOwnerSession();
  if (!session || session.kind !== "owner") throw new Error("UNAUTHORIZED");
  return session;
}

export async function requireStaff(): Promise<SessionPayload> {
  const session = await getStaffSession();
  if (!session || session.kind !== "staff") throw new Error("UNAUTHORIZED");
  return session;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function checkPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function hashPin(pin: string): Promise<string> {
  return bcrypt.hash(pin, 10);
}

export async function checkPin(pin: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pin, hash);
}

/**
 * Signed pass auth token: deterministic HMAC of the serial, so an updated pass
 * can be rebuilt with the SAME authenticationToken Apple registered (Apple
 * requires it to be stable). Only the hash is stored in the database.
 */
export function createPassAuthToken(serialNumber: string): string {
  return createHmac("sha256", process.env.PASS_TOKEN_SECRET ?? "dev-only-insecure-pass-secret-change-me")
    .update(`pass:${serialNumber}`).digest("hex");
}

export function passTokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function verifyPassAuthToken(serialNumber: string, token: string, expectedHash: string): boolean {
  const a = Buffer.from(token);
  const b = Buffer.from(createPassAuthToken(serialNumber));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  return timingSafeEqual(Buffer.from(passTokenHash(token)), Buffer.from(expectedHash));
}

/** Extracts ApplePass authorization header value. */
export async function applePassAuthHeader(): Promise<string | null> {
  const h = await headers();
  const value = h.get("authorization") ?? "";
  const match = /^ApplePass\s+(.+)$/i.exec(value);
  return match ? match[1] : null;
}
