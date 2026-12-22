import { indexMarkdown } from "@/lib/ai-content";

export async function GET() {
  return new Response(indexMarkdown(), { headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
