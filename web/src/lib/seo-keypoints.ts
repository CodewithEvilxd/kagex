export type KeyPointPillar = {
  id: string;
  title: string;
  badge: string;
  guideSlug: string;
  points: readonly string[];
};

export type GlossaryTerm = {
  term: string;
  category: string;
  definition: string;
  guideSlug: string;
};

export type ComparisonRow = {
  dimension: string;
  kagex: string;
  docker: string;
  cloudVm: string;
  rawHost: string;
};

export type DiagnosticQa = {
  q: string;
  a: string;
  cmd?: string;
};

export const KEY_POINT_PILLARS: readonly KeyPointPillar[] = [
  {
    id: "isolation-kernel",
    title: "MicroVM Kernel & Compute Isolation",
    badge: "Hypervisor",
    guideSlug: "macos-apple-silicon-virtualization-framework",
    points: [
      "Every Kagex sandbox boots a dedicated single-tenant Ubuntu 24.04 Linux kernel rather than sharing the host OS kernel.",
      "macOS 14+ (Apple Silicon) runs natively via Apple Virtualization.framework (Code-Hex/vz/v3) with rootless ad-hoc entitlements in infra/vz.entitlements.",
      "Linux amd64 and arm64 hosts run Firecracker v1.12.1 over /dev/kvm with per-VM Linux network namespaces and nftables packet filters.",
      "Windows 10 (19041+) and Windows 11 (x64/arm64, Home/Pro/Enterprise) supervise Firecracker KVM inside WSL2 without requiring Hyper-V Pro or Admin privileges.",
      "Guest base kernels are sha256-verified via infra/scripts/fetch-kernel.sh before registration into _out/images/vmlinux-<arch>.",
      "Every microVM boots from an immutable Ubuntu 24.04 ext4 rootfs built reproducibly with Docker or native debootstrap.",
      "Nested dockerd and Compose workloads execute inside the isolated guest kernel with zero exposure of host /var/run/docker.sock.",
      "internal/scheduler arbitrates vCPU and RAM via a lock-free single-goroutine actor ledger with priority queuing and automatic pressure eviction.",
      "Default host memory reserve locks ~50% RAM on macOS/Linux (and safe WSL2 VHDX headroom on Windows), overridable via budgets.max_mem_mb.",
      "Active sandboxes pause gracefully to disk on Ctrl-C during foreground sandboxd serve runs and recover safely after crashes via internal/service/recover.go.",
    ],
  },
  {
    id: "speed-cow-pool",
    title: "Warm Pools, Copy-on-Write Snapshots & Forks",
    badge: "Latency",
    guideSlug: "32ms-warm-pool-microvm-boot",
    points: [
      "Warm pool standby microVMs attach fresh workspaces and run initial commands in 20–50 ms on Apple M4 hardware.",
      "Golden snapshot restores complete in 0.5–0.6 seconds including incremental workspace delta synchronization.",
      "Pausing and resuming an active sandbox to/from disk finishes in 0.5–0.7 seconds while retaining guest memory state.",
      "Parallel CoW forks clone a running sandbox N times concurrently in ~0.8 seconds per child for best-of-N AI evaluation.",
      "Cold Linux kernel boot from initramfs to PID 1 sandbox-agent ready completes in ~1.2 seconds.",
      "Trivial exec RPC round trips complete in under 5 milliseconds over multiplexed gRPC on AF_VSOCK port 52.",
      "macOS clones multi-gigabyte disk images instantaneously via APFS clonefile CoW blocks without duplicating storage.",
      "Linux & WSL2 leverage FICLONE reflinks on XFS/Btrfs or sparse SEEK_DATA + CopyFileRange cloning on ext4.",
      "Template auto-detection (template='auto') caches repo bootstrap toolchains established during --setup runs.",
      "sandboxctl trace <sbx_id|exe_id> renders exact millisecond waterfalls across scheduler.reserve, vm.restore, guest.configure, workspace.sync, and exec.",
    ],
  },
  {
    id: "workspace-sync-undo",
    title: "One-Way Workspace Sync, 3-Way Apply & Undo",
    badge: "Repo Safety",
    guideSlug: "one-way-workspace-sync-3way-apply-undo",
    points: [
      "Host folders are never shared or mounted into guest microVMs — virtio-fs and 9p mounts are intentionally disabled.",
      "Workspace synchronization moves strictly one way (host -> VM) over explicit AF_VSOCK tar streams checked by guest/files.",
      "Running rm -rf /workspace inside a sandbox has zero effect on the developer's repository on disk.",
      "Before every sandbox_exec, incremental host file changes delta-sync automatically into guest /workspace.",
      "Diff previews compare VM edits cleanly against repository git HEAD without mutating host git refs, index, or checked-out branches.",
      "Applying approved patches uses temporary git merge-file 3-way merges rather than blind file overwrites.",
      "Every host write via sandboxctl apply or pull archives all affected original host files first into a restorable artifact bundle.",
      "Instant rollback restores pre-apply host state in one command: sandboxctl undo <artifact_id>.",
      "sandboxctl pull refuses to overwrite files modified concurrently on the host since last sync unless explicitly forced.",
      "Path validation inside guest/files, apply, and pull rejects absolute paths, '..' segments, escaping symlinks, and .git/ internal writes.",
    ],
  },
  {
    id: "ghost-secrets-vault",
    title: "Ghost Secrets Vault & Zero-Leak Proxy",
    badge: "Secrets",
    guideSlug: "ghost-secrets-vault-mitm-proxy",
    points: [
      "Real API tokens and credentials stay encrypted/stored solely on the host with 0600 permissions under daemon data roots.",
      "Sandboxes receive only synthetic harmless placeholder tokens formatted as sbxph_<name>_<hex>.",
      "Outbound HTTPS requests targeting approved secret hosts terminate TLS cleanly at a per-daemon ECDSA P-256 local CA proxy.",
      "Host egress proxy swaps real credentials in transit strictly when both host allowlist and secret destination rules match.",
      "Echoed secrets inside upstream HTTP response bodies or debug headers are redacted automatically back into placeholders via scrubReader.",
      "Cleartext HTTP requests attempting to carry secret placeholders are dropped immediately before touching the wire.",
      "Daemon rejects CLI commands, environment variables, stdin payloads, and synced files containing raw stored secret values.",
      "Workspace delta sync automatically skips .env*, *.pem, *.key, id_*, .npmrc, .aws, and .ssh credential paths.",
      "Synced .git/config files have credential helpers, HTTP Authorization extraheaders, include paths, and embedded URL tokens stripped.",
      "Git smart-HTTP tokens created via sandboxctl secret set-git enforce allowed owner/repo patterns and push branch globs like sbx/*.",
    ],
  },
  {
    id: "egress-firewall-dns",
    title: "Allowlist Egress Firewall & DNS Defense",
    badge: "Network",
    guideSlug: "allowlist-egress-firewall-dns-rebinding",
    points: [
      "Default outbound network mode is allowlist-only, granting access solely to approved package registries, GitHub, and Ubuntu mirrors.",
      "Loopback (127.0.0.0/8), RFC1918 private LAN subnets, link-local/cloud metadata (169.254.0.0/16), and CGNAT (100.64.0.0/10) are always blocked.",
      "internal/network/dns inspects all resolved A/AAAA answers and drops records pointing to loopback, LAN, IMDS, or CGNAT ranges to neutralize DNS rebinding.",
      "SNI and Host headers are cross-verified at the egress proxy to prevent HTTP Host-header domain fronting bypasses.",
      "Harnesses support separate setup bootstrap rules (--setup) that permit temporary package installation before engaging strict runtime lockdown.",
      "When a coding agent hits a blocked registry (403 Denied), it calls sandbox_network to prompt explicit human approval rather than bypassing firewall rules.",
      "Host-forwarded preview listeners mapped via sandboxctl port bind strictly to 127.0.0.1 and never expose 0.0.0.0 on local Wi-Fi.",
      "Unix API middleware validates caller identity via kernel OS peer credentials (SO_PEERCRED on Linux / LOCAL_PEERCRED on macOS).",
      "Loopback TCP listeners enforce cryptographic Bearer authentication (sandboxd token) and drop browser Origin CSRF attempts.",
      "On Linux KVM, per-VM network namespaces combine with nftables enforcement at kernel level.",
    ],
  },
  {
    id: "mcp-harness-wiring",
    title: "11-Tool MCP Server & One-Command IDE Wiring",
    badge: "Agents & MCP",
    guideSlug: "mcp-tools-reference-guide",
    points: [
      "sandbox-mcp implements JSON-RPC 2.0 over stdio and bridges seamlessly into sandboxd over Unix domain sockets or loopback TCP.",
      "sandboxctl mcp install antigravity creates .agents/plugins/kagex/ (or ~/.gemini/config/plugins/kagex/ with --global) containing plugin.json, mcp_config.json, rules/AGENTS.md, and skills/sandbox/SKILL.md.",
      "sandboxctl mcp install cursor configures .cursor/mcp.json (or ~/.cursor/mcp.json) alongside always-applied .cursor/rules/sandbox.mdc.",
      "sandboxctl mcp install claude writes .claude/skills/sandbox/SKILL.md and registers the MCP server via claude mcp add with --scope project or --scope user.",
      "sandboxctl mcp install codex backs up ~/.codex/config.toml to config.toml.bak, appends [mcp_servers.sandbox] (30s startup, 900s tool timeout), and updates AGENTS.md.",
      "Eleven specialized tools cover full dev workflows: sandbox_exec, sandbox_read_file, sandbox_write_file, sandbox_diff, sandbox_apply, sandbox_pull, sandbox_snapshot, sandbox_network, sandbox_port, sandbox_status, and sandbox_destroy.",
      "Shared policy flags (--auto-pull, --setup, --secrets) are locked by the user at install time so models cannot weaken isolation parameters.",
      "On Windows, sandbox-mcp automatically translates Windows paths like D:\\repo into corresponding WSL2 paths cleanly.",
      "Operators monitor every agent tool invocation, file sync, diff, and firewall block live via sandboxctl events.",
      "Custom Go, Python, and REST harnesses receive identical isolation primitives using pkg/client or docs/openapi.yaml.",
    ],
  },
  {
    id: "guest-agent-runtime",
    title: "Guest Agent (PID 1) & AF_VSOCK Protocol",
    badge: "Guest OS",
    guideSlug: "virtio-vsock-grpc-guest-agent",
    points: [
      "sandbox-agent is compiled with CGO_ENABLED=0 as a static Linux binary for both linux/amd64 and linux/arm64.",
      "Delivered via a compact initramfs, guest/initd initializes virtual mounts, brings up networking via netlink, arms a deadman timer, and performs switch_root.",
      "As PID 1 inside every microVM, guest/proc runs a singleton SIGCHLD zombie-process reaper preventing PID exhaustion during heavy builds.",
      "guest/execd executes commands inside isolated process groups with PTY or pipe streams and reads /proc/vmstat to flag memory/OOM kills accurately.",
      "guest/spool persists execution output frames on disk so detached or reconnecting clients recover every log byte reliably.",
      "Host-guest RPC communication uses strongly typed protobuf schemas defined in internal/proto/guest/v1/guest.proto over AF_VSOCK port 52.",
      "guest/files performs traversal-verified tar extraction and file read/write operations inside guest filesystems.",
      "Zero SSH daemons, authorized_keys files, or open guest TCP control ports are ever needed inside sandboxes.",
      "Linux guest process unit tests run reproducibly inside Docker containers via make test-linux.",
      "Artifact versioning embeds build metadata into both sandboxd and sandbox-agent cleanly.",
    ],
  },
  {
    id: "sdks-api-storage",
    title: "OpenAPI, Go/Python SDKs & WAL Storage",
    badge: "SDKs & API",
    guideSlug: "sandboxd-http-rest-sse-openapi-guide",
    points: [
      "sandboxd serves a versioned REST/JSON + SSE API contracted cleanly in docs/openapi.yaml and live at GET /v1/openapi.yaml.",
      "Public Go SDK in pkg/client requires zero cgo and handles automatic platform discovery across macOS, Linux, and Windows.",
      "Python integration requires zero third-party pip packages — stdlib http.client + socket AF_UNIX / TCP streams SSE cleanly (docs/examples/python-harness/harness.py).",
      "Asynchronous executions via wait=false stream chunked stdout, stderr, and final exit payloads over GET /v1/executions/{exec_id}/stream.",
      "Oversized command logs stay searchable directly via GET /v1/executions/{exec_id}/grep without overflowing LLM token windows.",
      "Persistence uses pure-Go SQLite (modernc.org/sqlite) in WAL mode with 1 writer and an 8-reader connection pool.",
      "Type-safe database queries are generated via sqlc in internal/store/db with embedded SQL migrations in internal/store/migrations.",
      "All daemon state, SQLite DBs, rootfs clones, and backup artifacts live cleanly outside git repos (~/Library/Application Support/sandboxd/, /var/lib/sandboxd/, %LOCALAPPDATA%\\sandboxd\\).",
      "Uninstall preserves existing templates and snapshots unless the user explicitly runs sandboxd uninstall --purge --yes.",
      "Prometheus /metrics and OTLP --otlp-endpoint http://127.0.0.1:4318 work out of the box with infra/observability/docker-compose.yml.",
    ],
  },
];

