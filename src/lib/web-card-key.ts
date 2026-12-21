import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/** Deterministic, signed key for the web fallback card (never stored, never the pass auth token). */
export function webCardKey(serialNumber: string): string {
  return createHmac("sha256", process.env.PASS_TOKEN_SECRET ?? "dev-only-insecure-pass-secret-change-me")
    .update(`webcard:${serialNumber}`).digest("hex");
}

export function verifyWebCardKey(serialNumber: string, key: string | null | undefined): boolean {
  if (!key) return false;
  const a = Buffer.from(key);
  const b = Buffer.from(webCardKey(serialNumber));
  return a.length === b.length && timingSafeEqual(a, b);
}
