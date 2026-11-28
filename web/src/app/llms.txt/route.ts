import { site } from "@/site.config";

// A plain-text summary for AI agents and LLM crawlers (https://llmstxt.org).
const body = `# ${site.name}

> ${site.tagline}

${site.description}

Every coding prompt runs inside an isolated Ubuntu 24.04 microVM backed by Apple Virtualization.framework (macOS 14+
Apple Silicon) or Firecracker KVM (native Linux hosts and Windows 10/11 via WSL2). Workspace changes remain sandboxed
until inspected with diff and applied with automatic backups and instant undo, egress traffic passes an allowlist
firewall, and stored credentials are swapped on the host so secrets never enter guest RAM. MIT licensed.

## Install

### macOS
\`\`\`bash
${site.install.macos.join("\n")}
\`\`\`

### Windows (PowerShell, non-admin)
\`\`\`powershell
${site.install.windows.join("\n")}
\`\`\`

### Linux (KVM)
\`\`\`bash
${site.install.linux.join("\n")}
\`\`\`

## Connect an agent over MCP

\`\`\`bash
${site.install.mcp.antigravity}
${site.install.mcp.cursor}
${site.install.mcp.claude}
${site.install.mcp.codex}
\`\`\`

## Links

- [Website](${site.url})
- [Portfolio](${site.portfolio})
- [Source code and README](${site.repo.url})
- [HTTP API contract (OpenAPI)](${site.repo.url}/blob/main/docs/openapi.yaml)
- [Contact](${site.social.email})
`;

export function GET() {
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
