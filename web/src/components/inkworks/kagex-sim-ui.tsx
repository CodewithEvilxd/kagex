"use client";

import { useState } from "react";
import { probeHost, type KagexSimState, type SimEffect, type SimExecResult } from "@/lib/kagex-sim";
import { cn } from "@/lib/utils";
import type { InkworksStageHandle } from "./inkworks-stage";
import type { CameraPresetKey } from "./kagex-cutaway";

/** Syncs a simulated CLI / policy effect directly onto the 3D MK-IV cutaway stage & camera. */
export function applySimEffect(
  stage: InkworksStageHandle | null,
  effect: SimEffect,
  onCam?: (cam: CameraPresetKey) => void,
) {
  if (!stage) return;
  if (effect === "run") {
    onCam?.("blades");
    stage.triggerRunTask();
  } else if (effect === "allow") {
    onCam?.("firewall");
    stage.triggerAllow();
  } else if (effect === "block") {
    onCam?.("firewall");
    stage.triggerPurge();
  } else if (effect === "undo") {
    onCam?.("iso");
    stage.triggerDiffUndo();
  } else if (effect === "ingress") {
    onCam?.("ingress");
    stage.jumpTo(45, 0);
  }
}

const QUICK_CMDS = ["ls", "exec -- npm test", "curl api.github.com", "allow add pypi.org", "diff", "undo"];

