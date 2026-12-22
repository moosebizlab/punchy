import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { getMessages, intlLocale, locales, defaultLocale, type Locale } from "@/i18n/config";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { MotionLayer } from "@/components/MotionLayer";
import { buildMetadata, cleanPublicPath, jsonLdGraph, jsonLdScript } from "@/lib/seo";
import "./globals.css";

export const viewport: Viewport = { themeColor: "#081226", colorScheme: "dark" };

export async function generateMetadata(): Promise<Metadata> {
  const h = await headers();
  const publicPath = h.get("x-punchy-public-path") ?? "/";
  const rawLocale = h.get("x-punchy-locale");
  const locale: Locale = hasLocale(locales, rawLocale) ? rawLocale : defaultLocale;
  return buildMetadata(locale, cleanPublicPath(publicPath));
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!hasLocale(locales, raw)) notFound();
  const locale = raw as Locale;
  const h = await headers();
  const publicPath = h.get("x-punchy-public-path") ?? "/";
  const path = cleanPublicPath(publicPath);
  // QR-scanned customer flows get ONLY the card information: no nav, no footer.
  const bare = /^\/(join|card)\//.test(publicPath);
  const messages = await getMessages(locale);
  const graph = await jsonLdGraph(locale, path);

  return (
    <html lang={intlLocale[locale]}>
      <head>
        <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(graph)} />
      </head>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <MotionLayer />
          {(bare || publicPath.startsWith("/dashboard")) ? <main id="main" className="bare-flow">{children}</main> : <>
            <SiteHeader locale={locale} publicPath={publicPath} />
            <main id="main">{children}</main>
            <SiteFooter locale={locale} publicPath={publicPath} />
          </>}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
