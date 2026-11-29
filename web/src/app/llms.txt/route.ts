import { SEO_GUIDES } from "@/lib/seo-guides";
import { site } from "@/site.config";

// Concise index for AI agents & LLM search engines (https://llmstxt.org).
const guideLinks = SEO_GUIDES.map((g) => `- [${g.title}](${site.url}/guides/${g.slug}): ${g.description}`).join("\n");

const body = `# ${site.name}

> ${site.tagline}

${site.description}

Every coding prompt runs inside an isolated Ubuntu 24.04 microVM backed by Apple Virtualization.framework (macOS 14+
Apple Silicon) or Firecracker KVM (native Linux hosts and Windows 10/11 via WSL2). Workspace changes remain sandboxed
until inspected with diff and applied with automatic backups and instant undo, egress traffic passes an allowlist
firewall, and stored credentials are swapped on the host so secrets never enter guest RAM. MIT licensed, $0 cost.

## Quick Install

### macOS (Apple Silicon)
\`\`\`bash
${site.install.macos.join("\n")}
\`\`\`

### Windows 10/11 (PowerShell, non-admin WSL2 KVM)
\`\`\`powershell
${site.install.windows.join("\n")}
\`\`\`

### Linux (KVM)
\`\`\`bash
${site.install.linux.join("\n")}
\`\`\`

## Connect an Agent (MCP)

\`\`\`bash
${site.install.mcp.antigravity}
${site.install.mcp.cursor}
${site.install.mcp.claude}
${site.install.mcp.codex}
\`\`\`

## Interactive & Machine-Readable Entry Points

- [Home Studio](${site.url}): Interactive CLI VM simulator, Runtime Matrix & Speed Lab
- [MK-IV 3D Hypervisor Cutaway](${site.cutawayUrl}): Interactive Three.js microVM blueprint & CLI
- [Key Points, Comparisons & Glossary](${site.url}/topics): 80 verified key points, 24 glossary entities & matrix
- [Engineering Guides Hub (${SEO_GUIDES.length} Guides)](${site.guidesUrl}): Complete multi-OS, security, MCP & comparison docs
- [Complete Markdown Context Specification](${site.url}/llms-full.txt)
- [Structured AI Knowledge JSON Feed](${site.url}/ai-data.json)

## Guides Index (${SEO_GUIDES.length} Guides)

${guideLinks}

## Source & Contracts

- [GitHub Repository](${site.repo.url})
- [OpenAPI Contract](${site.repo.url}/blob/main/docs/openapi.yaml)
- [Architecture](${site.repo.url}/blob/main/docs/ARCHITECTURE.md)
- [Security Policy](${site.repo.url}/blob/main/docs/SECURITY.md)
- [Maintainer Portfolio](${site.portfolio})
- [Contact](${site.social.email})
`;

export function GET() {
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
