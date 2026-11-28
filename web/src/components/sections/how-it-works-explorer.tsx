"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  InkworksStage,
  type InkworksCalloutInfo,
  type InkworksSnapshot,
  type InkworksStageHandle,
} from "@/components/inkworks/inkworks-stage";
import { CAMERA_PRESETS, type CameraPresetKey, KAGEX_META, KAGEX_PHASES } from "@/components/inkworks/kagex-cutaway";
import { applySimEffect, KagexCliBar, KagexSimDrawer } from "@/components/inkworks/kagex-sim-ui";
import { AsciiDiagram } from "@/components/ui/ascii-diagram";
import { BoxFrame } from "@/components/ui/box-frame";
import { showSakugaToast } from "@/components/ui/sakuga-toast";
import { SakugaTooltip } from "@/components/ui/sakuga-tooltip";
import { INITIAL_KAGEX_SIM, type KagexSimState, runKagexCommand, type SimExecResult } from "@/lib/kagex-sim";
import { at, isReducedMotion, kira, ticks } from "@/lib/sakuga-fx";
import { cn } from "@/lib/utils";
import { ARCH } from "./diagram";

type StageKey = "ask" | "run" | "contain";

const STAGE_THETA: Record<StageKey, number> = {
  ask: 42,
  run: 132,
  contain: 215,
};

const STAGE_CAMERA: Record<StageKey, CameraPresetKey> = {
  ask: "ingress",
  run: "blades",
  contain: "firewall",
};

const STEPS: {
  key: StageKey;
  title: string;
  body: string;
  tip: string;
  cmd: string;
  caption: string;
}[] = [
  {
    key: "ask",
    title: "Connect",
    body: "Wire your IDE agent over MCP in one step, or drive sandboxes directly through Go, Python, and REST.",
    tip: "Works with Antigravity, Cursor, Claude Code & Codex over stdio MCP, or direct HTTP via Unix socket (macOS/Linux) and loopback bearer auth (Windows).",
    cmd: "sandboxctl mcp install antigravity",
    caption: "architecture · 01 mcp & http ingress",
  },
  {
    key: "run",
    title: "Isolate",
    body: "Kagex forks a warm Ubuntu 24.04 microVM in milliseconds and mirrors only the target workspace.",
    tip: "Over high-speed vsock with per-VM ext4 CoW rootfs, instant pause/resume, snapshot/fork, and full nested Docker support.",
    cmd: "sandboxctl exec sbx_7f3 -- npm test",
    caption: "architecture · 02 warm pool runtime",
  },
  {
    key: "contain",
    title: "Verify & Guard",
    body: "Traffic crosses an allowlist firewall that injects keys on trusted domains only—secrets never enter guest RAM.",
    tip: "Stored credentials appear as harmless placeholders inside guest env vars; edits stay isolated until you inspect diff and run apply / undo.",
    cmd: "sandboxctl allow api.github.com",
    caption: "architecture · 03 firewall & ghost secrets",
  },
];

