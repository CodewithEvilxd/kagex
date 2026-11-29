import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/sections/site-footer";
import { TopicsExplorer } from "@/components/seo/topics-explorer";
import { JsonLd } from "@/components/structured-data";
import { Logo } from "@/components/ui/logo";
import { SEO_LAST_MODIFIED } from "@/lib/seo-guides";
import {
  DIAGNOSTIC_QA,
  EXTENDED_SEO_KEYWORDS,
  GLOSSARY_ENTITIES,
  KEY_POINT_PILLARS,
} from "@/lib/seo-keypoints";
import { site } from "@/site.config";

export const metadata: Metadata = {
  title: "Architecture Key Points, Comparisons, Glossary & AI Knowledge Index",
  description:
    "80 verified engineering key points, side-by-side MicroVM vs Docker vs E2B comparison table, 24 technical glossary definitions, and operational runbooks for Kagex.",
  alternates: { canonical: "/topics" },
  keywords: [...EXTENDED_SEO_KEYWORDS],
  openGraph: {
    type: "website",
    url: `${site.url}/topics`,
    title: "Kagex Key Points, Glossary & Comparison Matrix",
    description:
      "Structured architecture key points, Ghost Secrets specs, egress allowlist rules, and performance data across macOS, Linux, and Windows WSL2.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Kagex Architecture Key Points & Glossary" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kagex Key Points, Glossary & Comparison Matrix",
    description: "80 engineering key points, E2B/Docker comparisons, and MicroVM glossary for AI coding agents.",
    images: ["/twitter-image"],
  },
};

const TOPICS_SCHEMA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "TechArticle",
      headline: "Kagex Architecture Key Points, Comparisons & Technical Glossary",
      description:
        "Complete specification of Kagex microVM isolation, warm pool performance, Ghost Secrets vault, egress firewall, and MCP tools.",
      url: `${site.url}/topics`,
      dateModified: SEO_LAST_MODIFIED,
      author: { "@type": "Person", name: site.author, url: site.portfolio },
      image: `${site.url}/opengraph-image`,
    },
    {
      "@type": "DefinedTermSet",
      "@id": `${site.url}/topics#glossary`,
      name: "Kagex MicroVM & Security Glossary",
      hasDefinedTerm: GLOSSARY_ENTITIES.map((g) => ({
        "@type": "DefinedTerm",
        name: g.term,
        description: g.definition,
        inDefinedTermSet: `${site.url}/topics#glossary`,
      })),
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Kagex", item: site.url },
        { "@type": "ListItem", position: 2, name: "Key Points & Glossary", item: `${site.url}/topics` },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: DIAGNOSTIC_QA.map((d) => ({
        "@type": "Question",
        name: d.q,
        acceptedAnswer: { "@type": "Answer", text: d.a },
      })),
    },
  ],
};

export default function TopicsPage() {
  const totalCount = KEY_POINT_PILLARS.reduce((sum, p) => sum + p.points.length, 0);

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
            <Link href="/guides" className="text-pri-deep hover:underline">
              Guides (31)
            </Link>
            <Link href="/cutaway" className="kx-para bg-pri px-3 py-1 text-white hover:bg-pri-deep">
              <span className="kx-unskew">3D Sheet ↗</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="kx-section mx-auto max-w-[1080px] px-4 py-12 sm:px-6 lg:py-16">
        <header className="mb-10 max-w-[780px]">
          <span className="kx-para bg-chip px-3.5 py-1 font-mono text-[11px] font-extrabold tracking-[0.1em] text-pri-deep uppercase shadow-[3px_3px_0_var(--sk-acc)]">
            <span className="kx-unskew">{totalCount} Key Points · {GLOSSARY_ENTITIES.length} Glossary Entities</span>
          </span>
          <h1 className="mt-4 font-display text-[34px] leading-[1.1] font-black tracking-[-0.028em] text-ink lg:text-[46px]">
            Kagex Engineering Key Points, Benchmarks &amp; Glossary
          </h1>
          <p className="mt-3.5 font-sans text-[16px] leading-[1.6] text-fg-muted lg:text-[17.5px]">
            Every verified technical specification behind Kagex&apos;s disposable microVMs, Ghost Secrets Vault, allowlist
            firewall, one-way workspace sync, and multi-OS hypervisor architecture.
          </p>
        </header>

        <TopicsExplorer />
      </main>

      <SiteFooter />
      <JsonLd data={TOPICS_SCHEMA} />
    </>
  );
}
