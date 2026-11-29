import { SEO_LAST_MODIFIED } from "@/lib/seo-guides";
import { renderUrlSet, xmlResponse } from "@/lib/seo-xml";
import { site } from "@/site.config";

export function GET() {
  return xmlResponse(
    renderUrlSet([
      { loc: `${site.url}/llms.txt`, lastmod: SEO_LAST_MODIFIED, changefreq: "weekly", priority: 0.85 },
      { loc: `${site.url}/llms-full.txt`, lastmod: SEO_LAST_MODIFIED, changefreq: "weekly", priority: 0.85 },
      { loc: `${site.url}/ai-data.json`, lastmod: SEO_LAST_MODIFIED, changefreq: "weekly", priority: 0.85 },
      { loc: `${site.url}/manifest.webmanifest`, lastmod: SEO_LAST_MODIFIED, changefreq: "monthly", priority: 0.4 },
    ]),
  );
}