export const GLOSSARY_ENTITIES: readonly GlossaryTerm[] = [
  { term: "MicroVM", category: "Compute", definition: "A lightweight hardware-virtualized VM running its own Linux kernel and memory space per task.", guideSlug: "kagex-vs-docker-for-ai-agents" },
  { term: "Apple Virtualization.framework", category: "Hypervisor", definition: "Native macOS 14+ hypervisor API used rootlessly by Kagex on Apple Silicon via Code-Hex/vz.", guideSlug: "macos-apple-silicon-virtualization-framework" },
  { term: "Firecracker v1.12.1", category: "Hypervisor", definition: "Open-source KVM microVM monitor powering Linux and Windows WSL2 sandboxes inside Kagex.", guideSlug: "linux-firecracker-kvm-microvms" },
  { term: "AF_VSOCK (Port 52)", category: "Transport", definition: "Direct host-to-guest socket address family carrying gRPC control & tar file streams without guest IPs.", guideSlug: "virtio-vsock-grpc-guest-agent" },
  { term: "gVisor tap-vsock", category: "Network", definition: "Userspace virtual network stack inspecting every packet leaving macOS microVMs before egress.", guideSlug: "macos-apple-silicon-virtualization-framework" },
  { term: "APFS clonefile", category: "Storage", definition: "Instantaneous copy-on-write file cloning on macOS disks without duplicating unchanged rootfs gigabytes.", guideSlug: "32ms-warm-pool-microvm-boot" },
  { term: "FICLONE & SEEK_DATA", category: "Storage", definition: "Linux reflink and sparse-hole copying primitives keeping Firecracker CoW snapshots lightweight.", guideSlug: "linux-firecracker-kvm-microvms" },
  { term: "Ghost Secrets Vault", category: "Security", definition: "Host-side 0600 credential store that keeps real secrets out of VM RAM using placeholder substitution.", guideSlug: "ghost-secrets-vault-mitm-proxy" },
  { term: "sbxph_<name>_<hex>", category: "Security", definition: "Synthetic placeholder token injected into guest sandboxes instead of raw API credentials.", guideSlug: "ghost-secrets-vault-mitm-proxy" },
  { term: "ECDSA P-256 Local CA", category: "Security", definition: "Per-daemon TLS certificate authority enabling host-side secret substitution only on allowed domains.", guideSlug: "ghost-secrets-vault-mitm-proxy" },
  { term: "scrubReader", category: "Security", definition: "Streaming HTTP response sanitizer that scrubs echoed raw secrets back into placeholders before returning to guest VMs.", guideSlug: "ghost-secrets-vault-mitm-proxy" },
  { term: "DNS Rebinding Guard", category: "Network", definition: "Resolver filter rejecting DNS records pointing toward loopback, RFC1918 LAN, IMDS, or CGNAT.", guideSlug: "allowlist-egress-firewall-dns-rebinding" },
  { term: "IMDS (169.254.169.254)", category: "Network", definition: "Link-local cloud instance metadata IP range permanently blocked across all Kagex sandboxes.", guideSlug: "allowlist-egress-firewall-dns-rebinding" },
  { term: "No virtio-fs", category: "Isolation", definition: "Deliberate ban on shared host folder mounts so untrusted VM syscalls cannot traverse host files.", guideSlug: "safefs-zero-shared-folders-isolation" },
  { term: "safefs.RemoveUnder", category: "Isolation", definition: "Symlink-resolving confinement helper gating every deletion targeting paths under daemon directories.", guideSlug: "safefs-zero-shared-folders-isolation" },
  { term: "3-Way Apply (git merge-file)", category: "Workflow", definition: "Non-destructive patch merge running on temp files after archiving backups for instant rollback.", guideSlug: "one-way-workspace-sync-3way-apply-undo" },
  { term: "sandboxctl undo", category: "Workflow", definition: "One-command rollback restoring host files from pre-apply tar backup artifacts (art_...).", guideSlug: "one-way-workspace-sync-3way-apply-undo" },
  { term: "Warm Pool", category: "Performance", definition: "Background pool of booted standby Ubuntu 24.04 microVMs enabling 20–50 ms task attaches.", guideSlug: "32ms-warm-pool-microvm-boot" },
  { term: "Golden Snapshot", category: "Performance", definition: "Pre-provisioned disk/memory snapshot capturing base OS or repo setup layers for ~0.5 s restores.", guideSlug: "cow-golden-snapshots-pause-resume" },
  { term: "Parallel Fork (c.Fork)", category: "Performance", definition: "CoW cloning of an active running sandbox into multiple independent workers (~0.8 s each).", guideSlug: "parallel-agent-forking-workflows" },
  { term: "SO_PEERCRED / LOCAL_PEERCRED", category: "Auth", definition: "Kernel OS peer credential verification authenticating same-user Unix domain socket clients.", guideSlug: "zero-trust-ai-code-execution" },
  { term: "MCP (Model Context Protocol)", category: "Agents", definition: "Open JSON-RPC stdio protocol used by sandbox-mcp to expose 11 tools to IDE coding agents.", guideSlug: "mcp-tools-reference-guide" },
  { term: "SQLite WAL + sqlc", category: "Storage", definition: "Write-Ahead Log database persistence powering sandboxes, artifacts, and execution history.", guideSlug: "sandboxd-http-rest-sse-openapi-guide" },
  { term: "OTLP / Prometheus /metrics", category: "Observability", definition: "OpenTelemetry tracing (port 4318) and Prometheus gauges paired with a prebuilt Grafana dashboard.", guideSlug: "opentelemetry-prometheus-grafana-microvm-metrics" },
];

