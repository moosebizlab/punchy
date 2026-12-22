import type { AbstractIntlMessages } from "next-intl";

/** The single source of truth for languages. Everything else imports `locales`. */
export const locales = ["en", "fr"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

/** French is Canadian French. */
export const intlLocale: Record<Locale, string> = {
  en: "en-CA",
  fr: "fr-CA",
};

export const localeLabels: Record<Locale, string> = {
  en: "English",
  fr: "Français",
};

/** Stripe Checkout / Customer Portal locale values. */
export const stripeLocale: Record<Locale, "en" | "fr"> = {
  en: "en",
  fr: "fr",
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

/** Static loaders keep the catalogs in the server bundle (no runtime fs). */
const loaders: Record<Locale, () => Promise<{ default: AbstractIntlMessages }>> = {
  en: () => import("../../messages/en.json"),
  fr: () => import("../../messages/fr.json"),
};

export async function getMessages(locale: Locale): Promise<AbstractIntlMessages> {
  return (await loaders[locale]()).default;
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
    for (const locale of locales) {
      if (tag === locale || tag.startsWith(`${locale}-`)) return locale;
    }
  }
  return defaultLocale;
}

export function localePath(locale: Locale, path: string): string {
  const clean = path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  return locale === defaultLocale ? clean || "/" : `/${locale}${clean}`;
}
