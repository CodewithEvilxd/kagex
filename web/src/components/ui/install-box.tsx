"use client";

import { useState, useSyncExternalStore } from "react";
import { site } from "@/site.config";
import { BorderBeam } from "@/components/ui/border-beam";
import { CopyButton, useCopy } from "@/components/ui/copy-button";
import { cn } from "@/lib/utils";

type InstallOS = "macos" | "windows" | "linux";

function subscribeNoop() {
  return () => {};
}

function getClientOS(): InstallOS {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent.toLowerCase() : "";
  if (ua.includes("windows")) return "windows";
  if (ua.includes("linux") && !ua.includes("android")) return "linux";
  return "macos";
}

function getServerOS(): InstallOS {
  return "macos";
}

const OS_TABS: { id: InstallOS; label: string; prompt: string; note: string }[] = [
  { id: "macos", label: "macOS", prompt: "$", note: "Apple Silicon (macOS 14+ · Virtualization.framework)" },
  { id: "windows", label: "Windows", prompt: "PS>", note: "Windows 10/11 (WSL2 + Firecracker KVM · non-admin)" },
  { id: "linux", label: "Linux", prompt: "$", note: "x86_64 / arm64 (/dev/kvm · Firecracker)" },
];

function Command({ text }: { text: string }) {
  return (
    <>
      {text.split(/(<[^>]+>)/g).map((p, i) =>
        p.startsWith("<") ? (
          <span key={i} className="font-semibold text-pri-deep">
            {p}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export function InstallBox({ id, className }: { id?: string; className?: string }) {
  const detectedOS = useSyncExternalStore(subscribeNoop, getClientOS, getServerOS);
  const [selectedOS, setSelectedOS] = useState<InstallOS | null>(null);
  const os = selectedOS ?? detectedOS;

  const current = OS_TABS.find((t) => t.id === os) ?? OS_TABS[0];
  const lines = site.install[os];
  const { copied, copy } = useCopy(lines.join("\n"), `Copied ${current.label} install steps!`);

  return (
    <div id={id} className={cn("sk-cel-card relative w-full min-w-0 max-w-full p-5 sm:p-6", className)}>
      <BorderBeam duration={12} size={220} />
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div role="tablist" aria-label="Operating system install commands" className="flex items-end gap-1.5">
          {OS_TABS.map((t) => {
            const active = t.id === os;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedOS(t.id)}
                className={cn(
                  "inline-flex h-8 cursor-pointer items-center rounded-t-[10px] border-[2.6px] border-b-0 px-3.5 font-display text-[13.5px] leading-none font-extrabold transition-colors outline-none focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-acc",
                  active
                    ? "border-ink bg-pri text-white"
                    : "border-line bg-page text-fg-muted hover:border-ink hover:bg-chip hover:text-ink",
                )}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <span className="pb-1.5 font-mono text-[11px] font-medium text-fg-dim">{current.note}</span>
      </div>
      <div className="flex min-w-0 items-start gap-3 rounded-b-[12px] rounded-tr-[12px] border-[2.6px] border-ink bg-chip py-3.5 pr-3.5 pl-4">
        <div
          tabIndex={0}
          role="region"
          aria-label={`Install commands for ${current.label}`}
          className="kx-scroll kx-fade-right min-w-0 flex-1 overflow-x-auto focus-visible:outline-offset-4"
        >
          <pre className="w-max pr-8 font-mono text-[13.5px] leading-[1.75] font-medium text-ink">
            {lines.map((line) => (
              <div key={line}>
                <span className="mr-3 font-bold text-acc select-none">{current.prompt}</span>
                <Command text={line} />
              </div>
            ))}
          </pre>
        </div>
        <CopyButton
          copied={copied}
          onCopy={copy}
          label={`${current.label} install commands`}
          className="mt-0.5 shrink-0"
        />
      </div>
    </div>
  );
}
