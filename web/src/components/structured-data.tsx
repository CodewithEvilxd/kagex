import { site } from "@/site.config";

export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // static, trusted content; `<` is escaped so the JSON can never close the tag
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

const HOME_SCHEMA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${site.url}/#website`,
      url: site.url,
      name: site.name,
      description: site.description,
      inLanguage: "en",
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${site.guidesUrl}?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "Person",
      "@id": `${site.url}/#author`,
      name: site.author,
      url: site.portfolio,
      email: site.email,
      sameAs: [site.social.github, site.portfolio],
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${site.url}/#app`,
      name: site.name,
      url: site.url,
      downloadUrl: `${site.repo.url}/releases`,
      screenshot: `${site.url}/opengraph-image`,
      description: site.description,
      applicationCategory: "DeveloperApplication",
      applicationSubCategory: "AI Agent Sandbox & MicroVM Hypervisor",
      operatingSystem: "macOS 14+ (Apple Silicon), Windows 10/11 (WSL2 + KVM), Linux (x86_64/arm64 KVM)",
      softwareVersion: "MK-IV",
      featureList: [
        "20-50 ms warm pool Ubuntu 24.04 microVM boots",
        "Apple Virtualization.framework (macOS) & Firecracker v1.12.1 KVM (Linux/Windows WSL2)",
        "11-tool MCP server for Antigravity, Cursor, Claude Code, and Codex",
        "One-way workspace delta sync over AF_VSOCK with 3-way git merge-file apply & undo",
        "Zero-leak Ghost Secrets vault via host ECDSA P-256 MITM swap & response scrubbing",
        "Default-deny egress allowlist blocking LAN, loopback, and cloud metadata 169.254.169.254",
        "Parallel microVM forks, golden snapshots, OpenTelemetry tracing & Prometheus metrics",
      ],
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      license: "https://opensource.org/licenses/MIT",
      image: `${site.url}/opengraph-image`,
      author: { "@id": `${site.url}/#author` },
      sameAs: [site.repo.url, site.portfolio],
    },
    {
      "@type": "SoftwareSourceCode",
      "@id": `${site.url}/#source`,
      name: site.name,
      codeRepository: site.repo.url,
      programmingLanguage: ["Go", "TypeScript"],
      license: "https://opensource.org/licenses/MIT",
      targetProduct: { "@id": `${site.url}/#app` },
    },
    {
      "@type": "FAQPage",
      "@id": `${site.url}/#faq`,
      mainEntity: [
        {
          "@type": "Question",
          name: "What systems and coding tools does Kagex support?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Kagex supports macOS 14+ Apple Silicon via Virtualization.framework, Windows 10/11 via WSL2 KVM, and Linux x86_64/arm64 via Firecracker KVM. It integrates over MCP with Antigravity, Cursor, Claude Code, and Codex plus Go, Python, and HTTP/SSE automation.",
          },
        },
        {
          "@type": "Question",
          name: "Does Windows have full parity with macOS and Linux?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. Windows runs WSL2 + Firecracker KVM over an authenticated 127.0.0.1:17070 loopback daemon without Admin privileges, supporting workspace sync, bidirectional cp, --auto-pull, checkpoints, forks, nested dockerd, and all 11 MCP tools.",
          },
        },
        {
          "@type": "Question",
          name: "How do API keys stay safe if the agent has root?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Secrets are stored solely on the host via sandboxctl secret set or set-git. The microVM receives synthetic placeholders, and the host egress proxy substitutes real secrets only on host-verified domains and allowed Git push branches.",
          },
        },
        {
          "@type": "Question",
          name: "Can an AI agent corrupt my local repository?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "No. Workspace sync is one-way from host to VM. Changes stay isolated until inspected with sandboxctl diff and applied with sandboxctl apply or pull (which always creates a backup archive reversible via sandboxctl undo).",
          },
        },
        {
          "@type": "Question",
          name: "What does Kagex cost to run?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Zero. Kagex is MIT-licensed open-source software that executes entirely on your own hardware.",
          },
        },
      ],
    },
  ],
};

export function StructuredData() {
  return <JsonLd data={HOME_SCHEMA} />;
}
