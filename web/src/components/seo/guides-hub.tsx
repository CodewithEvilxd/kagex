"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CandyButton } from "@/components/ui/candy-button";
import { GUIDE_CATEGORIES, SEO_GUIDES, SEO_TOPIC_CLUSTERS, type GuideCategory } from "@/lib/seo-guides";

export function GuidesHub() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<"All" | GuideCategory>("All");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SEO_GUIDES.filter((g) => {
      if (category !== "All" && g.category !== category) return false;
      if (!q) return true;
      const haystack = `${g.title} ${g.description} ${g.summary} ${g.category} ${g.badge} ${g.keywords.join(" ")}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [query, category]);

  return (
    <div className="space-y-10">
      {/* Search + Category Filter Controls */}
      <div className="sk-cel-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <label htmlFor="guides-search" className="sr-only">
              Search Kagex engineering guides
            </label>
            <input
              id="guides-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search guides, MCP tools, Firecracker, Virtualization.framework, WSL2, E2B, Docker, secrets..."
              className="w-full rounded-[12px] border-[2px] border-ink bg-bg px-4 py-2.5 font-mono text-[13px] font-medium text-ink placeholder:text-fg-dim focus:border-pri focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2 font-mono text-[12px] font-bold text-fg-muted">
            <span>
              {filtered.length} / {SEO_GUIDES.length} guides
            </span>
            {(query || category !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setCategory("All");
                }}
                className="cursor-pointer rounded border border-line bg-chip px-2 py-1 text-ink hover:border-ink"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter guides by topic category">
          <CandyButton
            active={category === "All"}
            aria-pressed={category === "All"}
            onClick={() => setCategory("All")}
            className="h-8 px-3 font-mono text-[12px]"
          >
            All ({SEO_GUIDES.length})
          </CandyButton>
          {GUIDE_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <CandyButton
                key={cat}
                active={active}
                aria-pressed={active}
                onClick={() => setCategory(cat)}
                className="h-8 px-3 font-mono text-[12px]"
              >
                {cat}
              </CandyButton>
            );
          })}
        </div>
      </div>

      {/* Filtered Guide Cards */}
      {filtered.length === 0 ? (
        <div className="sk-cel-card p-8 text-center">
          <p className="font-hand text-[22px] font-bold text-ink">No matching engineering guides found.</p>
          <p className="mt-1 font-sans text-[14px] text-fg-muted">
            Try clearing your filter or searching terms like <code className="sk-code-chip">MCP</code>,{" "}
            <code className="sk-code-chip">Firecracker</code>, <code className="sk-code-chip">E2B</code>, or{" "}
            <code className="sk-code-chip">secrets</code>.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((g) => (
            <Link
              key={g.slug}
              href={`/guides/${g.slug}`}
              className="sk-cel-card group flex flex-col justify-between p-5 transition-transform duration-150 hover:-translate-y-0.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] font-bold">
                  <span className="kx-para bg-chip px-2 py-0.5 text-pri-deep uppercase">
                    <span className="kx-unskew">{g.badge}</span>
                  </span>
                  <span className="text-fg-dim">{g.readTime}</span>
                </div>
                <h2 className="mt-3 font-display text-[17.5px] leading-snug font-extrabold text-ink transition-colors group-hover:text-pri-deep">
                  {g.title}
                </h2>
                <p className="mt-2 font-sans text-[13.5px] leading-[1.55] text-fg-muted">{g.description}</p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 font-mono text-[11px] font-bold">
                <span className="text-fg-dim">{g.category}</span>
                <span className="text-pri-deep group-hover:translate-x-0.5 transition-transform">Read guide →</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Categorized Topic & Search Index */}
      <section aria-labelledby="topic-index-heading" className="sk-cel-card p-6 sm:p-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="topic-index-heading" className="font-display text-[21px] font-black tracking-[-0.02em] text-ink">
              Complete Kagex Technical Topic &amp; Feature Index
            </h2>
            <p className="mt-1 font-sans text-[14px] text-fg-muted">
              Jump straight to any microVM subsystem, security invariant, MCP tool, or comparison workflow.
            </p>
          </div>
          <Link href="/cutaway" className="kx-para bg-ink px-3 py-1 font-mono text-[11.5px] font-bold text-white hover:bg-pri-deep">
            <span className="kx-unskew">Open 3D Cutaway ↗</span>
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          {SEO_TOPIC_CLUSTERS.map((cluster) => (
            <div key={cluster.group} className="rounded-[12px] border border-line bg-chip/35 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-[15px] font-extrabold text-ink">{cluster.group}</h3>
                <Link href={`/guides/${cluster.guideSlug}`} className="font-mono text-[11px] font-bold text-pri-deep hover:underline">
                  Deep dive →
                </Link>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {cluster.topics.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => {
                      setCategory("All");
                      setQuery(topic.split(" ")[0]);
                    }}
                    className="cursor-pointer rounded-[6px] border border-line bg-bg px-2 py-0.5 font-mono text-[10.5px] font-semibold text-ink/85 transition-colors hover:border-pri hover:text-pri-deep"
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
