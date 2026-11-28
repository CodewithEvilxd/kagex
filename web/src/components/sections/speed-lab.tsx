"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { InkworksCycleChart, InkworksLoopPlot } from "@/components/inkworks/inkworks-charts";
import { mod, PHASE_HUES, smooth } from "@/components/inkworks/inkworks-kit";
import { type PhaseSpec } from "@/components/inkworks/kagex-cutaway";
import { BorderBeam } from "@/components/ui/border-beam";
import { CandyButton } from "@/components/ui/candy-button";
import { SakugaButton } from "@/components/ui/sakuga-button";
import { SakugaProgress } from "@/components/ui/sakuga-progress";
import { SakugaSlider } from "@/components/ui/sakuga-slider";
import { SakugaToggle } from "@/components/ui/sakuga-toggle";
import { showSakugaToast } from "@/components/ui/sakuga-toast";
import { SakugaTooltip } from "@/components/ui/sakuga-tooltip";
import { cn } from "@/lib/utils";

type BootPreset = {
  id: string;
  label: string;
  badge: string;
  steps: { at: number; text: string; delay: number }[];
  doneStatus: string;
  toast: string;
};

const BOOT_PRESETS: BootPreset[] = [
  {
    id: "warm",
    label: "Warm pool",
    badge: "Ready · 32 ms",
    doneStatus: "sbx_9c2 ready · 32 ms",
    toast: "Warm microVM sbx_9c2 ready in 32 ms!",
    steps: [
      { at: 30, text: "Allocated pre-warmed slot · 12 ms", delay: 160 },
      { at: 72, text: "Mirrored workspace over vsock · 24 ms", delay: 200 },
      { at: 100, text: "sbx_9c2 ready · 32 ms", delay: 220 },
    ],
  },
  {
    id: "snapshot",
    label: "Checkpoint",
    badge: "Restored · 0.5 s",
    doneStatus: "sbx_4a1 restored · 0.5 s",
    toast: "Checkpoint sbx_4a1 restored in 0.5 s!",
    steps: [
      { at: 28, text: "Attaching CoW rootfs snapshot...", delay: 200 },
      { at: 68, text: "Restoring guest vCPU & memory...", delay: 240 },
      { at: 100, text: "sbx_4a1 restored · 0.5 s", delay: 240 },
    ],
  },
  {
    id: "cold",
    label: "Cold boot",
    badge: "Booted · 1.2 s",
    doneStatus: "sbx_e80 booted · 1.2 s",
    toast: "Clean Linux kernel booted in 1.2 s!",
    steps: [
      { at: 25, text: "Booting Linux kernel via vz / Firecracker...", delay: 240 },
      { at: 65, text: "Bringing up vsock agent & firewall...", delay: 280 },
      { at: 100, text: "sbx_e80 booted · 1.2 s", delay: 280 },
    ],
  },
];

