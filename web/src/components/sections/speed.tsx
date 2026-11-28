import { Accent, Section, SectionHeader } from "@/components/ui/section-header";
import { StatRow } from "@/components/ui/stat-row";
import { SpeedLab } from "./speed-lab";

export function Speed() {
  return (
    <Section id="speed" labelledBy="speed-title">
      <SectionHeader
        id="speed-title"
        eyebrow="Instant Warm Pools"
        title={
          <>
            Instant enough to <Accent>reset every task</Accent>
          </>
        }
        lead="Why share a dirty container? Kagex boots clean environments faster than installing a dependency—so every agent run stays deterministic."
      />
      <StatRow
        className="mt-12 lg:mt-16"
        stats={[
          { label: "Warm pool spawn", value: "~32 ms", counter: { value: 32, prefix: "~", suffix: " ms" }, note: "20–50 ms pool" },
          { label: "Snapshot restore", value: "~0.5 s", counter: { value: 0.5, prefix: "~", suffix: " s", decimals: 1 }, note: "CoW memory image" },
          { label: "Pause / resume", value: "~0.5 s", counter: { value: 0.5, prefix: "~", suffix: " s", decimals: 1 }, note: "Instant VM freeze" },
          { label: "Fresh kernel boot", value: "~1.2 s", counter: { value: 1.2, prefix: "~", suffix: " s", decimals: 1 }, note: "Clean Ubuntu 24.04" },
          { label: "Cloud runtime fee", value: "$0", counter: { value: 0, prefix: "$" }, note: "MIT local engine", className: "col-span-2 lg:col-span-1" },
        ]}
      />
      <SpeedLab />
      <p className="mt-4 font-mono text-[12px] leading-[1.5] text-fg-dim">
        Warm-pool timings measured locally on Apple Silicon M4 (16 GB); Firecracker KVM warm pools, checkpoints, forks
        &amp; pause/resume verified live on Windows 11 WSL2 &amp; Linux.
      </p>
    </Section>
  );
}
