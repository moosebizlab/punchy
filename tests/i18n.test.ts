import { describe, it, expect } from "vitest";
import { localeFromAcceptLanguage, intlLocale, stripeLocale, isLocale, locales, defaultLocale } from "../src/i18n/config";
import es from "../messages/es.json";

describe("locale negotiation", () => {
  it("is Spanish-only (es-MX)", () => {
    expect(locales).toEqual(["es"]);
    expect(defaultLocale).toBe("es");
    expect(intlLocale.es).toBe("es-MX");
    expect(stripeLocale).toEqual({ es: "es" });
    expect(locales.every(isLocale)).toBe(true);
  });
  it("always resolves to Spanish, however the browser asks", () => {
    expect(localeFromAcceptLanguage("es-MX,es;q=0.9,en;q=0.8")).toBe("es");
    expect(localeFromAcceptLanguage("en-US,en;q=0.9,fr;q=0.7")).toBe("es");
    expect(localeFromAcceptLanguage(null)).toBe("es");
    expect(localeFromAcceptLanguage("de-DE,de;q=0.9")).toBe("es");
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

describe("message catalog", () => {
  it("has non-empty values everywhere", () => {
    expect(flatten(es).length).toBeGreaterThan(500);
    for (const value of Object.values(flatten(es))) expect(value.length).toBeGreaterThan(0);
  });
  it("carries the SEO namespace and Mexican legal wording", () => {
    expect(es.seo.title).toContain("Punchy");
    expect(es.legal.terms2).toContain("pesos mexicanos");
    expect(es.legal.terms1).toContain("Agencia Chikleh SAS");
  });
});
