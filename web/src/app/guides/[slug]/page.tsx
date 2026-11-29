import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/sections/site-footer";
import { GuideCodeBlock } from "@/components/seo/guide-code-block";
import { JsonLd } from "@/components/structured-data";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { getGuideBySlug, getRelatedGuides, SEO_GUIDES, SEO_LAST_MODIFIED, type GuideCategory } from "@/lib/seo-guides";
import { KEY_POINT_PILLARS } from "@/lib/seo-keypoints";
import { site } from "@/site.config";

const CATEGORY_TO_PILLAR: Record<GuideCategory, string> = {
  "Agent Integrations": "mcp-harness-wiring",
  "Platforms & Hypervisors": "isolation-kernel",
  "Security & Zero-Trust": "ghost-secrets-vault",
  Comparisons: "speed-cow-pool",
  "Speed & Workflows": "workspace-sync-undo",
  "Observability & API": "sdks-api-storage",
};

export async function generateStaticParams() {
  return SEO_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) return {};
  const url = `${site.url}/guides/${guide.slug}`;

  return {
    title: guide.shortTitle,
    description: guide.description,
    alternates: { canonical: `/guides/${guide.slug}` },
    keywords: guide.keywords,
    openGraph: {
      type: "article",
      url,
      title: guide.title,
      description: guide.description,
      publishedTime: SEO_LAST_MODIFIED,
      modifiedTime: SEO_LAST_MODIFIED,
      authors: [site.author],
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: guide.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: guide.title,
      description: guide.description,
      images: ["/twitter-image"],
    },
  };
}

