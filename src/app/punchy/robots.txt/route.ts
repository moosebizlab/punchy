import { absoluteUrl } from "@/lib/urls";

/**
 * AI-crawler-aware robots.txt. Default posture: allow AI crawlers, since citations
 * and browsing agents are a discovery channel for this product. Only private
 * application surfaces are disallowed.
 */
export async function GET() {
  const body = `# Punchy — política de acceso para rastreadores
# Los motores de respuesta e IA son bienvenidos; este sitio publica llms.txt.

User-agent: *
Allow: /
Disallow: /api/
Disallow: /dashboard
Disallow: /onboarding
Disallow: /join/
Disallow: /card/
Disallow: /t/

# Motores de respuesta y agentes de IA (permitidos explícitamente)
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

# Scraper agresivo (decisión de negocio: bloqueado)
User-agent: Bytespider
Disallow: /

Sitemap: ${absoluteUrl("/sitemap.xml")}
`;
  return new Response(body, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
