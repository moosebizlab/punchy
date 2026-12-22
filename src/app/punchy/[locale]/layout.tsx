import type { Metadata } from "next";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { getMessages, intlLocale, locales, defaultLocale, type Locale } from "@/i18n/config";
import { absoluteUrl, localeUrl } from "@/lib/urls";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { MotionLayer } from "@/components/MotionLayer";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(absoluteUrl("/")),
  title: { default: "Punchy — digital loyalty cards", template: "%s · Punchy" },
  description: "Digital loyalty cards for local businesses. No app. No hassle.",
  alternates: {
    canonical: absoluteUrl("/"),
    languages: {
      "en-CA": absoluteUrl("/"),
      "fr-CA": localeUrl("fr", "/"),
      "es-419": localeUrl("es", "/"),
      "x-default": absoluteUrl("/"),
    },
  },
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!hasLocale(locales, raw)) notFound();
  const locale = raw as Locale;
  const h = await headers();
  const publicPath = h.get("x-punchy-public-path") ?? "/";
  // QR-scanned customer flows get ONLY the card information: no nav, no footer.
  const bare = /^\/(join|card)\//.test(publicPath);
  const messages = await getMessages(locale);

  return (
    <html lang={intlLocale[locale]}>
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