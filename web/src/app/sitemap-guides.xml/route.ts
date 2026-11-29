import { SEO_GUIDES, SEO_LAST_MODIFIED } from "@/lib/seo-guides";
import { renderUrlSet, xmlResponse } from "@/lib/seo-xml";
import { site } from "@/site.config";

export function GET() {
  const og = `${site.url}/opengraph-image`;
  return xmlResponse(
    renderUrlSet(
      SEO_GUIDES.map((g) => ({
        loc: `${site.url}/guides/${g.slug}`,
        lastmod: SEO_LAST_MODIFIED,
        changefreq: "monthly",
        priority: g.category === "Agent Integrations" || g.category === "Security & Zero-Trust" ? 0.9 : 0.85,
        image: { loc: og, title: g.title, caption: g.description },
      })),
    ),
  );
}
