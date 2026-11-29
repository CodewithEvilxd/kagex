import { SEO_LAST_MODIFIED } from "@/lib/seo-guides";
import { renderSitemapIndex, xmlResponse } from "@/lib/seo-xml";
import { site } from "@/site.config";

export function GET() {
  return xmlResponse(
    renderSitemapIndex([
      { loc: `${site.url}/sitemap-pages.xml`, lastmod: SEO_LAST_MODIFIED },
      { loc: `${site.url}/sitemap-guides.xml`, lastmod: SEO_LAST_MODIFIED },
      { loc: `${site.url}/sitemap-ai.xml`, lastmod: SEO_LAST_MODIFIED },
    ]),
  );
}
