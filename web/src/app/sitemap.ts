import type { MetadataRoute } from "next";
import { SEO_GUIDES, SEO_LAST_MODIFIED } from "@/lib/seo-guides";
import { site } from "@/site.config";

export default function sitemap(): MetadataRoute.Sitemap {
  const og = `${site.url}/opengraph-image`;
  const lastModified = new Date(SEO_LAST_MODIFIED);

  return [
    {
      url: site.url,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
      images: [og],
    },
    {
      url: site.cutawayUrl,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.95,
      images: [og],
    },
    {
      url: site.guidesUrl,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
      images: [og],
    },
    ...SEO_GUIDES.map((g) => ({
      url: `${site.url}/guides/${g.slug}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.85,
      images: [og],
    })),
    {
      url: `${site.url}/llms.txt`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.65,
    },
    {
      url: `${site.url}/llms-full.txt`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.65,
    },
  ];
}