export const COMPARISON_MATRIX: readonly ComparisonRow[] = [
  { dimension: "Isolation boundary", kagex: "Dedicated Ubuntu 24.04 Linux kernel", docker: "Shared host Linux kernel", cloudVm: "Remote microVM", rawHost: "None (full user/host access)" },
  { dimension: "Warm spawn latency", kagex: "20–50 ms (local warm pool)", docker: "150–600 ms", cloudVm: "300–1500 ms + WAN upload", rawHost: "0 ms (unsafe)" },
  { dimension: "Code stays on laptop", kagex: "100% local & offline-capable", docker: "Local", cloudVm: "Uploaded to remote vendor", rawHost: "Local" },
  { dimension: "Monthly & usage cost", kagex: "$0 (MIT open source)", docker: "$0 / Desktop license", cloudVm: "Per-minute vCPU/RAM billing", rawHost: "$0" },
  { dimension: "API keys in VM RAM", kagex: "Never (sbxph_ placeholders)", docker: "Exposed if passed via env", cloudVm: "Often inside remote VM env", rawHost: "Full host ~/.ssh & .env exposed" },
  { dimension: "Host folder mutation risk", kagex: "Zero (1-way sync + diff/apply/undo)", docker: "High with -v bind mounts", cloudVm: "Sync lag / manual download", rawHost: "Unprotected rm -rf / git reset" },
  { dimension: "Default egress firewall", kagex: "Allowlist-only + DNS rebind guard", docker: "Unrestricted bridge by default", cloudVm: "Varies by provider", rawHost: "Full LAN & internet access" },
  { dimension: "macOS, Linux & Windows parity", kagex: "Native vz + KVM + Win WSL2 KVM", docker: "Linux VM wrapper on Mac/Win", cloudVm: "Cloud-hosted Linux", rawHost: "OS-dependent" },
  { dimension: "Parallel branching / fork", kagex: "~0.8 s CoW fork (sandboxctl fork)", docker: "No memory state fork", cloudVm: "Vendor API dependent", rawHost: "Requires manual git clones" },
  { dimension: "IDE MCP integration", kagex: "1-cmd Antigravity, Cursor, Claude, Codex", docker: "Manual scripting required", cloudVm: "Custom plugins", rawHost: "Host shell directly" },
];