export default async function GuideDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) notFound();

  const related = getRelatedGuides(guide);
  const pillar = KEY_POINT_PILLARS.find((p) => p.id === CATEGORY_TO_PILLAR[guide.category]);
  const canonicalUrl = `${site.url}/guides/${guide.slug}`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        headline: guide.title,
        description: guide.description,
        url: canonicalUrl,
        datePublished: SEO_LAST_MODIFIED,
        dateModified: SEO_LAST_MODIFIED,
        author: { "@type": "Person", name: site.author, url: site.portfolio },
        publisher: { "@type": "Person", name: site.author, url: site.portfolio },
        keywords: guide.keywords.join(", "),
        image: `${site.url}/opengraph-image`,
        about: { "@id": `${site.url}/#app` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Kagex", item: site.url },
          { "@type": "ListItem", position: 2, name: "Guides", item: site.guidesUrl },
          { "@type": "ListItem", position: 3, name: guide.shortTitle, item: canonicalUrl },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: guide.faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b-[1.5px] border-line bg-bg/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[960px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 font-mono text-[11.5px] font-bold">
            <Link href="/" className="kx-para shrink-0 bg-ink px-2.5 py-0.5 text-white hover:bg-pri-deep">
              <span className="kx-unskew">Kagex</span>
            </Link>
            <span className="text-fg-dim">/</span>
            <Link href="/guides" className="shrink-0 text-pri-deep hover:underline">
              Guides
            </Link>
            <span className="hidden text-fg-dim sm:inline">/</span>
            <span className="hidden truncate text-fg-muted sm:inline">{guide.shortTitle}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] font-bold">
            <Link href="/#how-it-works" className="hidden rounded border border-line px-2 py-0.5 text-ink hover:border-ink sm:inline">
              Live CLI
            </Link>
            <Link href="/cutaway" className="kx-para bg-pri px-2.5 py-0.5 text-white hover:bg-pri-deep">
              <span className="kx-unskew">3D Sheet ↗</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="kx-section mx-auto max-w-[960px] px-4 py-10 sm:px-6 lg:py-14">
        <article>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold">
            <span className="kx-para bg-chip px-3 py-0.5 text-pri-deep uppercase shadow-[2px_2px_0_var(--sk-acc)]">
              <span className="kx-unskew">{guide.badge}</span>
            </span>
            <span className="text-fg-dim">
              {guide.category} · {guide.readTime} read
            </span>
          </div>

          <h1 className="mt-4 font-display text-[30px] leading-[1.12] font-black tracking-[-0.025em] text-ink sm:text-[40px]">
            {guide.title}
          </h1>
          <p className="mt-4 font-sans text-[17px] leading-[1.6] text-fg-muted">{guide.summary}</p>

          {/* Key Technical Specs Strip */}
          <dl className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {guide.highlights.map((h) => (
              <div key={h.label} className="sk-cel-card p-4">
                <dt className="font-mono text-[10.5px] font-bold tracking-[0.06em] text-fg-dim uppercase">{h.label}</dt>
                <dd className="mt-1 font-mono text-[12.5px] font-bold text-ink">{h.value}</dd>
              </div>
            ))}
          </dl>

          {/* Command / Code Snippet */}
          <GuideCodeBlock title={guide.codeTitle} code={guide.code} />

          {/* Key Engineering Takeaways */}
          {pillar && (
            <section aria-labelledby="key-points-heading" className="sk-cel-card mt-8 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="key-points-heading" className="font-display text-[20px] font-black text-ink">
                  Key Engineering Points · {pillar.title}
                </h2>
                <Link href={`/topics#${pillar.id}`} className="font-mono text-[11px] font-bold text-pri-deep hover:underline">
                  All {pillar.points.length} key points →
                </Link>
              </div>
              <ul className="mt-4 grid grid-cols-1 gap-2.5 text-[13.5px] leading-[1.55] text-fg-muted sm:grid-cols-2">
                {pillar.points.slice(0, 6).map((pt, idx) => (
                  <li key={pt} className="flex items-start gap-2 rounded-[8px] border border-line bg-chip/30 p-3">
                    <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded border border-ink bg-bg font-mono text-[10px] font-extrabold text-ink">
                      {idx + 1}
                    </span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Deep Technical Sections */}
          <div className="mt-9 space-y-6">
            {guide.sections.map((s) => (
              <section key={s.heading} className="sk-cel-card p-6">
                <h2 className="font-display text-[20px] font-extrabold text-ink">{s.heading}</h2>
                <p className="mt-2 font-sans text-[15px] leading-[1.65] text-fg-muted">{s.body}</p>
              </section>
            ))}
          </div>

          {/* Interactive 3D & Sandbox CTAs */}
          <section className="mt-9 flex flex-col justify-between gap-4 rounded-[16px] border-[2.4px] border-ink bg-chip/55 p-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-hand text-[24px] font-bold text-ink">Inspect this architecture live in 3D</h2>
              <p className="mt-1 font-sans text-[14px] text-fg-muted">
                Step through MCP ingress, Ghost Secrets, CoW blades, and run <code className="sk-code-chip">sandboxctl</code>{" "}
                commands interactively in your browser.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2.5">
              <Link
                href={guide.calloutFocus ? `/cutaway?focus=${guide.calloutFocus}` : "/cutaway"}
                className="kx-para bg-pri px-4 py-2 font-mono text-[12px] font-bold text-white hover:bg-pri-deep"
              >
                <span className="kx-unskew">Open 3D Blueprint ↗</span>
              </Link>
              <Link
                href="/#how-it-works"
                className="kx-para border-[1.5px] border-ink bg-bg px-4 py-2 font-mono text-[12px] font-bold text-ink hover:bg-chip"
              >
                <span className="kx-unskew">Try Live VM CLI</span>
              </Link>
            </div>
          </section>

          {/* Guide-Specific FAQs (matched by FAQPage JSON-LD) */}
          <section className="mt-10" aria-labelledby="guide-faq-heading">
            <h2 id="guide-faq-heading" className="mb-4 font-display text-[22px] font-black text-ink">
              Frequently Asked Questions
            </h2>
            <Accordion type="single" collapsible defaultValue="g0">
              {guide.faqs.map((f, i) => (
                <AccordionItem key={f.q} value={`g${i}`}>
                  <AccordionTrigger>{f.q}</AccordionTrigger>
                  <AccordionContent>{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>

          {/* Topic Keywords */}
          <div className="mt-8 flex flex-wrap gap-1.5">
            {guide.keywords.map((kw) => (
              <Link
                key={kw}
                href={`/guides?q=${encodeURIComponent(kw.split(" ")[0])}`}
                className="rounded-[6px] border border-line bg-chip/40 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-fg-muted hover:border-pri hover:text-pri-deep"
              >
                #{kw}
              </Link>
            ))}
          </div>

          {/* Related Guides */}
          {related.length > 0 && (
            <section className="mt-12 border-t-[1.5px] border-line pt-8" aria-labelledby="related-heading">
              <h2 id="related-heading" className="font-display text-[20px] font-black text-ink">
                Related Engineering Guides
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {related.map((r) => (
                  <Link
                    key={r.slug}
                    href={`/guides/${r.slug}`}
                    className="sk-cel-card p-4 transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    <span className="font-mono text-[10px] font-bold text-pri-deep uppercase">{r.badge}</span>
                    <div className="mt-1.5 font-display text-[15px] leading-snug font-extrabold text-ink">
                      {r.shortTitle}
                    </div>
                    <div className="mt-2 font-mono text-[11px] font-bold text-fg-dim">Read guide →</div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </article>
      </main>

      <SiteFooter />
      <JsonLd data={schema} />
    </>
  );
}
