import { intlLocale, locales, defaultLocale } from "@/i18n/config";
import { pageUrl } from "@/lib/seo";

/** One <url> per locale per public path, with a complete reciprocal hreflang set. */
export async function GET() {
  const paths = ["/", "/signup", "/login", "/scan", "/legal/privacy", "/legal/terms"];
  const alternates = (path: string) => [
    ...locales.map((locale) => `    <xhtml:link rel="alternate" hreflang="${intlLocale[locale]}" href="${pageUrl(locale, path)}"/>`),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl(defaultLocale, path)}"/>`,
  ].join("\n");
  const urls = locales.flatMap((locale) =>
    paths.map((path) => [
      `  <url>`,
      `    <loc>${pageUrl(locale, path)}</loc>`,
      `    <changefreq>weekly</changefreq>`,
      alternates(path),
      `  </url>`,
    ].join("\n")),
  );
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>`;
  return new Response(xml, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
