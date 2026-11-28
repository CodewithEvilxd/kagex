import { HighlightGrid } from "@/components/ui/highlight-grid";
import { Accent, Section, SectionHeader } from "@/components/ui/section-header";
import { HowItWorksExplorer } from "./how-it-works-explorer";

export function HowItWorks() {
  return (
    <Section id="how-it-works" labelledBy="how-title">
      <SectionHeader
        id="how-title"
        eyebrow="Zero-Trust Architecture"
        handwritten
        title={
          <>
            One local control plane, <Accent>total agent isolation</Accent>
          </>
        }
        lead="Every prompt runs inside a fresh hardware-backed Linux VM. Click any hop below to trace how Kagex shields your host."
      />
      <HowItWorksExplorer />
      <div className="mt-10 lg:mt-12" data-reveal>
        <HighlightGrid
          rows={[
            [
              {
                label: "macOS 14+ VZ",
                metric: "Apple Virtualization",
                detail: "Rootless native Apple Silicon hypervisor with virtio-vsock & shared CoW disk images.",
                cmd: "sandboxctl create --driver vz",
                calloutN: 6,
              },
              {
                label: "Windows 11 WSL2",
                metric: "Firecracker + Token HTTP",
                detail: "Detached background sandboxd over 127.0.0.1:17070 bearer TCP with full Linux KVM.",
                cmd: "sandboxctl doctor --windows",
                calloutN: 2,
              },
              {
                label: "Linux /dev/kvm",
                metric: "~32 ms Warm Pool",
                detail: "Direct Firecracker KVM hardware isolation across x86_64 and arm64 hosts.",
                cmd: "sandboxctl create --driver kvm",
                calloutN: 6,
              },
              {
                label: "Nested dockerd",
                metric: "Full Container Parity",
                detail: "Run docker buildx, compose, and databases right inside an isolated microVM guest.",
                cmd: "sandboxctl exec sbx_7f3 -- docker ps",
                calloutN: 4,
              },
            ],
            [
              {
                label: "Antigravity MCP",
                metric: "11 Stdio MCP Tools",
                detail: "Auto-generates plugin.json, mcp_config.json, and agent safety rules for Antigravity.",
                cmd: "sandboxctl mcp install antigravity",
                calloutN: 1,
              },
              {
                label: "Cursor MCP",
                metric: "Project Rule Auto-Wire",
                detail: "Installs .cursor/mcp.json and sandbox execution policies directly in your workspace.",
                cmd: "sandboxctl mcp install cursor",
                calloutN: 1,
              },
              {
                label: "Claude Code",
                metric: "Isolated Skill + MCP",
                detail: "Registers scoped stdio MCP server & SKILL.md so Claude works inside Linux VMs.",
                cmd: "sandboxctl mcp install claude",
                calloutN: 1,
              },
              {
                label: "Codex + SDK",
                metric: "Go · Python · REST",
                detail: "Connects OpenAI Codex via TOML config or automate parallel fleets via Python/Go/HTTP.",
                cmd: "sandboxctl mcp install codex",
                calloutN: 3,
              },
            ],
            [
              {
                label: "Allowlist Egress",
                metric: "Default-Deny Armor",
                detail: "Blocks LAN, localhost & 169.254.169.254 metadata while passing approved HTTPS hosts.",
                cmd: "sandboxctl allow add api.github.com",
                calloutN: 8,
              },
              {
                label: "Ghost Secrets",
                metric: "Host RAM Only",
                detail: "Guests only see harmless placeholders; real tokens swap inline at the host egress proxy.",
                cmd: "sandboxctl secret set GITHUB_TOKEN",
                calloutN: 7,
              },
              {
                label: "Checkpoint / Fork",
                metric: "~0.5 s CoW Clone",
                detail: "Freeze running memory + ext4 disk state and fork branching parallel agents in sub-seconds.",
                cmd: "sandboxctl checkpoint sbx_7f3",
                calloutN: 5,
              },
              {
                label: "Diff / Apply / Undo",
                metric: "Reversible Host Sync",
                detail: "Inspect line-by-line overlay changes before applying (with backup) or reverting cleanly.",
                cmd: "sandboxctl undo sbx_7f3",
                calloutN: 10,
              },
            ],
          ]}
        />
      </div>
    </Section>
  );
}
