import { SEO_GUIDES } from "@/lib/seo-guides";
import {
  COMPARISON_MATRIX,
  DIAGNOSTIC_QA,
  EXTENDED_SEO_KEYWORDS,
  GLOSSARY_ENTITIES,
  KEY_POINT_PILLARS,
} from "@/lib/seo-keypoints";
import { site } from "@/site.config";

const keyPointsSection = KEY_POINT_PILLARS.map(
  (p) => `### ${p.title} (${p.badge})
Reference: ${site.url}/guides/${p.guideSlug}
${p.points.map((pt, i) => `${i + 1}. ${pt}`).join("\n")}`,
).join("\n\n");

const comparisonSection = COMPARISON_MATRIX.map(
  (c) => `| ${c.dimension} | ${c.kagex} | ${c.docker} | ${c.cloudVm} | ${c.rawHost} |`,
).join("\n");

const glossarySection = GLOSSARY_ENTITIES.map(
  (g) => `- **${g.term}** (${g.category}): ${g.definition} ([Guide](${site.url}/guides/${g.guideSlug}))`,
).join("\n");

const diagnosticsSection = DIAGNOSTIC_QA.map(
  (d) => `### ${d.q}
${d.a}${d.cmd ? `\n\`\`\`bash\n${d.cmd}\n\`\`\`` : ""}`,
).join("\n\n");

const guideDocs = SEO_GUIDES.map(
  (g) => `### ${g.title}
URL: ${site.url}/guides/${g.slug}
Category: ${g.category} (${g.badge})
Summary: ${g.summary}
${g.highlights.map((h) => `- ${h.label}: ${h.value}`).join("\n")}

\`\`\`bash
${g.code}
\`\`\`

${g.sections.map((s) => `**${s.heading}**: ${s.body}`).join("\n\n")}

FAQs:
${g.faqs.map((f) => `- Q: ${f.q}\n  A: ${f.a}`).join("\n")}`,
).join("\n\n---\n\n");

const body = `# ${site.name} — Complete Technical Key Points, Glossary & AI Search Specification

URL: ${site.url}
3D Blueprint: ${site.cutawayUrl}
Key Points & Glossary: ${site.url}/topics
Guides Hub (${SEO_GUIDES.length} guides): ${site.guidesUrl}
Structured JSON Dataset: ${site.url}/ai-data.json
Repository: ${site.repo.url}
Author: ${site.author} (${site.portfolio})
License: MIT ($0 local execution)

> ${site.tagline}

${site.description}

## 80 Verified Engineering Key Points

${keyPointsSection}

---

## Comparison Matrix (Kagex vs Docker vs Cloud VMs vs Raw Host)

| Dimension | Kagex MicroVM | Docker Containers | Cloud VMs (E2B / Modal) | Raw Host Shell |
| --- | --- | --- | --- | --- |
${comparisonSection}

---

## Technical Glossary (${GLOSSARY_ENTITIES.length} Defined Entities)

${glossarySection}

---

## Operational Diagnostics & Troubleshooting Q&A

${diagnosticsSection}

---

## Indexed Technical Topics & Keywords (${EXTENDED_SEO_KEYWORDS.length})

${EXTENDED_SEO_KEYWORDS.join(" · ")}

---

## Detailed Engineering Guides (${SEO_GUIDES.length} Guides)

${guideDocs}
`;

export function GET() {
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
