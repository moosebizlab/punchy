import { createHmac } from "node:crypto";

/** Stable, human-friendly 6-digit code for a pass (Racha-style counter lookup).
 *  Derived from the serial + app secret, never stored, safe to print on the card. */
export function shortCodeFor(serialNumber: string): string {
  const hex = createHmac("sha256", process.env.PASS_TOKEN_SECRET ?? "dev-only-insecure-pass-secret-change-me")
    .update(`shortcode:${serialNumber}`).digest("hex");
  return String(parseInt(hex.slice(0, 12), 16) % 1_000_000).padStart(6, "0");
}
