import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SiteFooter } from "@/components/sections/site-footer";
import { GuidesHub } from "@/components/seo/guides-hub";
import { JsonLd } from "@/components/structured-data";
import { Logo } from "@/components/ui/logo";
import { SEO_GUIDES, SEO_LAST_MODIFIED } from "@/lib/seo-guides";
import { EXTENDED_SEO_KEYWORDS } from "@/lib/seo-keypoints";
import { site } from "@/site.config";

export const metadata: Metadata = {
  title: "Engineering Guides, MCP Setups & MicroVM Security Playbooks",
  description:
    "Explore 31 technical guides for Kagex: Antigravity, Cursor, Claude Code & Codex MCP isolation, Apple Virtualization.framework, Firecracker KVM, Windows WSL2, Ghost Secrets, and E2B/Docker comparisons.",
  alternates: { canonical: "/guides" },
  keywords: [...EXTENDED_SEO_KEYWORDS],
  openGraph: {
    type: "website",
    url: site.guidesUrl,
    title: "Kagex Engineering Guides & MicroVM Documentation Hub",
    description:
      "31 architecture guides, security deep dives, CLI tutorials, and comparisons for disposable local Linux microVMs.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Kagex Engineering Guides" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kagex Engineering Guides & Security Hub",
    description: "31 deep technical guides for AI coding agent microVM sandboxing.",
    images: ["/twitter-image"],
  },
};

const COLLECTION_SCHEMA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      "@id": `${site.guidesUrl}#collection`,
      url: site.guidesUrl,
      name: "Kagex Engineering Guides & MicroVM Documentation",
      description:
        "Guides covering MCP agent integrations, Firecracker KVM, Virtualization.framework, Windows WSL2, Ghost Secrets Vault, egress firewalls, and benchmarks.",
      dateModified: SEO_LAST_MODIFIED,
      hasPart: SEO_GUIDES.map((g) => ({
        "@type": "TechArticle",
        headline: g.title,
        url: `${site.url}/guides/${g.slug}`,
      })),
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Kagex", item: site.url },
        { "@type": "ListItem", position: 2, name: "Guides", item: site.guidesUrl },
      ],
    },
  ],
};

export default function GuidesPage() {
  return (
    <>
      <header className="sticky top-0 z-40 border-b-[1.5px] border-line bg-bg/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1080px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="kx-para bg-chip px-3 py-1 font-mono text-[11.5px] font-bold text-ink hover:bg-pri hover:text-white">
              <span className="kx-unskew">← Kagex</span>
            </Link>
            <Link href="/" aria-label="Kagex home" className="hidden sm:inline-flex">
              <Logo className="gap-2 [&>img]:size-7 [&>span]:text-[16px]" />
            </Link>
          </div>
          <div className="flex items-center gap-2.5 font-mono text-[11.5px] font-bold">
            <Link href="/topics" className="text-pri-deep hover:underline">
              Key Points (80)
            </Link>
            <Link href="/#how-it-works" className="hidden text-fg-muted hover:text-ink sm:inline">
              Live VM CLI
            </Link>
            <Link href="/cutaway" className="kx-para bg-pri px-3 py-1 text-white hover:bg-pri-deep">
              <span className="kx-unskew">3D Sheet ↗</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="kx-section mx-auto max-w-[1080px] px-4 py-12 sm:px-6 lg:py-16">
        <header className="mb-10 max-w-[740px]">
          <span className="kx-para bg-chip px-3.5 py-1 font-mono text-[11px] font-extrabold tracking-[0.1em] text-pri-deep uppercase shadow-[3px_3px_0_var(--sk-acc)]">
            <span className="kx-unskew">Knowledge Base · {SEO_GUIDES.length} Guides</span>
          </span>
          <h1 className="mt-4 font-display text-[34px] leading-[1.1] font-black tracking-[-0.028em] text-ink lg:text-[46px]">
            MicroVM Engineering Guides &amp; Playbooks
          </h1>
          <p className="mt-3.5 font-sans text-[16px] leading-[1.6] text-fg-muted lg:text-[17.5px]">
            Architecture deep dives, zero-trust security specs, MCP harness walkthroughs, and multi-OS recipes for
            running autonomous AI coding agents locally at $0.
          </p>
        </header>

        <Suspense
          fallback={
            <div className="sk-cel-card p-8 text-center font-mono text-[13px] text-fg-dim">
              Loading engineering guides index...
            </div>
          }
        >
          <GuidesHub />
        </Suspense>
      </main>

      <SiteFooter />
      <JsonLd data={COLLECTION_SCHEMA} />
    </>
  );
}
