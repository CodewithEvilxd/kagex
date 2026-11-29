import type { MetadataRoute } from "next";
import { site } from "@/site.config";

// Search engines and AI crawlers are all explicitly welcomed so every bot
// honoring only its own User-agent group can index Kagex pages and guides.
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "anthropic-ai",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "cohere-ai",
  "Meta-ExternalAgent",
  "DuckAssistBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/" },
      { userAgent: AI_CRAWLERS, allow: "/" },
    ],
    sitemap: [`${site.url}/sitemap.xml`, `${site.url}/sitemap-index.xml`],
    host: site.url,
  };
}