export function HowItWorksExplorer() {
  const [active, setActive] = useState<StageKey | null>(null);
  const [viewMode, setViewMode] = useState<"cutaway" | "blueprint">("cutaway");
  const [webGLFailed, setWebGLFailed] = useState(false);

  const stageRef = useRef<InkworksStageHandle | null>(null);
  const [snap, setSnap] = useState<InkworksSnapshot>({
    theta: KAGEX_META.start,
    phiFocused: KAGEX_META.start,
    phase: 0,
    rate: KAGEX_META.driver.start,
    focus: 0,
    playing: true,
    activeCallout: null,
    readouts: [],
  });
  const [slow, setSlow] = useState<number>(KAGEX_META.defaultSpeed);
  const [camPreset, setCamPreset] = useState<CameraPresetKey>("iso");
  const [showCasing, setShowCasing] = useState(true);
  const [showFlow, setShowFlow] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [selectedCallout, setSelectedCallout] = useState<InkworksCalloutInfo | null>(null);
  const [sim, setSim] = useState<KagexSimState>(INITIAL_KAGEX_SIM);
  const [drawer, setDrawer] = useState<"policy" | "diff" | null>(null);
  const [missionCmd, setMissionCmd] = useState<string | null>(null);
  const [trace, setTrace] = useState<{ tag: string; tone: "ok" | "block" | "info"; msg: string }>({
    tag: "ready",
    tone: "info",
    msg: "3 warm microVMs armed · type any command below or click missions / #1–10",
  });

  const current = STEPS.find((s) => s.key === active);
  const effectiveView = webGLFailed ? "blueprint" : viewMode;
  const activePhase = KAGEX_PHASES[snap.phase] ?? KAGEX_PHASES[0];
  const podId = KAGEX_META.instances.ids[snap.focus] ?? "sbx_7f3";

  const handleReady = useCallback((h: InkworksStageHandle) => {
    stageRef.current = h;
  }, []);

  useEffect(() => {
    const onMatrixFocus = (ev: Event) => {
      const n = (ev as CustomEvent<number>).detail;
      if (!Number.isFinite(n)) return;
      setViewMode("cutaway");
      setTimeout(() => stageRef.current?.focusCallout(n), 80);
    };
    window.addEventListener("kagex:focus-callout", onMatrixFocus);
    return () => window.removeEventListener("kagex:focus-callout", onMatrixFocus);
  }, []);

  const selectCam = (preset: CameraPresetKey) => {
    setCamPreset(preset);
    stageRef.current?.setPreset(preset);
  };

  const applyResult = (res: SimExecResult) => {
    setSim(res.state);
    setMissionCmd(res.cmd);
    setTrace({ tag: res.tag, tone: res.tone, msg: res.msg });
    setSelectedCallout(null);
    stageRef.current?.focusCallout(null);
    if (res.effect === "run") setActive("run");
    else if (res.effect === "allow" || res.effect === "block") setActive("contain");
    else if (res.effect === "undo") setActive(null);
    applySimEffect(stageRef.current, res.effect, setCamPreset);
  };

  const handleCliRun = (rawCmd: string) => {
    const res = runKagexCommand(sim, rawCmd, snap.focus);
    applyResult(res);
    showSakugaToast(res.msg.slice(0, 58));
  };

  const runMission = (kind: "run" | "allow" | "block" | "undo") => {
    const cmd =
      kind === "run"
        ? "exec -- npm test"
        : kind === "allow"
          ? "curl api.github.com"
          : kind === "block"
            ? "curl 169.254.169.254"
            : "undo";
    handleCliRun(cmd);
  };

  const toggle = (key: StageKey, el: HTMLElement) => {
    const next = active === key ? null : key;
    setActive(next);
    setMissionCmd(null);
    if (next && stageRef.current && effectiveView === "cutaway") {
      stageRef.current.focusCallout(null);
      setSelectedCallout(null);
      stageRef.current.jumpTo(STAGE_THETA[next], 0);
      selectCam(STAGE_CAMERA[next]);
      setTrace({
        tag: `stage 0${next === "ask" ? 1 : next === "run" ? 2 : 3}`,
        tone: "info",
        msg: STEPS.find((s) => s.key === next)?.caption ?? "tracing microVM lifecycle",
      });
    } else if (!next && stageRef.current && effectiveView === "cutaway") {
      stageRef.current.setPlaying(true);
      selectCam("iso");
    }
    if (!isReducedMotion()) {
      const c = at(el);
      ticks(c.x, c.y - c.h / 2 - 4, { dir: -Math.PI / 2, n: 3, r: 4, len: 10 });
      if (next) kira(c.x + c.w / 2 - 14, c.y - c.h / 2 + 10, { r: 13, life: 0.65 });
    }
  };

  const viewToggle = (
    <div className="flex items-center gap-1.5">
      {!webGLFailed && (
        <div className="kx-para bg-bg p-0.5 font-hand text-[12.5px] font-bold shadow-[2px_2px_0_var(--sk-soft)]">
          <div className="kx-unskew gap-0.5">
            <button
              type="button"
              aria-pressed={effectiveView === "cutaway"}
              onClick={() => setViewMode("cutaway")}
              className={cn(
                "cursor-pointer rounded-[4px] px-2 py-0.5 transition-colors",
                effectiveView === "cutaway" ? "bg-pri text-white" : "text-fg-muted hover:text-ink",
              )}
            >
              3D Cutaway
            </button>
            <button
              type="button"
              aria-pressed={effectiveView === "blueprint"}
              onClick={() => setViewMode("blueprint")}
              className={cn(
                "cursor-pointer rounded-[4px] px-2 py-0.5 transition-colors",
                effectiveView === "blueprint" ? "bg-pri text-white" : "text-fg-muted hover:text-ink",
              )}
            >
              2D Notes
            </button>
          </div>
        </div>
      )}
      <span className="hidden sm:inline-flex">
        <Link
          href="/cutaway"
          className="kx-para kx-para-hover bg-bg px-2 py-0.5 font-hand text-[12.5px] font-bold text-pri-deep shadow-[2px_2px_0_var(--sk-soft)]"
          title="Open full Inkworks drafting sheet"
        >
          <span className="kx-unskew gap-1">
            <span>Full Sheet</span>
            <span aria-hidden="true">↗</span>
          </span>
        </Link>
      </span>
    </div>
  );

  return (
    <div className="mt-12 grid grid-cols-1 items-center gap-10 lg:mt-16 lg:grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)] lg:gap-14">
      <div className="min-w-0" data-reveal>
        <BoxFrame
          caption={current ? current.caption : "kagex · tap any stage, mission, or 3D part"}
          footerSlot={
            <KagexCliBar
              value={missionCmd ?? (current ? current.cmd : "sandboxctl doctor")}
              onRun={handleCliRun}
            />
          }
          status={{ label: current ? current.key : "isolated", tone: "running" }}
          headerExtra={viewToggle}
        >
          {effectiveView === "cutaway" ? (
            <div className="relative flex flex-col">
              {/* Top Inkworks figure status & layer bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-3.5 py-2 sm:px-4">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  <span
                    className="kx-para px-2 py-0.5 font-bold text-white shadow-[2px_2px_0_var(--sk-soft)]"
                    style={{ backgroundColor: activePhase.color }}
                  >
                    <span className="kx-unskew">
                      {KAGEX_META.instances.ids[snap.focus]} · {activePhase.name}
                    </span>
                  </span>
                  <span className="font-hand text-[13.5px] font-bold text-ink/75">
                    1/{slow} speed · {snap.playing ? "running" : "paused"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
                  {[
                    { key: "casing", label: "Host Cage", on: showCasing, set: setShowCasing },
                    { key: "flow", label: "Packets", on: showFlow, set: setShowFlow },
                    { key: "callouts", label: "Labels", on: showLabels, set: setShowLabels },
                  ].map((tog) => (
                    <button
                      key={tog.key}
                      type="button"
                      aria-pressed={tog.on}
                      onClick={() => {
                        const next = !tog.on;
                        tog.set(next);
                        stageRef.current?.setLayer(tog.key, next);
                      }}
                      className={cn(
                        "cursor-pointer rounded-[5px] border-[1.4px] border-ink px-1.5 py-0.5 font-bold transition-colors",
                        tog.on ? "bg-ink text-white" : "bg-bg text-fg-muted hover:text-ink",
                      )}
                    >
                      {tog.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3D WebGL Inkworks Canvas + De-overlapped Callouts */}
              <div className="relative h-[320px] w-full sm:h-[370px]">
                <InkworksStage
                  mode="embedded"
                  showCallouts={showLabels}
                  showCasing={showCasing}
                  showFlow={showFlow}
                  onReady={handleReady}
                  onSnapshot={setSnap}
                  onSelectFocus={(idx) => {
                    const id = KAGEX_META.instances.ids[idx];
                    setTrace({ tag: "focus", tone: "info", msg: `Locked telemetry cursor onto ${id}` });
                    showSakugaToast(`Focused ${id} blade`);
                  }}
                  onSelectCallout={(info) => {
                    setSelectedCallout(info);
                    if (info) setCamPreset(info.cam);
                  }}
                  onFirewallProbe={() => {
                    setTrace({
                      tag: "403 dropped",
                      tone: "block",
                      msg: `Armor shutter slammed shut on unauthorized probe from ${podId}`,
                    });
                    showSakugaToast("Allowlist Shield blocked unauthorized probe");
                  }}
                  onWebGLFail={() => setWebGLFailed(true)}
                />
              </div>

              {/* Selected 3D Subsystem Inspector Strip (when user clicks any #1–#10 pill) */}
              {selectedCallout && (
                <div className="flex items-start justify-between gap-2 border-t border-pri/40 bg-chip/70 px-3.5 py-2 font-sans text-[11.5px] sm:px-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] font-bold text-ink">
                      <span className="grid size-4 place-items-center rounded-full bg-pri-deep text-[9px] text-white">
                        {selectedCallout.n}
                      </span>
                      <span>{selectedCallout.name}</span>
                      <span className="rounded bg-bg px-1.5 py-0.5 text-[9.5px] text-pri-deep border border-line">
                        {selectedCallout.badge}
                      </span>
                    </div>
                    <p className="mt-0.5 leading-[1.35] text-fg-muted">{selectedCallout.summary}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Clear selected hardware part"
                    onClick={() => {
                      setSelectedCallout(null);
                      stageRef.current?.focusCallout(null);
                      setCamPreset("iso");
                    }}
                    className="shrink-0 cursor-pointer rounded border border-line bg-bg px-1.5 py-0.5 font-mono text-[10px] font-bold text-fg-dim hover:text-ink"
                  >
                    ×
                  </button>
                </div>
              )}

              {/* Live Sandbox Missions Strip (makes the 3D machine immediately executable!) */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 bg-bg px-3.5 py-1.5 sm:px-4">
                <span className="font-mono text-[10px] font-bold tracking-[0.06em] text-fg-dim uppercase">
                  Test Live VM
                </span>
                <div className="flex flex-wrap items-center gap-1 font-mono text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => runMission("run")}
                    className="cursor-pointer rounded-[5px] border-[1.3px] border-ink bg-chip px-2 py-0.5 text-ink transition-colors hover:bg-pri hover:text-white"
                  >
                    ▸ Run Task
                  </button>
                  <button
                    type="button"
                    onClick={() => runMission("allow")}
                    className="cursor-pointer rounded-[5px] border-[1.3px] border-emerald-600 bg-emerald-50 px-2 py-0.5 text-emerald-800 transition-colors hover:bg-emerald-600 hover:text-white"
                  >
                    ✓ Allow GitHub
                  </button>
                  <button
                    type="button"
                    onClick={() => runMission("block")}
                    className="cursor-pointer rounded-[5px] border-[1.3px] border-red bg-bg px-2 py-0.5 text-red transition-colors hover:bg-red hover:text-white"
                  >
                    ✕ Block Probe
                  </button>
                  <button
                    type="button"
                    onClick={() => runMission("undo")}
                    className="cursor-pointer rounded-[5px] border-[1.3px] border-pri-deep bg-bg px-2 py-0.5 text-pri-deep transition-colors hover:bg-pri-deep hover:text-white"
                  >
                    ↺ Undo Diff
                  </button>
                  <button
                    type="button"
                    aria-pressed={drawer === "policy"}
                    onClick={() => setDrawer((d) => (d === "policy" ? null : "policy"))}
                    className={cn(
                      "cursor-pointer rounded-[5px] border-[1.3px] px-2 py-0.5 transition-colors",
                      drawer === "policy"
                        ? "border-ink bg-ink text-white"
                        : "border-line bg-bg text-fg-muted hover:border-ink hover:text-ink",
                    )}
                  >
                    Policy ({sim.allowlist.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={drawer === "diff"}
                    onClick={() => setDrawer((d) => (d === "diff" ? null : "diff"))}
                    className={cn(
                      "cursor-pointer rounded-[5px] border-[1.3px] px-2 py-0.5 transition-colors",
                      drawer === "diff"
                        ? "border-ink bg-ink text-white"
                        : "border-line bg-bg text-fg-muted hover:border-ink hover:text-ink",
                    )}
                  >
                    Diff ({sim.diffs.length})
                  </button>
                </div>
              </div>

              {drawer && (
                <KagexSimDrawer
                  mode={drawer}
                  sim={sim}
                  focusIndex={snap.focus}
                  onExec={handleCliRun}
                  onProbe={(res) => {
                    applyResult(res);
                    showSakugaToast(res.msg.slice(0, 58));
                  }}
                  onClose={() => setDrawer(null)}
                />
              )}

              {/* Live Kernel & Firewall Telemetry Output Strip */}
              <div className="flex items-center gap-2 border-t border-line/60 bg-chip/25 px-3.5 py-1.5 font-mono text-[10.5px] sm:px-4">
                <span
                  className={cn(
                    "shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase",
                    trace.tone === "ok"
                      ? "bg-[#12b886] text-white"
                      : trace.tone === "block"
                        ? "bg-red text-white"
                        : "bg-pri-deep text-white",
                  )}
                >
                  {trace.tag}
                </span>
                <span className="min-w-0 truncate text-ink/85">{trace.msg}</span>
              </div>

              {/* Clean Camera Angle Presets Bar (non-overlapping on mobile & desktop) */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 bg-chip/35 px-3.5 py-1.5 sm:px-4">
                <span className="font-mono text-[10px] font-bold tracking-[0.06em] text-fg-dim uppercase">
                  Camera Angle
                </span>
                <div className="flex flex-wrap items-center gap-1 font-mono text-[10px] font-bold">
                  {(Object.keys(CAMERA_PRESETS) as CameraPresetKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => selectCam(key)}
                      className={cn(
                        "cursor-pointer rounded-[5px] border-[1.3px] px-1.5 py-0.5 whitespace-nowrap transition-colors",
                        camPreset === key
                          ? "border-pri bg-pri text-white shadow-[1.5px_1.5px_0_var(--sk-soft)]"
                          : "border-line bg-bg text-fg-muted hover:border-ink hover:text-ink",
                      )}
                    >
                      {CAMERA_PRESETS[key].label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Slim Inkworks figure transport & speed strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 bg-bg/80 px-3.5 py-2 sm:px-4">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous cycle phase"
                    onClick={() => stageRef.current?.stepPhase(-1)}
                    className="grid size-7 cursor-pointer place-items-center rounded-full border-[1.6px] border-ink bg-bg text-ink transition-colors hover:bg-chip"
                  >
                    <svg viewBox="0 0 24 24" className="size-3.5 fill-none stroke-current stroke-[2]" aria-hidden="true">
                      <path d="M6 5v14M19 5 9 12l10 7z" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    aria-label={snap.playing ? "Pause cycle" : "Play cycle"}
                    onClick={() => stageRef.current?.setPlaying(!snap.playing)}
                    className="grid size-8 cursor-pointer place-items-center rounded-full border-[1.8px] border-ink bg-ink text-white transition-transform active:scale-95"
                  >
                    {snap.playing ? (
                      <svg viewBox="0 0 24 24" className="size-3.5 fill-current stroke-current stroke-[2]" aria-hidden="true">
                        <path d="M8 5v14M16 5v14" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" className="size-3.5 fill-current stroke-current stroke-[2]" aria-hidden="true">
                        <path d="M7 5l12 7-12 7z" />
                      </svg>
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="Next cycle phase"
                    onClick={() => stageRef.current?.stepPhase(1)}
                    className="grid size-7 cursor-pointer place-items-center rounded-full border-[1.6px] border-ink bg-bg text-ink transition-colors hover:bg-chip"
                  >
                    <svg viewBox="0 0 24 24" className="size-3.5 fill-none stroke-current stroke-[2]" aria-hidden="true">
                      <path d="M18 5v14M5 5l10 7-10 7z" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>

                  <div className="ml-1 flex overflow-hidden rounded-[6px] border-[1.5px] border-ink font-mono text-[10.5px] font-bold">
                    {KAGEX_META.speeds.map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => {
                          setSlow(sp);
                          stageRef.current?.setSlow(sp);
                        }}
                        className={cn(
                          "cursor-pointer px-2 py-0.5 transition-colors [&+&]:border-l [&+&]:border-line",
                          slow === sp ? "bg-ink text-white" : "bg-bg text-fg-muted hover:text-ink",
                        )}
                      >
                        {sp === 1 ? "1x" : `1/${sp}`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
                  <div className="flex overflow-hidden rounded-[6px] border-[1.5px] border-ink font-bold" role="group" aria-label="Focus sandbox">
                    {KAGEX_META.instances.ids.map((id, idx) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => stageRef.current?.setFocus(idx)}
                        className={cn(
                          "cursor-pointer px-1.5 py-0.5 transition-colors [&+&]:border-l [&+&]:border-line",
                          snap.focus === idx ? "bg-pri text-white" : "bg-bg text-fg-muted hover:text-ink",
                        )}
                      >
                        {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="px-4 py-6 sm:px-6 sm:py-7">
              <AsciiDiagram lines={ARCH} scale={1.06} activeStage={active} className="mx-auto" />
            </div>
          )}

          <p className="sr-only">
            Antigravity, Cursor, Claude Code, and Codex connect over MCP (11 tools) to kagex-mcp, which calls
            sandboxd over HTTP on a Unix socket (macOS and Linux) or loopback bearer token (Windows). Your own code
            calls the Go, Python, or REST API directly. Kagex runs each sandbox as an isolated microVM over vsock, and
            all outbound traffic passes through the host allowlist firewall with placeholder-swapped ghost secrets.
          </p>
        </BoxFrame>
      </div>
      <ol className="grid min-w-0 gap-4" data-reveal>
        {STEPS.map((s, i) => {
          const isSelected = active === s.key;
          return (
            <li
              key={s.title}
              className={cn(
                "sk-card group relative flex min-w-0 items-start gap-4 p-5 transition-[border-color,box-shadow,transform,background-color] duration-150 sm:p-6",
                isSelected
                  ? "border-[3px] border-ink bg-chip/55 shadow-[6px_7px_0_var(--sk-soft)]"
                  : "hover:border-ink hover:shadow-[6px_7px_0_var(--sk-soft)]",
              )}
            >
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={(e) => toggle(s.key, e.currentTarget)}
                className="flex min-w-0 flex-1 cursor-pointer items-start gap-4 text-left outline-none focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-acc"
              >
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center justify-center rounded-[8px] border-[2.6px] border-ink px-3 py-1.5 font-hand text-[21px] leading-none font-bold -skew-x-10 shadow-[4px_4px_0_var(--sk-soft)] transition-colors",
                    isSelected ? "bg-pri text-white" : "bg-chip text-ink group-hover:bg-pri group-hover:text-white",
                  )}
                >
                  <span className="inline-block skew-x-10">{String(i + 1).padStart(2, "0")}</span>
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex items-center gap-2">
                    <h3 className="font-hand text-[22.5px] leading-[1.2] font-bold tracking-normal text-ink">
                      {s.title}
                    </h3>
                    {isSelected && (
                      <span className="kx-para bg-bg px-2.5 py-0.5 font-hand text-[13px] font-bold text-pri-deep shadow-[2px_2px_0_var(--sk-acc)]">
                        <span className="kx-unskew">tracing</span>
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 max-w-[360px] font-hand text-[16.5px] leading-[1.5] font-normal text-ink/75">
                    {s.body}
                  </p>
                </div>
              </button>
              <div className="shrink-0 pt-0.5">
                <SakugaTooltip label={`${s.title} details`} text={s.tip} />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
