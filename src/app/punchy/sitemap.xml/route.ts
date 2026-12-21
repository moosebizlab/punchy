import { absoluteUrl, localeUrl } from "@/lib/urls";

export async function GET() {
  const paths = ["/", "/signup", "/login", "/scan", "/legal/privacy", "/legal/terms"];
  const urls = ["en", "fr", "es"].flatMap((locale) =>
    paths.map((path) => {
      const loc = locale === "en" ? absoluteUrl(path) : localeUrl(locale, path);
      return `  <url><loc>${loc}</loc><changefreq>weekly</changefreq><xhtml:link rel="alternate" hreflang="x-default" href="${absoluteUrl(path)}"/></url>`;
    }),
  );
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>`;
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8" } });
}
