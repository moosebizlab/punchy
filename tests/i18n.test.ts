import { describe, it, expect } from "vitest";
import { localeFromAcceptLanguage, intlLocale, stripeLocale, isLocale, locales } from "../src/i18n/config";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

describe("locale negotiation", () => {
  it("honours quality-ranked Accept-Language", () => {
    expect(localeFromAcceptLanguage("fr-CA,fr;q=0.9,en;q=0.8")).toBe("fr");
    expect(localeFromAcceptLanguage("es-419,es;q=0.9,en;q=0.8")).toBe("en");
    expect(localeFromAcceptLanguage("en-US,en;q=0.9,fr;q=0.7")).toBe("en");
  });
  it("falls back to English", () => {
    expect(localeFromAcceptLanguage(null)).toBe("en");
    expect(localeFromAcceptLanguage("de-DE,de;q=0.9")).toBe("en");
  });
  it("uses Canadian French + correct Stripe locales", () => {
    expect(intlLocale.fr).toBe("fr-CA");
    expect(stripeLocale).toEqual({ en: "en", fr: "fr" });
    expect(locales.every(isLocale)).toBe(true);
  });
});

function flatten(obj: unknown, prefix = "", out: string[] = []): string[] {
  if (!obj || typeof obj !== "object") return out;
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") flatten(v, path, out); else out.push(path);
  }
  return out;
}

describe("message catalogs", () => {
  const keys = flatten(en).sort();
  it("has identical, non-empty keys in fr", () => {
    for (const catalog of [fr]) {
      expect(flatten(catalog).sort()).toEqual(keys);
      for (const value of Object.values(flatten(catalog))) expect(value.length).toBeGreaterThan(0);
    }
  });
  it("actually translates French (no English copy-paste)", () => {
    expect(fr.landing.hero.headline).not.toBe(en.landing.hero.headline);
    expect(fr.join.consent).not.toBe(en.join.consent);
  });
});
