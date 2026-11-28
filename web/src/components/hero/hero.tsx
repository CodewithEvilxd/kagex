import { AnimatedButton } from "@/components/ui/animated-button";
import { CornerButton } from "@/components/ui/corner-button";
import { FlipFadeText } from "@/components/ui/flip-fade-text";
import { SakugaTooltip } from "@/components/ui/sakuga-tooltip";
import { HeroDither } from "./hero-dither";
import { MacScene } from "./mac-scene";

const FACTS = [
  {
    label: "macOS · Windows · Linux",
    tip: "Apple Virtualization.framework on macOS 14+, Firecracker KVM via WSL2 on Windows 10/11, and Firecracker KVM natively on Linux.",
  },
  { label: "Free & Open Source ($0)", tip: "MIT-licensed local engine. Zero cloud runtime bills, zero rate limits, and zero external lock-in." },
  {
    label: "MCP + HTTP Engine",
    tip: "Ships a stdio MCP server for Antigravity, Cursor, Claude Code & Codex, plus a local REST/SSE API over Unix socket or loopback token.",
  },
];

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative z-10 overflow-x-clip bg-bg">
      <HeroDither />
      <div className="kx-hero-glow pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-[1080px] grid-cols-1 items-center gap-10 px-4 pt-[112px] pb-16 sm:px-6 lg:min-h-[680px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10 lg:pt-[116px] lg:pb-20">
        <div className="w-full max-w-[540px]">
          <div className="mb-5">
            <div className="kx-para kx-para-hover bg-chip px-4 py-1.5 shadow-[4px_4px_0_var(--sk-acc)]">
              <div className="kx-unskew gap-2">
                <svg viewBox="0 0 16 16" aria-hidden="true" className="kx-twinkle size-3.5 shrink-0 fill-acc stroke-ink stroke-[1.4]">
                  <path d="M8 1.5 9.8 6.2 14.5 8 9.8 9.8 8 14.5 6.2 9.8 1.5 8 6.2 6.2Z" strokeLinejoin="round" />
                </svg>
                <FlipFadeText words={["ISOLATED", "DISPOSABLE", "REVERSIBLE", "ZERO-TRUST"]} />
                <span className="font-mono text-[11px] font-bold tracking-[0.06em] text-fg-dim">· LOCAL MICROVM</span>
              </div>
            </div>
          </div>
          <h1
            id="hero-title"
            className="font-display text-[38px] leading-[1.06] font-black tracking-[-0.03em] text-ink sm:text-[46px] lg:text-[54px]"
          >
            Zero-trust Linux microVMs for your coding agents.
          </h1>
          <p className="mt-5 max-w-[490px] font-sans text-[16.5px] leading-[1.6] font-normal text-fg-muted lg:text-[17.5px]">
            Give AI agents full root inside disposable Ubuntu sandboxes in milliseconds. Runs locally on macOS,
            Windows, and Linux with allowlisted egress, ghost secrets, and reversible host sync.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <CornerButton href="#get-started">
              <span>Start in 60s</span>
              <svg
                viewBox="0 0 16 16"
                aria-hidden="true"
                className="size-4 transition-transform duration-200"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M8 2.5v10M3.5 8.5 8 13l4.5-4.5" />
              </svg>
            </CornerButton>
            <AnimatedButton href="#how-it-works">See architecture</AnimatedButton>
          </div>
          <ul className="mt-8 flex flex-wrap gap-3 font-mono text-[12.5px] text-ink">
            {FACTS.map((f) => (
              <li
                key={f.label}
                className="kx-para kx-para-hover bg-chip py-1 pr-2.5 pl-3 font-semibold"
              >
                <span className="kx-unskew gap-2">
                  <span aria-hidden="true" className="size-2 rotate-45 border-[1.4px] border-ink bg-acc" />
                  <span>{f.label}</span>
                  <SakugaTooltip label={`About ${f.label}`} text={f.tip} />
                </span>
              </li>
            ))}
          </ul>
        </div>
        <MacScene className="aspect-[5/4] min-h-[400px] w-full lg:aspect-auto lg:h-[510px]" />
      </div>
    </section>
  );
}