export const DIAGNOSTIC_QA: readonly DiagnosticQa[] = [
  {
    q: "How do I verify my host, hypervisor, and base images are healthy before debugging anything else?",
    a: "Run both doctor commands: sandboxd doctor inspects OS hypervisor capability (Virtualization.framework entitlement, /dev/kvm, or WSL2 KVM), APFS/sparse disk space, kernel/rootfs checksums, and sockets; sandboxctl doctor checks the live daemon and warm pool budget.",
    cmd: "./_out/bin/sandboxd doctor && ./_out/bin/sandboxctl doctor",
  },
  {
    q: "Why did an agent get 403 Denied when running curl or pip/npm install inside a microVM?",
    a: "Kagex blocks unlisted outbound domains by default. Either install dependencies during --setup, approve the agent's sandbox_network prompt, or explicitly allow the host via sandboxctl net allow <id> <host>.",
    cmd: "sandboxctl net allow <sbx_id> pypi.org files.pythonhosted.org",
  },
  {
    q: "How do I recover if a bug caused an unwanted change after running sandboxctl apply?",
    a: "Every apply/pull creates a backup tar artifact and prints an undo token. Run sandboxctl artifacts to list recent backups and sandboxctl undo <art_id> to restore exact pre-apply host files cleanly.",
    cmd: "sandboxctl artifacts && sandboxctl undo <art_id>",
  },
  {
    q: "Can Windows 10 or Windows 11 Home users run Kagex without Hyper-V Pro?",
    a: "Yes. Kagex's scripts/setup-windows.ps1 provisions Firecracker and nftables cleanly inside WSL2 (/dev/kvm) with non-Admin HKCU login auto-start and authenticated loopback TCP on 127.0.0.1:17070.",
    cmd: "powershell -NoProfile -ExecutionPolicy Bypass -File .\\scripts\\setup-windows.ps1",
  },
  {
    q: "How can custom scripts or CI pipelines get the Bearer token for TCP daemon access?",
    a: "Use sandboxd token to print the active cryptographic Bearer token, or read metadata inside %LOCALAPPDATA%\\sandboxd\\ on Windows.",
    cmd: "sandboxd token",
  },
  {
    q: "How do I reclaim disk space from stopped sandboxes or old golden snapshots safely?",
    a: "Preview unused resources first with --dry-run using sandboxctl gc --dry-run, then run sandboxctl gc when ready.",
    cmd: "sandboxctl gc --dry-run",
  },
];

