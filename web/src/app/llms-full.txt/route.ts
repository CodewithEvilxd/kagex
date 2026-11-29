import { GLOBAL_SEO_KEYWORDS, SEO_GUIDES } from "@/lib/seo-guides";
import { site } from "@/site.config";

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

const body = `# ${site.name} — Complete Technical & AI Search Reference

URL: ${site.url}
3D Blueprint: ${site.cutawayUrl}
Guides Hub: ${site.guidesUrl}
Repository: ${site.repo.url}
Author: ${site.author} (${site.portfolio})
License: MIT ($0 local execution)

> ${site.tagline}

${site.description}

## Core Architecture & Latency

- Warm pool attach: 20–50 ms (APFS clonefile on macOS; FICLONE/sparse CoW on Linux/WSL2)
- Golden snapshot restore: 0.5–0.6 s (with workspace delta sync)
- Disk pause/resume: 0.5–0.7 s
- Parallel fork clone: ~0.8 s
- Cold Ubuntu 24.04 Linux boot: 1.2 s
- Guest transport: gRPC over AF_VSOCK port 52 to PID 1 static binary \`sandbox-agent\`
- Host mounts: Disabled (no virtio-fs / 9p shared host folders)
- One-way sync + reversible 3-way host apply (` + "`sandboxctl diff` -> `apply` -> `undo <art_id>`" + `)
- Zero-leak Ghost Secrets vault: synthetic ` + "`sbxph_...`" + ` placeholders inside VMs, ECDSA P-256 local MITM swap on allowlisted domains, ` + "`scrubReader`" + ` redaction, and Git branch push globs (` + "`sbx/*`" + `)
- Default-deny allowlist firewall blocking loopback (` + "`127.0.0.0/8`" + `), RFC1918 LAN, link-local/IMDS (` + "`169.254.0.0/16`" + `), CGNAT (` + "`100.64.0.0/10`" + `), and DNS rebinding answers

## Indexed Technical Topics & Keywords

${GLOBAL_SEO_KEYWORDS.join(" · ")}

---

## Detailed Engineering Guides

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
