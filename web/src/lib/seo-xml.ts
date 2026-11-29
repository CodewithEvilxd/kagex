export type XmlSitemapUrl = {
  loc: string;
  lastmod?: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: number;
  image?: { loc: string; title: string; caption?: string };
};

export function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function renderUrlSet(urls: readonly XmlSitemapUrl[]): string {
  const entries = urls
    .map((u) => {
      const lines = [`    <loc>${escapeXml(u.loc)}</loc>`];
      if (u.lastmod) lines.push(`    <lastmod>${escapeXml(u.lastmod)}</lastmod>`);
      if (u.changefreq) lines.push(`    <changefreq>${u.changefreq}</changefreq>`);
      if (u.priority !== undefined) lines.push(`    <priority>${u.priority.toFixed(2)}</priority>`);
      if (u.image) {
        lines.push("    <image:image>");
        lines.push(`      <image:loc>${escapeXml(u.image.loc)}</image:loc>`);
        lines.push(`      <image:title>${escapeXml(u.image.title)}</image:title>`);
        if (u.image.caption) {
          lines.push(`      <image:caption>${escapeXml(u.image.caption)}</image:caption>`);
        }
        lines.push("    </image:image>");
      }
      return `  <url>\n${lines.join("\n")}\n  </url>`;
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    entries,
    "</urlset>",
    "",
  ].join("\n");
}

export function renderSitemapIndex(sitemaps: readonly { loc: string; lastmod: string }[]): string {
  const entries = sitemaps
    .map(
      (s) =>
        `  <sitemap>\n    <loc>${escapeXml(s.loc)}</loc>\n    <lastmod>${escapeXml(s.lastmod)}</lastmod>\n  </sitemap>`,
    )
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries,
    "</sitemapindex>",
    "",
  ].join("\n");
}

export function xmlResponse(xml: string): Response {
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