export function SpeedLab() {
  const [presetId, setPresetId] = useState("warm");
  const [pct, setPct] = useState(100);
  const [status, setStatus] = useState("sbx_7f3 ready · 32 ms");
  const [booting, setBooting] = useState(false);
  const [vms, setVms] = useState(4);
  const [warmPool, setWarmPool] = useState(true);
  const [chartTheta, setChartTheta] = useState(52);
  const [chartPlaying, setChartPlaying] = useState(true);
  const [focusVm, setFocusVm] = useState(0);
  const timerRef = useRef<number | undefined>(undefined);
  const chartCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  useEffect(() => {
    const el = chartCardRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !chartPlaying) return;
    let visible = false;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!visible) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const degPerSec = warmPool ? 58 : 26;
      setChartTheta((prev) => mod(prev + degPerSec * dt, 360));
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      } else if (!visible && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    io.observe(el);

    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [chartPlaying, warmPool]);

  const clampedFocus = Math.min(focusVm, vms - 1);
  const rowLabels = useMemo(() => Array.from({ length: vms }, (_, i) => `SBX ${i + 1}`), [vms]);
  const offsets = useMemo(() => Array.from({ length: vms }, (_, i) => (i * 45) % 360), [vms]);
  // Honest dynamic bounds driven by selected preset + warmPool switch
  const cycleBounds = useMemo(() => {
    if (!warmPool || presetId === "cold") return [0, 40, 215, 305];
    if (presetId === "snapshot") return [0, 44, 170, 294];
    return [0, 48, 128, 286];
  }, [presetId, warmPool]);
  const modeModeLabel =
    !warmPool || presetId === "cold"
      ? "cold kernel (~1.2 s)"
      : presetId === "snapshot"
        ? "checkpoint (~0.5 s)"
        : "warm pool (~32 ms)";
  const poolPhases: PhaseSpec[] = useMemo(
    () => [
      {
        name: "vsock Queue",
        nick: "queue",
        list: "Queue",
        short: "QUEUE",
        key: "Ingress Queue",
        color: PHASE_HUES.blue,
        text: "Control plane routes prompt.",
      },
      {
        name: !warmPool || presetId === "cold" ? "Cold Kernel Boot" : presetId === "snapshot" ? "CoW Snapshot Restore" : "Warm Slot Attach",
        nick: !warmPool || presetId === "cold" ? "1.2s" : presetId === "snapshot" ? "0.5s" : "32ms",
        list: !warmPool || presetId === "cold" ? "Boot" : presetId === "snapshot" ? "Snap" : "Warm",
        short: !warmPool || presetId === "cold" ? "COLD KERNEL 1.2S" : presetId === "snapshot" ? "SNAP 0.5S" : "WARM 32MS",
        key: modeModeLabel,
        color: PHASE_HUES.ochre,
        text: "MicroVM memory & rootfs attach.",
      },
      {
        name: "Agent Run + Firewall",
        nick: "exec",
        list: "Exec",
        short: "EXEC / PROXY",
        key: "Isolated Execution",
        color: PHASE_HUES.red,
        text: "Full root tools + allowlist egress.",
      },
      {
        name: "Diff & Recycle",
        nick: "diff",
        list: "Diff",
        short: "DIFF",
        key: "Reversible Diff",
        color: PHASE_HUES.violet,
        text: "Overlay review & pool reset.",
      },
    ],
    [modeModeLabel, presetId, warmPool],
  );
  const focusedPhi = mod(chartTheta - (offsets[clampedFocus] ?? 0), 360);

  const preset = BOOT_PRESETS.find((p) => p.id === presetId) ?? BOOT_PRESETS[0];

  const triggerBoot = (targetPreset: BootPreset = preset) => {
    window.clearTimeout(timerRef.current);
    setBooting(true);
    setPct(10);
    setStatus(`Starting ${targetPreset.label.toLowerCase()}...`);

    const [s0, s1, s2] = targetPreset.steps;
    timerRef.current = window.setTimeout(() => {
      setPct(s0.at);
      setStatus(s0.text);
      timerRef.current = window.setTimeout(() => {
        setPct(s1.at);
        setStatus(s1.text);
        timerRef.current = window.setTimeout(() => {
          setPct(s2.at);
          setStatus(s2.text);
          setBooting(false);
          showSakugaToast(targetPreset.toast);
        }, s2.delay);
      }, s1.delay);
    }, s0.delay);
  };

  const selectPreset = (p: BootPreset) => {
    setPresetId(p.id);
    setWarmPool(p.id !== "cold");
    triggerBoot(p);
  };

  const ramGb = vms * 2;
  const estMs = warmPool ? `${24 + vms * 2} ms` : "~1.2 s";

  return (
    <div className="mt-8 flex flex-col gap-6" data-reveal>
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Interactive MicroVM Boot Simulator */}
        <div className="sk-cel-card relative flex min-w-0 flex-col justify-between p-6">
          <BorderBeam duration={14} size={180} />
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
                    Simulate a microVM spawn
                  </h3>
                  <SakugaTooltip
                    label="How warm pool boots work"
                    text="Kagex keeps paused Ubuntu sandboxes pre-warmed in memory so attaching your repo finishes in ~32 ms."
                  />
                </div>
                <p className="mt-1 font-mono text-[12.5px] font-medium text-fg-dim">{status}</p>
              </div>
              <SakugaButton size="md" done={!booting && pct === 100} onClick={() => triggerBoot(preset)} className="shrink-0">
                {booting ? "Spawning..." : "Spawn VM"}
              </SakugaButton>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Boot speed presets">
              {BOOT_PRESETS.map((p) => {
                const active = p.id === preset.id;
                return (
                  <CandyButton
                    key={p.id}
                    active={active}
                    aria-pressed={active}
                    onClick={() => selectPreset(p)}
                    className="h-7 px-2.5 font-mono text-[11.5px]"
                  >
                    {p.label}
                  </CandyButton>
                );
              })}
            </div>
          </div>

          <div className="mt-5">
            <SakugaProgress
              value={pct}
              badgeText={pct >= 100 ? preset.badge : `${pct}%`}
              label="Simulated microVM warm-pool boot progress"
            />
          </div>
        </div>

        {/* Mac Fleet Concurrency Simulator with SakugaSlider + SakugaToggle */}
        <div className="sk-cel-card relative flex min-w-0 flex-col justify-between p-6">
          <BorderBeam duration={16} size={180} delay={3} colorFrom="#8f8df7" colorTo="#ff5fa8" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
                  Plan parallel agent capacity
                </h3>
                <SakugaTooltip
                  label="Memory budget calculation"
                  text="Each disposable microVM defaults to 1–2 GB RAM with automatic host reserve (50% host RAM on macOS/Linux, smart WSL2 headroom on Windows)."
                />
              </div>
              <p className="mt-1 font-sans text-[14px] font-medium text-fg-muted">
                Estimate how many isolated agents can code and test side-by-side at{" "}
                <strong className="text-ink">$0/mo</strong>.
              </p>
            </div>
            <span className="sk-badge shrink-0 text-[16px]">
              <span>$0 / mo</span>
            </span>
          </div>

          <div className="mt-3">
            <SakugaSlider
              min={1}
              max={8}
              step={1}
              value={vms}
              onChange={setVms}
              formatValue={(v) => `${v} VM${v === 1 ? "" : "s"}`}
              label="Concurrent microVMs"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t-[1.5px] border-line pt-4">
            <SakugaToggle
              checked={warmPool}
              onChange={(next) => {
                setWarmPool(next);
                showSakugaToast(next ? "Warm pool mode enabled (~32 ms)" : "Cold boot mode (~1.2 s)");
              }}
              label="Warm pool"
              hint={`Uses ${ramGb} GB RAM · ${estMs} boot`}
            />
          </div>
        </div>
      </div>

      {/* Inkworks Multi-VM Scrubbable Cycle Chart & X-Y Throughput Loop */}
      <div ref={chartCardRef} className="sk-cel-card relative min-w-0 overflow-hidden p-5 sm:p-6">
        <BorderBeam duration={18} size={220} colorFrom="#2f7de1" colorTo="#ff5fa8" />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-[1.5px] border-line pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-[19px] leading-tight font-extrabold tracking-[-0.02em] text-ink sm:text-[20px]">
                Multi-VM cycle timeline &amp; throughput loop
              </h3>
              <span className="kx-para bg-chip px-2.5 py-0.5 font-mono text-[11px] font-bold text-pri-deep shadow-[2px_2px_0_var(--sk-soft)]">
                <span className="kx-unskew">
                  {vms} parallel · {modeModeLabel}
                </span>
              </span>
            </div>
            <p className="mt-1 font-mono text-[12px] text-fg-dim">
              Drag timeline horizontally to scrub cycle phases · click any SBX row to track its live curve
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setChartPlaying((p) => !p)}
              aria-pressed={chartPlaying}
              className={cn(
                "kx-para kx-para-hover cursor-pointer px-3 py-1 font-mono text-[11.5px] font-bold",
                chartPlaying ? "bg-ink text-white" : "bg-bg text-ink",
              )}
            >
              <span className="kx-unskew">{chartPlaying ? "Pause scrubber" : "Play scrubber"}</span>
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="kx-notes-paper min-w-0 rounded-[12px] border-[1.5px] border-line p-3.5 sm:p-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold tracking-[0.06em] text-fg-dim uppercase">
                Parallel Pool Schedule (SBX 1–{vms})
              </span>
              <ul className="flex flex-wrap gap-3 font-mono text-[10.5px] text-ink">
                {poolPhases.map((p) => (
                  <li key={p.short} className="inline-flex items-center gap-1.5">
                    <i className="inline-block h-2 w-3 rounded-[2px]" style={{ backgroundColor: p.color }} />
                    <span>{p.nick}</span>
                  </li>
                ))}
              </ul>
            </div>

            <InkworksCycleChart
              theta={chartTheta}
              focus={clampedFocus}
              rowLabels={rowLabels}
              offsets={offsets}
              phases={poolPhases}
              bounds={cycleBounds}
              markers={warmPool ? [{ at: 48, kind: "tick" }, { at: 185, kind: "spark" }] : [{ at: 215, kind: "spark" }]}
              onScrub={(next) => {
                setChartPlaying(false);
                setChartTheta(mod(next, 360));
              }}
              onSelectFocus={setFocusVm}
            />
          </div>

          <div className="kx-notes-paper min-w-0 rounded-[12px] border-[1.5px] border-line p-3.5 sm:p-4">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] font-bold text-fg-dim">
              <span className="tracking-[0.06em] uppercase">Throughput vs Boot Load</span>
              <span className="text-pri-deep">SBX {clampedFocus + 1} · {Math.round(focusedPhi)}°</span>
            </div>
            <InkworksLoopPlot
              theta={chartTheta}
              phiFocused={focusedPhi}
              input={vms / 8}
              yUnit="ops/s"
              xTicks={["0° init", "pool cycle", "360°"]}
              yMin={120}
              evaluateX={(p) => 0.08 + 0.84 * ((p >= 360 ? 360 : mod(p, 360)) / 360)}
              evaluateY={(p, load) => {
                const ph = p >= 360 ? 359.999 : mod(p, 360);
                const poolFactor = warmPool ? 1.0 : 0.42;
                const scale = (28 + 92 * load) * poolFactor;
                if (ph < 120) return scale * (0.35 + 0.65 * smooth(20, 115, ph));
                if (ph < 290) return scale * (0.92 + 0.14 * Math.sin(((ph - 120) / 170) * Math.PI));
                return scale * (0.9 - 0.52 * smooth(290, 355, ph));
              }}
            />
            <div className="mt-2 flex items-center justify-between border-t border-line pt-2 font-mono text-[11px] font-semibold text-ink/80">
              <span>Headroom: {ramGb} GB isolated</span>
              <span className="text-pri-deep">{estMs} spawn target</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
