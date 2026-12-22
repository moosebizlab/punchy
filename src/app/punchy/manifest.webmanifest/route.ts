import { absoluteUrl } from "@/lib/urls";
import { SITE_NAME } from "@/lib/seo";

export async function GET() {
  return Response.json({
    id: "/",
    name: `${SITE_NAME} Staff Scanner`,
    short_name: "Punchy Scan",
    description: "Scan customer loyalty cards to reward visits.",
    start_url: absoluteUrl("/scan"),
    scope: absoluteUrl("/"),
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#FFF9F2",
    theme_color: "#FF3D7F",
    lang: "en-CA",
    dir: "ltr",
    categories: ["business", "productivity", "utilities"],
    icons: [
      { src: absoluteUrl("/icon.png"), sizes: "512x512", type: "image/png", purpose: "any" },
      { src: absoluteUrl("/apple-icon.png"), sizes: "180x180", type: "image/png", purpose: "maskable" },
    ],
  }, { headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=3600" } });
}
