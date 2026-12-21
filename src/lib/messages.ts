import type { Locale } from "@/i18n/config";

export interface LocalizedBodies { en?: string; fr?: string; es?: string }

/** Customer's language first, then business default, then English. Never send an empty body. */
export function pickBody(bodies: LocalizedBodies, preferred: Locale, fallback: Locale = "en"): { locale: Locale; body: string } | null {
  const order: Locale[] = [preferred, fallback, "en", "fr", "es"];
  for (const loc of order) {
    const value = bodies[loc];
    if (value && value.trim()) return { locale: loc, body: value.trim() };
  }
  return null;
}

export function localizedBodiesForWallet(bodies: LocalizedBodies, defaultLocale: Locale) {
  const out: Record<string, { header: string; body: string }> = {};
  for (const loc of ["en", "fr", "es"] as Locale[]) {
    const picked = pickBody(bodies, loc, defaultLocale);
    if (picked) out[loc] = { header: "", body: picked.body };
  }
  return out;
}