/** Comprehensive curated keyword set (no duplication, strictly Kagex-grounded) for Next.js metadata and search discovery. */
export const EXTENDED_SEO_KEYWORDS: readonly string[] = [
  "Kagex",
  "kagex.vercel.app",
  "local AI agent sandbox",
  "zero-trust microVM sandbox",
  "disposable Ubuntu 24.04 microVM",
  "AI coding agent isolation",
  "Antigravity MCP sandbox",
  "Cursor AI agent microVM",
  "Claude Code local sandbox MCP",
  "OpenAI Codex CLI sandbox MCP",
  "Apple Virtualization.framework Go",
  "Code-Hex vz microVM",
  "Firecracker v1.12.1 AI sandbox",
  "Windows 11 WSL2 KVM microVM",
  "Windows 10 Home Firecracker setup",
  "E2B open source local alternative",
  "Docker container alternative for AI agents",
  "Modal Sandbox alternative local",
  "Daytona local microVM alternative",
  "GitHub Codespaces local alternative",
  "Ghost Secrets Vault sbxph",
  "ECDSA P-256 MITM proxy secrets",
  "prevent AI agent API key leak",
  "prevent prompt injection RCE exfiltration",
  "allowlist egress firewall microVM",
  "DNS rebinding protection sandbox",
  "block AWS metadata 169.254.169.254",
  "no virtio-fs shared folder attack",
  "safefs RemoveUnder confinement",
  "one-way workspace sync AF_VSOCK",
  "3-way git merge-file agent apply",
  "sandboxctl diff apply pull undo",
  "git smart HTTP branch push glob guard",
  "strip .git/config tokens sandbox",
  "32ms warm pool microVM boot",
  "APFS clonefile CoW VM disk",
  "FICLONE SEEK_DATA sparse CoW",
  "0.5s golden snapshot restore",
  "parallel microVM fork c.Fork",
  "best-of-N AI coding harness Go",
  "Python stdlib Unix socket SSE sandbox",
  "OpenAPI /v1/openapi.yaml sandboxd",
  "AF_VSOCK port 52 gRPC guest agent",
  "PID 1 static Go initd initramfs",
  "nested dockerd inside microVM",
  "loopback port forwarding 127.0.0.1 sandbox",
  "OpenTelemetry OTLP microVM tracing",
  "Prometheus Grafana sandbox fleet dashboard",
  "SQLite WAL sqlc Go daemon",
  "SO_PEERCRED LOCAL_PEERCRED Unix auth",
  "Kagex MK-IV 3D hypervisor cutaway",
  "MIT open source free AI sandbox $0",
];
