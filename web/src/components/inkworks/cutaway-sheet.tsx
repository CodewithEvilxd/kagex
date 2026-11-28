"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { INITIAL_KAGEX_SIM, type KagexSimState, runKagexCommand, type SimExecResult } from "@/lib/kagex-sim";
import { InkworksCycleChart, InkworksGauge, InkworksLoopPlot } from "./inkworks-charts";
import { CAMERA_PRESETS, type CameraPresetKey, KAGEX_META, KAGEX_PHASES } from "./kagex-cutaway";
import { applySimEffect, KagexCliBar, KagexSimDrawer } from "./kagex-sim-ui";
import {
  InkworksStage,
  type InkworksCalloutInfo,
  type InkworksSnapshot,
  type InkworksStageHandle,
} from "./inkworks-stage";

const ZONE_COLS = ["1", "2", "3", "4", "5", "6", "7", "8"];
const ZONE_ROWS = ["A", "B", "C", "D", "E"];

/** Custom Kagex MK-IV Engineering Drafting Sheet & Figure View (/cutaway?layout=sheet|figure). */
export function CutawaySheet() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialLayout = searchParams.get("layout") === "figure" ? "figure" : "sheet";
  const [layout, setLayout] = useState<"sheet" | "figure">(initialLayout);

  const stageRef = useRef<InkworksStageHandle | null>(null);
  const [snap, setSnap] = useState<InkworksSnapshot>({
    theta: KAGEX_META.start,
    phiFocused: KAGEX_META.start,
    phase: 0,
    rate: KAGEX_META.driver.start,
    focus: 0,
    playing: true,
    activeCallout: null,
    readouts: [
      { label: "Cycle angle", text: `${KAGEX_META.start}° / 360°` },
      { label: "Focused blade", text: "sbx_7f3", cls: "on" },
      { label: "CoW overlay", text: "17% warm" },
      { label: "Firewall shutter", text: "armed" },
      { label: "Probes blocked", text: "0 denied" },
      { label: "Ghost keys", text: "Host Enclave Only" },
    ],
  });
  const [slow, setSlow] = useState<number>(KAGEX_META.defaultSpeed);
  const [inputPct, setInputPct] = useState<number>(Math.round(KAGEX_META.driver.input * 100));
  const [camPreset, setCamPreset] = useState<CameraPresetKey>("iso");
  const [burst, setBurst] = useState(false);
  const [showCasing, setShowCasing] = useState(true);
  const [showFlow, setShowFlow] = useState(true);
  const [showCallouts, setShowCallouts] = useState(true);
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [selectedCallout, setSelectedCallout] = useState<InkworksCalloutInfo | null>(null);
  const [sim, setSim] = useState<KagexSimState>(INITIAL_KAGEX_SIM);
  const [blockATab, setBlockATab] = useState<"trace" | "policy" | "diff">("trace");
  const [lastCmd, setLastCmd] = useState<string>("sandboxctl doctor");
  const [events, setEvents] = useState<{ id: number; tag: string; tone: "ok" | "block" | "info"; msg: string }[]>([
    { id: 1, tag: "ready", tone: "info", msg: "3 warm microVMs armed over vsock · type cmd or click #1–10" },
  ]);

  const phase = KAGEX_PHASES[snap.phase] ?? KAGEX_PHASES[0];
  const podId = KAGEX_META.instances.ids[snap.focus] ?? "sbx_7f3";

  const pushEvent = useCallback((tag: string, tone: "ok" | "block" | "info", msg: string) => {
    setEvents((prev) => [{ id: Date.now() + prev.length, tag, tone, msg }, ...prev].slice(0, 3));
  }, []);

  const handleReady = useCallback((h: InkworksStageHandle) => {
    stageRef.current = h;
  }, []);

  const switchLayout = (next: "sheet" | "figure") => {
    setLayout(next);
    router.replace(`/cutaway?layout=${next}`, { scroll: false });
  };

  const selectCam = (preset: CameraPresetKey) => {
    setCamPreset(preset);
    stageRef.current?.setPreset(preset);
  };

  const toggleBurst = () => {
    const next = !burst;
    setBurst(next);
    setInputPct(next ? 92 : Math.round(KAGEX_META.driver.input * 100));
    stageRef.current?.setBurst(next);
    pushEvent(next ? "burst x3" : "1x load", "info", next ? "All 3 blades throttled to 92% parallel load" : "Normal cadence restored");
  };

  const applySheetResult = (res: SimExecResult) => {
    setSim(res.state);
    setLastCmd(res.cmd);
    setSelectedCallout(null);
    stageRef.current?.focusCallout(null);
    pushEvent(res.tag, res.tone, res.msg);
    applySimEffect(stageRef.current, res.effect, setCamPreset);
  };

  const handleCliRun = (rawCmd: string) => {
    applySheetResult(runKagexCommand(sim, rawCmd, snap.focus));
  };

  const runAction = (action: "run" | "allow" | "block" | "undo") => {
    const cmd =
      action === "run"
        ? "exec -- npm test"
        : action === "allow"
          ? "curl api.github.com"
          : action === "block"
            ? "curl 169.254.169.254"
            : "undo";
    handleCliRun(cmd);
  };

  const toggleLayer = (key: "casing" | "flow" | "callouts" | "orbit") => {
    if (key === "casing") {
      const next = !showCasing;
      setShowCasing(next);
      stageRef.current?.setLayer("casing", next);
    } else if (key === "flow") {
      const next = !showFlow;
      setShowFlow(next);
      stageRef.current?.setLayer("flow", next);
    } else if (key === "callouts") {
      const next = !showCallouts;
      setShowCallouts(next);
      stageRef.current?.setLayer("callouts", next);
    } else {
      const next = !autoOrbit;
      setAutoOrbit(next);
      stageRef.current?.setLayer("orbit", next);
    }
  };

  const layerControls: { key: "casing" | "flow" | "callouts" | "orbit"; label: string; on: boolean }[] = [
    { key: "casing", label: "Host Cage", on: showCasing },
    { key: "flow", label: "Packets", on: showFlow },
    { key: "callouts", label: "Labels", on: showCallouts },
    { key: "orbit", label: "Orbit", on: autoOrbit },
  ];

  const renderTransport = () => (
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      <button
        type="button"
        aria-label="Back one phase"
        onClick={() => stageRef.current?.stepPhase(-1)}
        className="grid size-8 cursor-pointer place-items-center rounded-full border-[1.6px] border-ink bg-bg text-ink hover:bg-chip"
      >
        <svg viewBox="0 0 24 24" className="size-3.5 fill-none stroke-current stroke-[1.9]" aria-hidden="true">
          <path d="M6 5v14M19 5 9 12l10 7z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <button
        type="button"
        aria-label={snap.playing ? "Pause" : "Play"}
        onClick={() => stageRef.current?.setPlaying(!snap.playing)}
        className="grid size-10 cursor-pointer place-items-center rounded-full border-[1.8px] border-ink bg-ink text-white shadow-[2px_2px_0_var(--sk-soft)] transition-transform active:scale-95"
      >
        {snap.playing ? (
          <svg viewBox="0 0 24 24" className="size-4 fill-current stroke-current stroke-[1.8]" aria-hidden="true">
            <path d="M8 5v14M16 5v14" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="size-4 fill-current stroke-current stroke-[1.8]" aria-hidden="true">
            <path d="M7 5l12 7-12 7z" />
          </svg>
        )}
      </button>
      <button
        type="button"
        aria-label="Forward one phase"
        onClick={() => stageRef.current?.stepPhase(1)}
        className="grid size-8 cursor-pointer place-items-center rounded-full border-[1.6px] border-ink bg-bg text-ink hover:bg-chip"
      >
        <svg viewBox="0 0 24 24" className="size-3.5 fill-none stroke-current stroke-[1.9]" aria-hidden="true">
          <path d="M18 5v14M5 5l10 7-10 7z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <button
        type="button"
        onClick={() => runAction("run")}
        className="cursor-pointer rounded-[5px] border-[1.4px] border-ink bg-chip px-2 py-1 font-mono text-[10px] font-bold text-ink transition-colors hover:bg-pri hover:text-white"
      >
        ▸ Run
      </button>
      <button
        type="button"
        onClick={() => runAction("allow")}
        className="cursor-pointer rounded-[5px] border-[1.4px] border-emerald-600 bg-emerald-50 px-2 py-1 font-mono text-[10px] font-bold text-emerald-800 transition-colors hover:bg-emerald-600 hover:text-white"
      >
        ✓ Allow
      </button>
      <button
        type="button"
        onClick={() => runAction("block")}
        className="cursor-pointer rounded-[5px] border-[1.4px] border-red bg-bg px-2 py-1 font-mono text-[10px] font-bold text-red transition-colors hover:bg-red hover:text-white"
      >
        Block Probe
      </button>
      <button
        type="button"
        onClick={() => runAction("undo")}
        className="cursor-pointer rounded-[5px] border-[1.4px] border-pri-deep bg-bg px-2 py-1 font-mono text-[10px] font-bold text-pri-deep transition-colors hover:bg-pri-deep hover:text-white"
      >
        ↺ Undo
      </button>
      <button
        type="button"
        aria-pressed={burst}
        onClick={toggleBurst}
        className={cn(
          "kx-para cursor-pointer px-2.5 py-1 font-mono text-[10.5px] font-bold shadow-[2px_2px_0_var(--sk-soft)]",
          burst ? "bg-pri text-white" : "bg-bg text-ink hover:bg-chip",
        )}
      >
        <span className="kx-unskew">Burst x3</span>
      </button>
    </div>
  );

  if (layout === "figure") {
    return (
      <div className="relative min-h-screen overflow-hidden bg-chip p-2 sm:p-4">
        <div className="kx-notes-paper relative flex min-h-[calc(100vh-1rem)] flex-col justify-between overflow-hidden rounded-[18px] border-[2px] border-ink bg-bg p-4 shadow-[6px_7px_0_var(--sk-soft)] sm:min-h-[calc(100vh-2rem)] sm:p-6">
          <div className="pointer-events-none absolute inset-0">
            <InkworksStage
              mode="figure"
              showCallouts={showCallouts}
              showCasing={showCasing}
              showFlow={showFlow}
              autoOrbit={autoOrbit}
              onReady={handleReady}
              onSnapshot={setSnap}
              onSelectFocus={(idx) => {
                const id = KAGEX_META.instances.ids[idx];
                pushEvent("focus", "info", `Locked onto ${id} blade`);
              }}
              onSelectCallout={(info) => {
                setSelectedCallout(info);
                if (info) {
                  setCamPreset(info.cam);
                  pushEvent(`#${info.n} spec`, "info", `${info.name}: ${info.summary}`);
                }
              }}
              onFirewallProbe={() => {
                pushEvent("403 deny", "block", "Firewall shutter deflected unauthorized probe");
              }}
              className="pointer-events-auto"
            />
          </div>

          <header className="pointer-events-none relative z-10 flex flex-wrap items-start justify-between gap-4">
            <div className="pointer-events-auto font-mono text-[11.5px] text-fg-dim">
              <div>
                <b className="font-bold text-ink">Shown at 1/{slow} speed</b> ·{" "}
                <span>{snap.playing ? "running" : "paused"}</span>
              </div>
              <div
                className="kx-para mt-2 px-3 py-1 text-[11px] font-bold text-white shadow-[3px_3px_0_var(--sk-soft)]"
                style={{ backgroundColor: phase.color }}
              >
                <span className="kx-unskew gap-1.5">
                  <span>{KAGEX_META.instances.ids[snap.focus]} ·</span>
                  <span>{phase.name}</span>
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1 font-mono text-[10px]">
                {(Object.keys(CAMERA_PRESETS) as CameraPresetKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => selectCam(key)}
                    className={cn(
                      "cursor-pointer rounded-[5px] border-[1.4px] border-ink px-2 py-0.5 font-bold",
                      camPreset === key ? "bg-ink text-white" : "bg-bg/95 text-fg-muted hover:text-ink",
                    )}
                  >
                    {CAMERA_PRESETS[key].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pointer-events-auto flex flex-col items-end gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/"
                  className="kx-para bg-bg px-2.5 py-1 font-mono text-[11px] font-bold text-ink hover:bg-chip"
                >
                  <span className="kx-unskew">← Back</span>
                </Link>
                <button
                  type="button"
                  onClick={() => switchLayout("sheet")}
                  className="kx-para cursor-pointer bg-pri px-2.5 py-1 font-mono text-[11px] font-bold text-white hover:bg-pri-deep"
                >
                  <span className="kx-unskew">Sheet Layout</span>
                </button>
              </div>
              <h1 className="font-hand text-[26px] leading-none font-bold text-ink sm:text-[32px]">
                How <span className="text-red underline decoration-acc">Kagex</span> shields every agent run
              </h1>
              <div className="flex flex-wrap justify-end gap-3 font-sans text-[12px] font-semibold">
                {layerControls.map((l) => (
                  <button
                    key={l.key}
                    type="button"
                    aria-pressed={l.on}
                    onClick={() => toggleLayer(l.key)}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5",
                      l.on ? "text-ink" : "text-fg-dim",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-block size-3 border-[1.4px] border-current",
                        l.on && "bg-ink shadow-[inset_0_0_0_2px_#fff]",
                      )}
                    />
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
          </header>

          <footer className="pointer-events-auto relative z-10 mt-auto flex flex-wrap items-center gap-3 pt-4">
            {renderTransport()}
            <div className="kx-para bg-bg p-0.5 font-mono text-[11px]">
              <div className="kx-unskew">
                {KAGEX_META.speeds.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => {
                      setSlow(sp);
                      stageRef.current?.setSlow(sp);
                    }}
                    className={cn(
                      "cursor-pointer px-2.5 py-1 font-bold [&+&]:border-l [&+&]:border-line",
                      slow === sp ? "bg-ink text-white" : "text-fg-muted hover:text-ink",
                    )}
                  >
                    {sp === 1 ? "1x" : `1/${sp}`}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center gap-2 font-mono text-[11px] font-bold text-ink">
              <span>Rate</span>
              <input
                type="range"
                min={0}
                max={100}
                value={inputPct}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setBurst(false);
                  setInputPct(v);
                  stageRef.current?.setInput(v / 100);
                }}
                className="w-28 accent-ink"
              />
              <span className="tabular-nums">{KAGEX_META.driver.inputFormat(inputPct / 100)}</span>
            </label>
            <span className="ml-auto hidden font-mono text-[11px] text-fg-dim sm:inline">Drag to orbit · click blade to focus</span>
          </footer>
        </div>
      </div>
    );
  }

  return (
    <div className="kx-notes-paper relative min-h-screen overflow-x-clip bg-bg text-ink">
      {/* Custom Kagex Engineering Border with 1..8 and A..E zones */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-2.5 z-10 hidden border border-line lg:block">
        <div className="absolute inset-4.5 border-[1.8px] border-ink" />
        <div className="absolute inset-x-4.5 top-0 flex h-4.5 items-center font-mono text-[10px] font-semibold text-fg-dim">
          {ZONE_COLS.map((z) => (
            <span key={z} className="flex-1 text-center [&+&]:border-l [&+&]:border-line">
              {z}
            </span>
          ))}
        </div>
        <div className="absolute inset-x-4.5 bottom-0 flex h-4.5 items-center font-mono text-[10px] font-semibold text-fg-dim">
          {ZONE_COLS.map((z) => (
            <span key={z} className="flex-1 text-center [&+&]:border-l [&+&]:border-line">
              {z}
            </span>
          ))}
        </div>
        <div className="absolute inset-y-4.5 left-0 flex w-4.5 flex-col font-mono text-[10px] font-semibold text-fg-dim">
          {ZONE_ROWS.map((r) => (
            <span key={r} className="grid flex-1 place-items-center [&+&]:border-t [&+&]:border-line">
              {r}
            </span>
          ))}
        </div>
        <div className="absolute inset-y-4.5 right-0 flex w-4.5 flex-col font-mono text-[10px] font-semibold text-fg-dim">
          {ZONE_ROWS.map((r) => (
            <span key={r} className="grid flex-1 place-items-center [&+&]:border-t [&+&]:border-line">
              {r}
            </span>
          ))}
        </div>
      </div>

      {/* Full-bleed WebGL Stage behind UI columns on lg screens */}
      <div className="relative h-[420px] w-full border-b border-ink bg-bg/40 lg:fixed lg:inset-0 lg:z-0 lg:h-auto lg:border-b-0">
        <InkworksStage
          mode="sheet"
          showCallouts={showCallouts}
          showCasing={showCasing}
          showFlow={showFlow}
          autoOrbit={autoOrbit}
          onReady={handleReady}
          onSnapshot={setSnap}
          onSelectFocus={(idx) => {
            const id = KAGEX_META.instances.ids[idx];
            pushEvent("focus", "info", `Locked onto ${id} blade`);
          }}
          onSelectCallout={(info) => {
            setSelectedCallout(info);
            if (info) {
              setCamPreset(info.cam);
              pushEvent(`#${info.n} spec`, "info", `${info.name}: ${info.summary}`);
            }
          }}
          onFirewallProbe={() => {
            pushEvent("403 deny", "block", "Firewall shutter deflected unauthorized probe");
          }}
        />
      </div>

      {/* Drafting Grid Columns A, B, C */}
      <div className="pointer-events-none relative z-20 mx-auto grid min-h-screen grid-cols-1 gap-3.5 p-4 lg:fixed lg:inset-[36px] lg:min-h-0 lg:grid-cols-[296px_1fr_276px] lg:grid-rows-[auto_auto_minmax(0,1fr)_auto] lg:gap-3 lg:p-0">
        {/* Top bar */}
        <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-line bg-bg/95 pb-2 xl:flex-nowrap lg:col-span-3 lg:row-start-1">
          <div className="flex min-w-0 items-center gap-2 font-mono text-[11px]">
            <Link href="/" className="kx-para shrink-0 bg-ink px-2.5 py-0.5 font-bold text-white hover:bg-pri-deep">
              <span className="kx-unskew">← Kagex</span>
            </Link>
            <b className="kx-para shrink-0 bg-chip px-2 py-0.5 tracking-[0.06em] text-pri-deep uppercase shadow-[2px_2px_0_var(--sk-acc)]">
              <span className="kx-unskew">{KAGEX_META.fig}</span>
            </b>
            <span className="hidden truncate text-fg-dim xl:inline 2xl:hidden">Kagex Hypervisor Plane</span>
            <span className="hidden truncate text-fg-dim sm:inline xl:hidden 2xl:inline">{KAGEX_META.caption}</span>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 font-sans text-[11px] font-semibold">
            <div className="hidden items-center gap-1 rounded-[6px] border border-line bg-chip/70 p-0.5 font-mono text-[10px] xl:flex">
              {(Object.keys(CAMERA_PRESETS) as CameraPresetKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => selectCam(key)}
                  className={cn(
                    "cursor-pointer rounded-[4px] px-1.5 py-0.5 font-bold transition-colors",
                    camPreset === key ? "bg-pri text-white" : "text-fg-dim hover:text-ink",
                  )}
                >
                  {CAMERA_PRESETS[key].label}
                </button>
              ))}
            </div>

            {layerControls.map((l) => (
              <button
                key={l.key}
                type="button"
                aria-pressed={l.on}
                onClick={() => toggleLayer(l.key)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5",
                  l.on ? "text-ink" : "text-fg-dim",
                )}
              >
                <span
                  className={cn(
                    "inline-block size-3 border-[1.4px] border-current",
                    l.on && "bg-ink shadow-[inset_0_0_0_2px_#fff]",
                  )}
                />
                {l.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => switchLayout("figure")}
              className="kx-para cursor-pointer bg-pri px-2.5 py-0.5 font-mono text-[11px] font-bold text-white hover:bg-pri-deep"
            >
              <span className="kx-unskew">Figure view</span>
            </button>
          </div>
        </header>

        {/* Masthead */}
        <div className="pointer-events-auto bg-bg/92 lg:col-start-1 lg:row-start-2">
          <h1 className="font-hand text-[26px] leading-[1.03] font-bold text-ink">
            How <span className="text-red underline decoration-acc">Kagex</span> shields every agent run
          </h1>
          <p className="mt-0.5 line-clamp-2 font-hand text-[13px] leading-[1.28] text-ink/75">{KAGEX_META.lede}</p>
        </div>

        {/* Block A: Phase Panel & Live Readouts */}
        <section className="pointer-events-auto self-start border-t-2 border-ink bg-bg/92 pt-1.5 lg:col-start-1 lg:row-start-3 lg:flex lg:max-h-full lg:flex-col lg:overflow-hidden">
          <div className="mb-1.5 flex shrink-0 items-center gap-2 font-mono text-[10.5px] font-bold tracking-[0.06em] text-fg-dim uppercase">
            <span className="grid size-[18px] place-items-center border border-ink bg-chip text-[9.5px] text-ink">A</span>
            <span>Hypervisor Blade</span>
            <div className="ml-auto flex border border-ink">
              {KAGEX_META.instances.ids.map((id, i) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => stageRef.current?.setFocus(i)}
                  className={cn(
                    "cursor-pointer px-2 py-0.5 font-mono text-[10.5px] [&+&]:border-l [&+&]:border-line",
                    snap.focus === i ? "bg-ink text-white" : "text-fg-dim hover:text-ink",
                  )}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="min-w-[36px] font-hand text-[32px] leading-none font-bold" style={{ color: phase.color }}>
              {String(snap.phase + 1).padStart(2, "0")}
            </div>
            <div>
              <div className="font-hand text-[19px] leading-tight font-bold text-ink">{phase.name}</div>
              <div className="font-mono text-[10px] font-bold" style={{ color: phase.color }}>
                &quot;{phase.nick}&quot;
              </div>
            </div>
          </div>
          <p className="mt-1 min-h-[40px] shrink-0 font-sans text-[11px] leading-[1.32] text-fg-muted">{phase.text}</p>

          <ol className="mt-1.5 grid shrink-0 grid-cols-4 border border-line">
            {KAGEX_PHASES.map((p, k) => (
              <li key={p.nick} className="[&+&]:border-l [&+&]:border-line">
                <button
                  type="button"
                  onClick={() => stageRef.current?.jumpTo(KAGEX_META.bounds[k] + 2, 0)}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-center gap-1 py-0.5 font-mono text-[10px] font-bold",
                    snap.phase === k ? "bg-ink text-white" : "text-fg-dim hover:text-ink",
                  )}
                >
                  <i className="size-2 rounded-full" style={{ backgroundColor: p.color }} />
                  {p.list}
                </button>
              </li>
            ))}
          </ol>

          <dl className="mt-1 shrink-0 font-mono text-[10px]">
            {snap.readouts.map((r) => (
              <div key={r.label} className="flex items-baseline justify-between border-b border-line/70 py-[2px]">
                <dt className="text-fg-dim">{r.label}</dt>
                <dd
                  className={cn(
                    "font-bold tabular-nums",
                    r.cls === "hot" ? "text-red" : r.cls === "on" ? "text-pri-deep" : "text-ink",
                  )}
                >
                  {r.text}
                </dd>
              </div>
            ))}
          </dl>

          {selectedCallout ? (
            <div className="mt-1.5 shrink-0 rounded-[7px] border-[1.5px] border-pri bg-chip/65 p-1.5 font-sans text-[10.5px]">
              <div className="flex items-center justify-between gap-1 font-mono text-[10px] font-bold text-ink">
                <span>
                  #{selectedCallout.n} {selectedCallout.name} · {selectedCallout.badge}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCallout(null);
                    stageRef.current?.focusCallout(null);
                    setCamPreset("iso");
                  }}
                  className="cursor-pointer rounded border border-line bg-bg px-1 text-[9.5px] hover:text-red"
                >
                  ×
                </button>
              </div>
              <p className="mt-0.5 leading-[1.3] text-fg-muted">{selectedCallout.summary}</p>
            </div>
          ) : (
            <div className="mt-1.5 shrink-0 font-mono text-[9.5px] font-bold tracking-[0.04em] text-fg-dim uppercase">
              Live trace · click any #1–10 part in 3D
            </div>
          )}

          <div className="mt-1.5 flex shrink-0 items-center justify-between gap-1 border-t border-line/70 pt-1.5 font-mono text-[10px] font-bold">
            <div className="flex gap-1">
              {(
                [
                  { id: "trace", label: "Trace" },
                  { id: "policy", label: `Policy (${sim.allowlist.length})` },
                  { id: "diff", label: `Diff (${sim.diffs.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBlockATab(t.id)}
                  className={cn(
                    "cursor-pointer rounded border px-1.5 py-0.5 transition-colors",
                    blockATab === t.id ? "border-ink bg-ink text-white" : "border-line bg-bg text-fg-dim hover:text-ink",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <span className="text-[9.5px] text-fg-dim">{podId}</span>
          </div>

          <div className="mt-1.5 min-h-0 flex-1 overflow-y-auto">
            {blockATab === "trace" ? (
              <ul className="space-y-1 font-mono text-[10px]">
                {events.slice(0, 2).map((ev) => (
                  <li key={ev.id} className="flex items-start gap-1.5 rounded bg-chip/40 px-1.5 py-1">
                    <span
                      className={cn(
                        "shrink-0 rounded px-1 py-0.2 text-[9px] font-extrabold text-white uppercase",
                        ev.tone === "ok" ? "bg-[#12b886]" : ev.tone === "block" ? "bg-red" : "bg-pri-deep",
                      )}
                    >
                      {ev.tag}
                    </span>
                    <span className="line-clamp-2 leading-[1.3] text-ink/85">{ev.msg}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="overflow-hidden rounded-[6px] border border-line">
                <KagexSimDrawer
                  mode={blockATab}
                  sim={sim}
                  focusIndex={snap.focus}
                  onExec={handleCliRun}
                  onProbe={applySheetResult}
                  onClose={() => setBlockATab("trace")}
                />
              </div>
            )}
          </div>
        </section>

        {/* Block B: Instruments, Gauge, X-Y Loop, Transport, Title Block */}
        <section className="pointer-events-auto flex min-h-0 flex-col border-t-2 border-ink bg-bg/92 pt-2 lg:col-start-3 lg:row-span-3 lg:row-start-2 lg:overflow-y-auto">
          <div className="mb-1.5 flex items-center gap-2 font-mono text-[10.5px] font-bold tracking-[0.06em] text-fg-dim uppercase">
            <span className="grid size-[18px] place-items-center border border-ink bg-chip text-[9.5px] text-ink">B</span>
            <span>Instruments</span>
          </div>

          <div className="mx-auto w-full max-w-[142px]">
            <InkworksGauge value={snap.rate} />
          </div>

          <div className="mt-1 font-mono text-[11px]">
            <div className="mb-0.5 flex justify-between font-bold text-ink">
              <label htmlFor="cutaway-rate">{KAGEX_META.driver.inputLabel}</label>
              <span className="tabular-nums">{KAGEX_META.driver.inputFormat(inputPct / 100)}</span>
            </div>
            <input
              id="cutaway-rate"
              type="range"
              min={0}
              max={100}
              value={inputPct}
              onChange={(e) => {
                const v = Number(e.target.value);
                setBurst(false);
                setInputPct(v);
                stageRef.current?.setInput(v / 100);
              }}
              className="w-full cursor-pointer accent-ink"
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between font-mono text-[11px]">
            <span className="font-bold text-fg-dim">Slow motion</span>
            <div className="flex border border-ink">
              {KAGEX_META.speeds.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => {
                    setSlow(sp);
                    stageRef.current?.setSlow(sp);
                  }}
                  className={cn(
                    "cursor-pointer px-2 py-0.5 font-bold [&+&]:border-l [&+&]:border-line",
                    slow === sp ? "bg-ink text-white" : "text-fg-dim hover:text-ink",
                  )}
                >
                  {sp === 1 ? "1x" : `1/${sp}`}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-2 border-t border-line pt-1.5">
            <div className="mb-0.5 flex justify-between font-mono text-[10.5px] font-bold text-ink">
              <span>{KAGEX_META.plot.label}</span>
              <span className="text-pri-deep">SBX {snap.focus + 1}</span>
            </div>
            <InkworksLoopPlot
              theta={snap.theta}
              phiFocused={snap.phiFocused}
              input={inputPct / 100}
              className="block aspect-[560/210] w-full"
            />
          </div>

          <div className="my-1.5">{renderTransport()}</div>

          {/* Kagex Engineering Title Block pinned at bottom */}
          <div className="mt-auto border-[1.8px] border-ink bg-chip/40 font-mono">
            <div className="flex items-baseline justify-between border-b border-ink px-2.5 py-1">
              <span className="text-[9px] tracking-[0.08em] text-fg-dim uppercase">Title</span>
              <b className="font-hand text-[16.5px] font-bold text-ink">{KAGEX_META.titleBlock.title}</b>
            </div>
            <div className="grid grid-cols-3 bg-bg text-[10.5px]">
              <div className="px-2 py-1">
                <span className="block text-[8px] text-fg-dim uppercase">Dwg no.</span>
                <b>{KAGEX_META.titleBlock.dwg}</b>
              </div>
              <div className="border-l border-line px-2 py-1">
                <span className="block text-[8px] text-fg-dim uppercase">Scale</span>
                <b>{KAGEX_META.titleBlock.scale}</b>
              </div>
              <div className="border-l border-line px-2 py-1">
                <span className="block text-[8px] text-fg-dim uppercase">Sheet</span>
                <b>1 / 1</b>
              </div>
            </div>
          </div>
        </section>

        {/* Block C: Scrubbable Multi-Row Pipeline Chart */}
        <section className="pointer-events-auto border-t-2 border-ink bg-bg/92 pt-1.5 lg:col-span-2 lg:col-start-1 lg:row-start-4">
          <div className="mb-0.5 flex flex-wrap items-center gap-2 font-mono text-[10.5px] font-bold tracking-[0.06em] text-fg-dim uppercase">
            <span className="grid size-[18px] place-items-center border border-ink bg-chip text-[9.5px] text-ink">C</span>
            <span>{KAGEX_META.chart.label}</span>
            <ul className="ml-auto hidden flex-wrap gap-3 text-[10.5px] font-normal tracking-normal normal-case sm:flex">
              {KAGEX_PHASES.map((p) => (
                <li key={p.nick} className="inline-flex items-center gap-1.5 text-ink">
                  <i className="inline-block h-2 w-3" style={{ backgroundColor: p.color }} />
                  {p.key}
                </li>
              ))}
            </ul>
          </div>
          <InkworksCycleChart
            theta={snap.theta}
            focus={snap.focus}
            rowLabels={[...KAGEX_META.instances.ids]}
            offsets={[...KAGEX_META.instances.offset]}
            onScrub={(next) => stageRef.current?.setTheta(next)}
            onSelectFocus={(idx) => stageRef.current?.setFocus(idx)}
          />
          <KagexCliBar
            compact
            value={lastCmd}
            onRun={handleCliRun}
            className="mt-0.5 rounded border border-line/80 bg-chip/45 px-2 py-0.5"
          />
        </section>
      </div>
    </div>
  );
}
