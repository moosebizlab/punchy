import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { absoluteUrl, localeUrl } from "@/lib/urls";
import { defaultLocale, intlLocale, locales, type Locale } from "@/i18n/config";
import { PLANS, PLAN_ORDER } from "@/lib/plans";

/**
 * SEO / AEO / GEO single source of truth.
 * Every fact here is verifiable in the product or in the company record; nothing is invented.
 * The Mexican instance overrides this module's constants on its own branch.
 */
export const SITE_NAME = "Punchy";
export const SITE_BYLINE = "por kormexAI";
export const ORG_NAME = "kormexAI";
export const ORG_LEGAL_NAME = "Agencia Chikleh SAS";
export const ORG_URL = "https://kormexai.com";
export const OG_IMAGE = absoluteUrl("/og-image.png");
export const OG_IMAGE_ALT = "Punchy — tarjetas de lealtad digitales para negocios locales";
export const GEO_REGION = "MX-CMX";
export const GEO_PLACENAME = "Ciudad de México, México";
export const GEO_COUNTRY = "MX";

/** Public paths that must never compete with the landing page in search results. */
const NOINDEX = /^\/(dashboard|onboarding|join|card|t)(\/|$)/;

/** Strip the locale prefix and the query string from the middleware's public path. */
export function cleanPublicPath(publicPath: string): string {
  const withoutQuery = publicPath.split("?")[0] || "/";
  const bare = withoutQuery.replace(/^\/(en|fr|es)(?=\/|$)/, "") || "/";
  return bare.startsWith("/") ? bare : `/${bare}`;
}

export function isIndexable(path: string): boolean {
  return !NOINDEX.test(path);
}

/** A locale URL without the trailing slash that Next.js 308-redirects away. */
export function pageUrl(locale: Locale, path: string): string {
  return localeUrl(locale, path).replace(/\/$/, "");
}

export function languageAlternates(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const locale of locales) out[intlLocale[locale]] = pageUrl(locale, path);
  out["x-default"] = pageUrl(defaultLocale, path);
  return out;
}

/** Page titles/descriptions live in the message catalogs under `seo.pages`. */
export const META_KEYS: Record<string, string> = {
  "/signup": "signup",
  "/login": "login",
  "/scan": "scan",
  "/legal/privacy": "privacy",
  "/legal/terms": "terms",
};

export async function buildMetadata(locale: Locale, path: string): Promise<Metadata> {
  const s = await getTranslations({ locale, namespace: "seo" });
  const key = META_KEYS[path];
  const title = key ? s(`pages.${key}.title`) : s("title");
  const description = key ? s(`pages.${key}.description`) : s("description");
  const canonical = pageUrl(locale, path);
  const indexable = isIndexable(path);

  return {
    metadataBase: new URL(absoluteUrl("/")),
    title: key ? { absolute: `${title} · ${SITE_NAME}` } : { default: title, template: `%s · ${SITE_NAME}` },
    description,
    applicationName: SITE_NAME,
    authors: [{ name: ORG_LEGAL_NAME, url: ORG_URL }],
    creator: ORG_LEGAL_NAME,
    publisher: ORG_LEGAL_NAME,
    category: "business",
    keywords: s("keywords").split("|").map((k) => k.trim()),
    alternates: { canonical, languages: languageAlternates(path) },
    robots: indexable
      ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large", "max-video-preview": -1 } }
      : { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url: canonical,
      locale: intlLocale[locale],
      alternateLocale: locales.filter((l) => l !== locale).map((l) => intlLocale[l]),
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: OG_IMAGE_ALT, type: "image/png" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: OG_IMAGE, alt: OG_IMAGE_ALT, width: 1200, height: 630 }],
    },
    icons: {
      icon: [{ url: absoluteUrl("/icon.png"), type: "image/png", sizes: "512x512" }],
      apple: [{ url: absoluteUrl("/apple-icon.png"), type: "image/png", sizes: "180x180" }],
    },
    manifest: absoluteUrl("/manifest.webmanifest"),
    appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
    formatDetection: { telephone: false, email: false, address: false },
    // GEO / Dublin Core signals for engines and agents that still read meta tags.
    other: {
      "geo.region": GEO_REGION,
      "geo.placename": GEO_PLACENAME,
      "geo.country": GEO_COUNTRY,
      "DC.title": title,
      "DC.description": description,
      "DC.language": intlLocale[locale],
      "DC.coverage": GEO_PLACENAME,
      "DC.publisher": ORG_LEGAL_NAME,
    },
  };
}

