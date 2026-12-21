import type { AbstractIntlMessages } from "next-intl";

export const locales = ["en", "fr", "es"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

/** French is Canadian French; Spanish is neutral Latin American Spanish. */
export const intlLocale: Record<Locale, string> = {
  en: "en-CA",
  fr: "fr-CA",
  es: "es-419",
};

export const localeLabels: Record<Locale, string> = {
  en: "English",
  fr: "Français",
  es: "Español",
};

/** Stripe Checkout / Customer Portal locale values. */
export const stripeLocale: Record<Locale, "en" | "fr" | "es"> = {
  en: "en",
  fr: "fr",
  es: "es",
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

export async function getMessages(locale: Locale): Promise<AbstractIntlMessages> {
  // Static imports keep all three catalogs in the server bundle (no runtime fs).
  switch (locale) {
    case "fr":
      return (await import("../../messages/fr.json")).default;
    case "es":
      return (await import("../../messages/es.json")).default;
    default:
      return (await import("../../messages/en.json")).default;
  }
}

/** Best match from an Accept-Language header. Deterministic, no dependencies. */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale {
  if (!header) return defaultLocale;
  const ranked = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      const quality = q ? Number(q.trim().slice(2)) : 1;
      return { tag: tag.toLowerCase(), quality: Number.isFinite(quality) ? quality : 0 };
    })
    .filter((entry) => entry.quality > 0)
    .sort((a, b) => b.quality - a.quality);
  for (const { tag } of ranked) {
    if (tag === "fr" || tag.startsWith("fr-")) return "fr";
    if (tag === "es" || tag.startsWith("es-")) return "es";
    if (tag === "en" || tag.startsWith("en-")) return "en";
  }
  return defaultLocale;
}

export function localePath(locale: Locale, path: string): string {
  const clean = path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  return locale === defaultLocale ? clean || "/" : `/${locale}${clean}`;
}
