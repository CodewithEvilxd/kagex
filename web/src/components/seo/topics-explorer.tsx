"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CandyButton } from "@/components/ui/candy-button";
import {
  COMPARISON_MATRIX,
  DIAGNOSTIC_QA,
  GLOSSARY_ENTITIES,
  KEY_POINT_PILLARS,
} from "@/lib/seo-keypoints";

export function TopicsExplorer() {
  const [filter, setFilter] = useState("");
  const [pillarId, setPillarId] = useState<string>("all");

  const visiblePillars = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return KEY_POINT_PILLARS.filter((p) => pillarId === "all" || p.id === pillarId)
      .map((p) => ({
        ...p,
        points: q ? p.points.filter((pt) => pt.toLowerCase().includes(q) || p.title.toLowerCase().includes(q)) : p.points,
      }))
      .filter((p) => p.points.length > 0);
  }, [filter, pillarId]);

  const totalPoints = useMemo(() => visiblePillars.reduce((sum, p) => sum + p.points.length, 0), [visiblePillars]);

  return (
    <div className="space-y-12">
      {/* Filter & Pillar Controls */}
      <div className="sk-cel-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <label htmlFor="topics-filter" className="sr-only">
              Filter technical key points and architecture facts
            </label>
            <input
              id="topics-filter"
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter key points (e.g. AF_VSOCK, clonefile, Firecracker, sbxph_, git merge-file, WSL2...)"
              className="w-full rounded-[12px] border-[2px] border-ink bg-bg px-4 py-2.5 font-mono text-[13px] font-medium text-ink placeholder:text-fg-dim focus:border-pri focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2 font-mono text-[12px] font-bold text-fg-muted">
            <span>{totalPoints} key points</span>
            {(filter || pillarId !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setFilter("");
                  setPillarId("all");
                }}
                className="cursor-pointer rounded border border-line bg-chip px-2 py-1 text-ink hover:border-ink"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <CandyButton
            active={pillarId === "all"}
            onClick={() => setPillarId("all")}
            className="h-8 px-3 font-mono text-[11.5px]"
          >
            All Pillars ({KEY_POINT_PILLARS.length})
          </CandyButton>
          {KEY_POINT_PILLARS.map((p) => (
            <CandyButton
              key={p.id}
              active={pillarId === p.id}
              onClick={() => setPillarId(p.id)}
              className="h-8 px-3 font-mono text-[11.5px]"
            >
              {p.badge}
            </CandyButton>
          ))}
        </div>
      </div>

      {/* 80 Technical Key Points Across 8 Pillars */}
      <section aria-labelledby="pillars-heading" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <h2 id="pillars-heading" className="sr-only">
          Architecture &amp; Security Key Points
        </h2>
        {visiblePillars.map((pillar) => (
          <article key={pillar.id} id={pillar.id} className="sk-cel-card flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="kx-para bg-chip px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-pri-deep uppercase">
                  <span className="kx-unskew">{pillar.badge}</span>
                </span>
                <Link href={`/guides/${pillar.guideSlug}`} className="font-mono text-[11px] font-bold text-pri-deep hover:underline">
                  Full guide →
                </Link>
              </div>
              <h3 className="mt-3 font-display text-[20px] font-extrabold text-ink">{pillar.title}</h3>
              <ol className="mt-4 space-y-2.5 text-[13.5px] leading-[1.55] text-fg-muted">
                {pillar.points.map((pt, idx) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded border border-ink bg-chip font-mono text-[10px] font-extrabold text-ink">
                      {idx + 1}
                    </span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ol>
            </div>
          </article>
        ))}
      </section>

      {/* Side-by-Side Comparison Matrix */}
      <section aria-labelledby="compare-heading" className="sk-cel-card overflow-hidden p-6">
        <h2 id="compare-heading" className="font-display text-[22px] font-black text-ink">
          Kagex vs Docker vs Cloud Sandboxes vs Raw Host
        </h2>
        <p className="mt-1 font-sans text-[14px] text-fg-muted">
          Ten engineering trade-offs comparing isolation boundaries, latency, cost, and credential safety.
        </p>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left font-sans text-[13px]">
            <thead>
              <tr className="border-b-2 border-ink font-mono text-[11px] uppercase text-ink">
                <th className="py-2.5 pr-4">Dimension</th>
                <th className="bg-chip/70 px-3 py-2.5 text-pri-deep">Kagex MicroVM</th>
                <th className="px-3 py-2.5">Docker Containers</th>
                <th className="px-3 py-2.5">Cloud VMs (E2B / Modal)</th>
                <th className="px-3 py-2.5">Raw Host Shell</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {COMPARISON_MATRIX.map((row) => (
                <tr key={row.dimension}>
                  <td className="py-2.5 pr-4 font-bold text-ink">{row.dimension}</td>
                  <td className="bg-chip/40 px-3 py-2.5 font-semibold text-ink">{row.kagex}</td>
                  <td className="px-3 py-2.5 text-fg-muted">{row.docker}</td>
                  <td className="px-3 py-2.5 text-fg-muted">{row.cloudVm}</td>
                  <td className="px-3 py-2.5 text-fg-muted">{row.rawHost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Technical Glossary & Entity Matrix */}
      <section aria-labelledby="glossary-heading" className="sk-cel-card p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="glossary-heading" className="font-display text-[22px] font-black text-ink">
              Technical Architecture Glossary ({GLOSSARY_ENTITIES.length} Entities)
            </h2>
            <p className="mt-1 font-sans text-[14px] text-fg-muted">
              Exact kernel mechanisms, network guards, storage primitives, and CLI concepts used inside Kagex.
            </p>
          </div>
          <Link href="/ai-data.json" className="font-mono text-[11px] font-bold text-pri-deep hover:underline">
            Machine JSON Feed (/ai-data.json) ↗
          </Link>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {GLOSSARY_ENTITIES.map((item) => (
            <div key={item.term} className="rounded-[10px] border border-line bg-chip/30 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <dt className="font-mono text-[12px] font-extrabold text-ink">{item.term}</dt>
                <span className="rounded bg-bg px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-fg-dim uppercase">
                  {item.category}
                </span>
              </div>
              <dd className="mt-1.5 font-sans text-[12.5px] leading-[1.5] text-fg-muted">{item.definition}</dd>
              <Link
                href={`/guides/${item.guideSlug}`}
                className="mt-2 inline-block font-mono text-[10.5px] font-bold text-pri-deep hover:underline"
              >
                Explore guide →
              </Link>
            </div>
          ))}
        </dl>
      </section>

      {/* Diagnostic Playbook Q&As */}
      <section aria-labelledby="diag-heading" className="sk-cel-card p-6">
        <h2 id="diag-heading" className="font-display text-[22px] font-black text-ink">
          Operational Diagnostics &amp; Runbook Q&amp;A
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {DIAGNOSTIC_QA.map((d) => (
            <div key={d.q} className="rounded-[12px] border border-line bg-bg p-4">
              <h3 className="font-display text-[15px] font-extrabold text-ink">{d.q}</h3>
              <p className="mt-1.5 font-sans text-[13px] leading-[1.55] text-fg-muted">{d.a}</p>
              {d.cmd && (
                <pre className="mt-2.5 overflow-x-auto rounded bg-chip px-3 py-1.5 font-mono text-[11px] font-semibold text-ink">
                  <code>{d.cmd}</code>
                </pre>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