/** Interactive `$ sandboxctl` shell REPL with Enter submit and quick clickable command chips. */
export function KagexCliBar({
  value,
  onRun,
  compact = false,
  className,
}: {
  value?: string;
  onRun: (rawCmd: string) => void;
  compact?: boolean;
  className?: string;
}) {
  const [draft, setDraft] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = draft.trim() || value || "sandboxctl doctor";
    onRun(cmd);
    setDraft("");
  };

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <form onSubmit={submit} className="flex min-w-0 items-center gap-1.5">
        <span className="shrink-0 font-mono text-[13px] font-extrabold text-acc select-none">$</span>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={value ? `${value} (or type help / ls / curl ...)` : "sandboxctl help"}
          aria-label="Run simulated sandboxctl command"
          className="min-w-0 flex-1 bg-transparent font-mono text-[12px] font-semibold text-ink placeholder:text-fg-dim/75 focus:outline-none sm:text-[12.5px]"
        />
        <button
          type="submit"
          className="shrink-0 cursor-pointer rounded-[6px] border-[1.4px] border-ink bg-ink px-2 py-0.5 font-mono text-[10px] font-bold text-white transition-colors hover:bg-pri-deep"
        >
          Run ↵
        </button>
      </form>
      {!compact && (
        <div className="flex flex-wrap items-center gap-1 font-mono text-[9.5px]">
          <span className="mr-0.5 font-bold text-fg-dim uppercase">Try:</span>
          {QUICK_CMDS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onRun(c)}
              className="cursor-pointer rounded border border-line bg-bg px-1.5 py-0.5 font-semibold text-ink/85 transition-colors hover:border-ink hover:bg-white hover:text-pri-deep"
            >
              {c}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Interactive Firewall Allowlist + Ghost Secrets & CoW Overlay Diff drawer panel. */
export function KagexSimDrawer({
  mode,
  sim,
  focusIndex,
  onExec,
  onProbe,
  onClose,
}: {
  mode: "policy" | "diff";
  sim: KagexSimState;
  focusIndex: number;
  onExec: (rawCmd: string) => void;
  onProbe: (res: SimExecResult) => void;
  onClose: () => void;
}) {
  const [newDomain, setNewDomain] = useState("");
  const podId = sim.vms[focusIndex]?.id ?? "sbx_7f3";

  if (mode === "policy") {
    return (
      <div className="border-t border-line/80 bg-chip/45 px-3.5 py-2.5 font-mono text-[10.5px] sm:px-4">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="font-bold tracking-[0.05em] text-ink uppercase">
            Egress Allowlist &amp; Ghost Secrets
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close policy drawer"
            className="cursor-pointer rounded border border-line bg-bg px-1.5 py-0.5 text-[10px] font-bold text-fg-dim hover:text-ink"
          >
            ×
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {sim.allowlist.map((host) => (
            <div key={host} className="inline-flex items-center gap-1 rounded-[5px] border border-emerald-600/70 bg-emerald-50 px-1.5 py-0.5 text-emerald-900">
              <span className="font-bold">{host}</span>
              <button
                type="button"
                onClick={() => onProbe(probeHost(sim, host, podId))}
                className="cursor-pointer rounded bg-emerald-600 px-1 text-[9px] font-bold text-white hover:bg-emerald-700"
                title={`Send test request from ${podId} to ${host}`}
              >
                Probe
              </button>
              <button
                type="button"
                onClick={() => onExec(`allow rm ${host}`)}
                aria-label={`Remove ${host}`}
                className="cursor-pointer px-0.5 text-[10px] font-bold text-emerald-800 hover:text-red"
              >
                ×
              </button>
            </div>
          ))}
          {sim.deniedCidrs.slice(0, 2).map((cidr) => (
            <div key={cidr} className="inline-flex items-center gap-1 rounded-[5px] border border-red/60 bg-bg px-1.5 py-0.5 text-red">
              <span className="font-bold">{cidr}</span>
              <button
                type="button"
                onClick={() => onProbe(probeHost(sim, cidr, podId))}
                className="cursor-pointer rounded bg-red px-1 text-[9px] font-bold text-white"
              >
                Probe
              </button>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newDomain.trim()) return;
            onExec(`allow add ${newDomain}`);
            setNewDomain("");
          }}
          className="mt-2 flex flex-wrap items-center gap-1.5"
        >
          <input
            type="text"
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            placeholder="pypi.org"
            aria-label="Allowlist domain to add"
            className="min-w-[110px] flex-1 rounded-[5px] border border-ink bg-bg px-2 py-0.5 text-[10.5px] font-semibold text-ink placeholder:text-fg-dim/70 focus:outline-none"
          />
          <button
            type="submit"
            className="cursor-pointer rounded-[5px] border border-ink bg-pri px-2 py-0.5 text-[10px] font-bold text-white hover:bg-pri-deep"
          >
            + Allow Host
          </button>
          <button
            type="button"
            onClick={() => onExec("secret set STRIPE_KEY")}
            className="cursor-pointer rounded-[5px] border border-ink bg-bg px-2 py-0.5 text-[10px] font-bold text-ink hover:bg-chip"
          >
            + Ghost Key
          </button>
        </form>

        <div className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
          {sim.secrets.slice(0, 2).map((sec) => (
            <div key={sec.key} className="flex flex-col rounded-[6px] border border-line bg-bg px-2 py-1 text-[9.5px]">
              <div className="flex justify-between font-bold text-ink">
                <span>${sec.key}</span>
                <span className="text-red">Host RAM Only</span>
              </div>
              <div className="mt-0.5 flex justify-between text-fg-dim">
                <span>Host: {sec.hostValue}</span>
                <span className="text-pri-deep">VM: {sec.placeholder}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-line/80 bg-chip/45 px-3.5 py-2.5 font-mono text-[10.5px] sm:px-4">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold tracking-[0.05em] text-ink uppercase">
          CoW Workspace Diff · {podId} ({sim.diffs.length} file{sim.diffs.length === 1 ? "" : "s"})
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onExec("apply")}
            className="cursor-pointer rounded-[5px] border border-emerald-600 bg-emerald-50 px-2 py-0.5 text-[9.5px] font-bold text-emerald-800 hover:bg-emerald-600 hover:text-white"
          >
            ✓ Apply
          </button>
          <button
            type="button"
            onClick={() => onExec("undo")}
            className="cursor-pointer rounded-[5px] border border-pri-deep bg-bg px-2 py-0.5 text-[9.5px] font-bold text-pri-deep hover:bg-pri-deep hover:text-white"
          >
            ↺ Undo
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close diff drawer"
            className="cursor-pointer rounded border border-line bg-bg px-1.5 py-0.5 text-[10px] font-bold text-fg-dim hover:text-ink"
          >
            ×
          </button>
        </div>
      </div>

      {sim.diffs.length === 0 ? (
        <div className="rounded-[6px] border border-line bg-bg px-2.5 py-2 text-[10px] text-fg-dim">
          Clean overlay — click <b>▸ Run Task</b> or run <code>exec -- npm test</code> to stage new edits inside {podId}.
        </div>
      ) : (
        <div className="space-y-1.5">
          {sim.diffs.slice(0, 2).map((d) => (
            <div key={d.file} className="overflow-hidden rounded-[6px] border border-line bg-bg">
              <div className="flex items-center justify-between border-b border-line/60 bg-chip/60 px-2 py-0.5 text-[9.5px] font-bold">
                <span className="truncate text-ink">{d.file}</span>
                <span className="shrink-0">
                  <span className="text-emerald-700">+{d.add}</span>{" "}
                  <span className="text-red">-{d.del}</span>
                </span>
              </div>
              <pre className="overflow-x-auto px-2 py-1 text-[9.5px] leading-[1.35]">
                {d.hunk.map((ln, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      ln.startsWith("+") ? "text-emerald-700" : ln.startsWith("-") ? "text-red" : "text-fg-dim",
                    )}
                  >
                    {ln}
                  </div>
                ))}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
