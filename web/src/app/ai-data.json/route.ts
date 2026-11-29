import { SEO_GUIDES, SEO_LAST_MODIFIED, SEO_TOPIC_CLUSTERS } from "@/lib/seo-guides";
import {
  COMPARISON_MATRIX,
  DIAGNOSTIC_QA,
  EXTENDED_SEO_KEYWORDS,
  GLOSSARY_ENTITIES,
  KEY_POINT_PILLARS,
} from "@/lib/seo-keypoints";
import { site } from "@/site.config";

const payload = JSON.stringify(
  {
    name: site.name,
    url: site.url,
    cutawayUrl: site.cutawayUrl,
    guidesUrl: site.guidesUrl,
    topicsUrl: `${site.url}/topics`,
    repository: site.repo.url,
    author: site.author,
    portfolio: site.portfolio,
    license: "MIT",
    costUsd: 0,
    updatedAt: SEO_LAST_MODIFIED,
    tagline: site.tagline,
    description: site.description,
    install: site.install,
    keywords: EXTENDED_SEO_KEYWORDS,
    keyPointPillars: KEY_POINT_PILLARS,
    glossary: GLOSSARY_ENTITIES,
    comparisons: COMPARISON_MATRIX,
    diagnostics: DIAGNOSTIC_QA,
    topicClusters: SEO_TOPIC_CLUSTERS,
    guides: SEO_GUIDES,
  },
  null,
  2,
);

export function GET() {
  return new Response(payload, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
