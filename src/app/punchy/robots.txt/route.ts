import { absoluteUrl } from "@/lib/urls";

export async function GET() {
  return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /dashboard\nSitemap: ${absoluteUrl("/sitemap.xml")}\n`, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
