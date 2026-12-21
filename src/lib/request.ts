import "server-only";

/** Secure cookies only over real HTTPS (Vercel) — keeps local HTTP QA usable. */
export function isSecureRequest(request: Request): boolean {
  return new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
}
