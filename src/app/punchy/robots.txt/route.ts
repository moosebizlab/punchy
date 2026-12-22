import { absoluteUrl } from "@/lib/urls";

/**
 * AI-crawler-aware robots.txt. Default posture: allow AI crawlers, since citations
 * and browsing agents are a discovery channel for this product. Only private
 * application surfaces are disallowed.
 */
export async function GET() {
  const body = `# Punchy — crawler access policy
# AI search / citation crawlers are welcome; this site publishes llms.txt.

User-agent: *
Allow: /
Disallow: /api/
Disallow: /dashboard
Disallow: /onboarding
Disallow: /join/
Disallow: /card/
Disallow: /t/

# AI answer engines and browsing agents (explicit allow)
User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: anthropic-ai
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Applebot-Extended
Allow: /

User-agent: CCBot
Allow: /

# Aggressive scraper (business decision: decline)
User-agent: Bytespider
Disallow: /

Sitemap: ${absoluteUrl("/sitemap.xml")}
`;
  return new Response(body, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