/** Structured data graph. All facts are drawn from the catalogs and the real plan table. */
export async function jsonLdGraph(locale: Locale, path: string): Promise<Record<string, unknown>[]> {
  const base = absoluteUrl("/");
  const canonical = pageUrl(locale, path);
  const s = await getTranslations({ locale, namespace: "seo" });
  const faq = await getTranslations({ locale, namespace: "landing.faq" });

  const graph: Record<string, unknown>[] = [
    {
      "@type": "Organization",
      "@id": `${base}#organization`,
      name: ORG_NAME,
      legalName: ORG_LEGAL_NAME,
      url: ORG_URL,
      logo: { "@type": "ImageObject", url: OG_IMAGE, width: 1200, height: 630 },
      address: {
        "@type": "PostalAddress",
        streetAddress: "Anaxágoras 29",
        addressLocality: "Ciudad de México",
        addressRegion: "CDMX",
        postalCode: "03000",
        addressCountry: GEO_COUNTRY,
      },
      areaServed: { "@type": "Country", name: "México" },
      knowsAbout: ["Tarjetas de lealtad digitales", "Google Wallet", "Códigos QR", "Fidelización de clientes"],
    },
    {
      "@type": "WebSite",
      "@id": `${base}#website`,
      url: base,
      name: SITE_NAME,
      publisher: { "@id": `${base}#organization` },
      inLanguage: locales.map((l) => intlLocale[l]),
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${base}#application`,
      name: SITE_NAME,
      applicationCategory: "BusinessApplication",
      applicationSubCategory: "Loyalty program",
      operatingSystem: "Web browser",
      description: s("description"),
      url: canonical,
      image: OG_IMAGE,
      publisher: { "@id": `${base}#organization` },
      offers: PLAN_ORDER.filter((p) => p !== "ELITE").map((p) => ({
        "@type": "Offer",
        name: { STARTER: "Inicio", GROWTH: "Crecimiento", PRO: "Pro", ELITE: "Élite" }[p],
        price: PLANS[p].monthlyMxn.toFixed(2),
        priceCurrency: "MXN",
        priceSpecification: { "@type": "UnitPriceSpecification", price: PLANS[p].monthlyMxn.toFixed(2), priceCurrency: "MXN", unitCode: "MON", billingDuration: 1 },
        url: pageUrl(locale, "/#pricing"),
        availability: "https://schema.org/InStock",
      })),
      featureList: ["Pases de Google Wallet", "Lector QR para el equipo", "Tarjetas de sellos y puntos", "Analítica de clientes", "Campañas automáticas"],
    },
    { "@type": "WebPage", "@id": `${canonical}#webpage`, url: canonical, name: s("title"), isPartOf: { "@id": `${base}#website` }, inLanguage: intlLocale[locale] },
  ];

  // Answer-engine content: the visible FAQ is the schema, never a hidden duplicate.
  if (path === "/") {
    graph.push({
      "@type": "FAQPage",
      "@id": `${canonical}#faq`,
      mainEntity: [1, 2, 3, 4, 5, 6].map((n) => ({
        "@type": "Question",
        name: faq(`q${n}`),
        acceptedAnswer: { "@type": "Answer", text: faq(`a${n}`) },
      })),
    });
  } else if (isIndexable(path)) {
    const key = META_KEYS[path];
    graph.push({
      "@type": "BreadcrumbList",
      "@id": `${canonical}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: s("breadcrumbHome"), item: pageUrl(locale, "/") },
        { "@type": "ListItem", position: 2, name: key ? s(`pages.${key}.title`) : s("title"), item: canonical },
      ],
    });
  }
  return graph;
}

export function jsonLdScript(graph: Record<string, unknown>[]) {
  return { __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }) };
}
