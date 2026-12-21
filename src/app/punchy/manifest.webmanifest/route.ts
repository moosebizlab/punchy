import { absoluteUrl } from "@/lib/urls";

export async function GET() {
  return Response.json({
    name: "Punchy Staff Scanner", short_name: "Punchy Scan",
    start_url: absoluteUrl("/scan"), scope: absoluteUrl("/"), display: "standalone",
    background_color: "#FFF9F2", theme_color: "#FF3D7F", lang: "en",
    icons: [], description: "Scan customer loyalty cards to reward visits.",
  }, { headers: { "content-type": "application/manifest+json" } });
}
