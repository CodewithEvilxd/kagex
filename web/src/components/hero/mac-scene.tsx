"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PopButton } from "@/components/ui/pop-button";
import { showSakugaToast } from "@/components/ui/sakuga-toast";
import { at, burst, donut, hollow, isReducedMotion, kira, later, puff, sfx, shards, ticks } from "@/lib/sakuga-fx";
import { cn } from "@/lib/utils";
import type { MacSceneHandle } from "./mac-three";

const scheduleBoot = (fn: () => void) => {
  if (typeof window.requestIdleCallback === "function") return window.requestIdleCallback(fn, { timeout: 220 });
  return window.setTimeout(fn, 16);
};

type FleetRow = { id: string; cmd: string; out: string; blocked?: boolean };

const INITIAL_ROWS: FleetRow[] = [
  { id: "sbx_7f3", cmd: "sandboxctl create -w .", out: "✓ spawned in 32 ms from warm pool" },
  { id: "sbx_7f3", cmd: "npm test", out: "✓ 14 passed · isolated overlay rootfs" },
  { id: "sbx_2c9", cmd: "curl evil.example", out: "✗ 403 dropped by Kagex egress firewall", blocked: true },
];

const QUICK_WORKLOADS: { label: string; cmd: string; out: string; blocked?: boolean }[] = [
  { label: "npm test", cmd: "npm test", out: "✓ 18 passed in 110 ms · reversible diff" },
  { label: "python3", cmd: "python3 -c 'print(2**64)'", out: "✓ 18446744073709551616 · rootless guest" },
  { label: "curl block", cmd: "curl evil.example", out: "✗ 403 blocked by Kagex egress allowlist", blocked: true },
];

export function MacScene({ className }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const handle = useRef<MacSceneHandle | null>(null);
  const [ready, setReady] = useState(false);
  const [webGLFailed, setWebGLFailed] = useState(false);
  const [viewMode, setViewMode] = useState<"3d" | "cli">("3d");
  const [message, setMessage] = useState("");
  const [vmCount, setVmCount] = useState(2);
  const [rows, setRows] = useState<FleetRow[]>(INITIAL_ROWS);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let cancelled = false;
    let started = false;
    const begin = () => {
      if (started) return;
      started = true;
      scheduleBoot(async () => {
        const css = getComputedStyle(document.documentElement);
        const mono = `${css.getPropertyValue("--font-mono").trim() || "ui-monospace"}, ui-monospace, Menlo, monospace`;
        const sans = `${css.getPropertyValue("--font-sans").trim() || "system-ui"}, system-ui, sans-serif`;
        try {
          await document.fonts.load(`15px ${mono}`);
        } catch {
          // fall back to system fonts
        }
        const { startMacScene } = await import("./mac-three");
        if (cancelled) return;
        try {
          const h = await startMacScene({
            host: el,
            reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
            mono,
            sans,
            onSpawn: (title, count) => {
              setVmCount(count);
              setMessage(`Started sandbox ${title}. ${count} microVM${count === 1 ? "" : "s"} running.`);
              showSakugaToast(`Started ${title} (${count} running)`);
            },
            onReady: () => setReady(true),
          });
          if (cancelled) h.dispose();
          else handle.current = h;
        } catch {
          if (!cancelled) setWebGLFailed(true);
        }
      });
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        begin();
        io.disconnect();
      }
    });
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      handle.current?.dispose();
      handle.current = null;
    };
  }, []);

  const spawn = useCallback(
    (e?: React.MouseEvent<HTMLButtonElement>) => {
      if (e && !isReducedMotion()) {
        const c = at(e.currentTarget);
        burst(c.x, c.y, { r: 44, spikes: 13, life: 0.36 });
        shards(c.x, c.y, { n: 5, speed: 165, size: 5.5, life: 0.65, arc: Math.PI * 2 });
        puff(c.x - c.w / 2 - 4, c.y - 4, { size: 7.5, n: 3, vx: -18, vy: -12, life: 0.6 });
        kira(c.x + c.w / 2, c.y - c.h / 2, { r: 14, life: 0.7 });
        ticks(c.x, c.y - c.h / 2 - 4, { dir: -Math.PI / 2, n: 3, r: 4, len: 12 });
        sfx("pon", c.x + 16, c.y - 46, { size: 96, rot: -0.08, life: 0.78, ...hollow() });
        later(140, () => donut(c.x + 8, c.y - 34, { r: 18, vx: 20, vy: -38, life: 0.9 }));
      }
      const nextHex = `sbx_${((vmCount * 97 + 193) % 3840 + 256).toString(16)}`;
      setRows((prev) => [
        { id: nextHex, cmd: "sandboxctl create -w .", out: "✓ ready in 31 ms from warm pool" },
        ...prev.slice(0, 2),
      ]);
      if (handle.current) {
        handle.current.spawn();
        return;
      }
      setVmCount((c) => {
        const next = c + 1;
        showSakugaToast(`Started ${nextHex} (${next} running)`);
        return next;
      });
    },
    [vmCount],
  );

  const runWorkload = useCallback((w: (typeof QUICK_WORKLOADS)[number], e: React.MouseEvent<HTMLButtonElement>) => {
    if (!isReducedMotion()) {
      const c = at(e.currentTarget);
      ticks(c.x, c.y - c.h / 2 - 4, { dir: -Math.PI / 2, n: 2, r: 3, len: 10 });
    }
    setRows((prev) => [{ id: "sbx_7f3", cmd: w.cmd, out: w.out, blocked: w.blocked }, ...prev.slice(0, 2)]);
    showSakugaToast(w.blocked ? "Blocked egress outside allowlist" : `Ran ${w.label} in sbx_7f3`);
  }, []);

  const show3d = ready && viewMode === "3d";
  const showCli = webGLFailed || (ready && viewMode === "cli");

  const onKey = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      spawn();
    },
    [spawn],
  );

  return (
    <div className={cn("relative flex flex-col justify-between overflow-visible", className)}>
      {/* Open, unboxed hardware stage — the 3D iMac + Mac mini float directly on the page canvas */}
      <div className="relative min-h-0 flex-1 overflow-visible">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[6%] top-[6%] bottom-[8%] rounded-full bg-[radial-gradient(closest-side,rgb(184_179_255/0.34),rgb(220_218_240/0.14)_60%,transparent)] blur-xl"
        />

        {!ready && !webGLFailed && viewMode === "3d" && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3"
          >
            <div className="h-[190px] w-[280px] animate-pulse rounded-[18px] bg-chip/80 sm:h-[220px] sm:w-[330px]" />
            <div className="h-3.5 w-28 animate-pulse rounded-[6px] -skew-x-12 bg-chip" />
          </div>
        )}

        {/* Interactive CLI fleet mode (only mounted visually when user switches to Terminal or WebGL fails) */}
        <div
          aria-hidden={!showCli}
          className={cn(
            "relative z-10 flex h-full flex-col justify-center gap-3 rounded-[18px] border-[1.5px] border-line bg-page/90 p-4 font-mono text-[12.5px] leading-[1.5] backdrop-blur-sm transition-opacity duration-200 ease-(--kx-ease-out) sm:p-5",
            showCli ? "opacity-100" : "pointer-events-none invisible opacity-0",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-[0.06em] text-fg-dim uppercase">kagex · live fleet</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_WORKLOADS.map((w) => (
                <button
                  key={w.label}
                  type="button"
                  onClick={(e) => runWorkload(w, e)}
                  className="sk-pill h-7 bg-chip px-2.5 text-[11px] font-bold"
                >
                  <span className="kx-unskew">$ {w.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            {rows.map((row, idx) => (
              <div
                key={`${row.id}-${row.cmd}-${idx}`}
                className="rounded-[12px] border-[1.5px] border-line bg-chip/80 px-3.5 py-2.5 transition-colors hover:border-ink/40"
              >
                <div className="flex items-center justify-between text-[11px] font-medium text-fg-dim">
                  <span>{row.id} · ubuntu 24.04</span>
                  <span className="text-pri-deep">2 vCPU · 2 GB</span>
                </div>
                <div className="mt-1 truncate font-medium text-ink">
                  <span className="mr-2 font-bold text-acc">$</span>
                  {row.cmd}
                </div>
                <div className={cn("mt-0.5 truncate", row.blocked ? "font-semibold text-red" : "font-medium text-pri-deep")}>
                  {row.out}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Rotatable & clickable 3D iMac + Mac mini WebGL host */}
        <div
          ref={host}
          role="button"
          tabIndex={0}
          aria-label="Workstation and compute unit running sandbox microVMs. Drag to spin or press Enter to start another microVM."
          onKeyDown={onKey}
          className={cn(
            "absolute inset-0 z-10 outline-none transition-opacity duration-300 ease-(--kx-ease-out) focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-acc",
            show3d ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        />
      </div>

      {/* Unboxed floating hardware dock + spawn trigger underneath the PC */}
      <div className="relative z-20 mt-2 flex flex-col items-center gap-2">
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {ready && (
            <div className="kx-para bg-page/95 p-1 font-mono text-[11.5px]">
              <div className="kx-unskew gap-0.5">
                <button
                  type="button"
                  aria-pressed={viewMode === "3d"}
                  onClick={() => setViewMode("3d")}
                  className={cn(
                    "cursor-pointer rounded-[5px] px-2.5 py-1 font-bold -skew-x-6 transition-colors duration-150",
                    viewMode === "3d" ? "bg-pri text-white" : "text-fg-muted hover:text-ink",
                  )}
                >
                  <span className="inline-block skew-x-6">3D View</span>
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === "cli"}
                  onClick={() => setViewMode("cli")}
                  className={cn(
                    "cursor-pointer rounded-[5px] px-2.5 py-1 font-bold -skew-x-6 transition-colors duration-150",
                    viewMode === "cli" ? "bg-pri text-white" : "text-fg-muted hover:text-ink",
                  )}
                >
                  <span className="inline-block skew-x-6">Terminal</span>
                </button>
                <span aria-hidden="true" className="mx-1.5 h-3.5 w-[1.5px] bg-line" />
                <span className="pr-2 font-bold text-pri-deep">
                  {vmCount} running · $0
                </span>
              </div>
            </div>
          )}

          <PopButton
            tone="primary"
            onClick={spawn}
            className="mb-1 h-9 px-4 font-mono text-[12px]"
          >
            + Launch microVM
          </PopButton>
        </div>

        <p className="text-center font-mono text-[11.5px] font-medium text-fg-dim">
          {viewMode === "3d"
            ? "Click screen to spawn a microVM · drag hardware to orbit 360°"
            : "Pick any sample workload or launch a clean sandbox"}
        </p>
      </div>

      <p className="sr-only" aria-live="polite">
        {message}
      </p>
    </div>
  );
}
