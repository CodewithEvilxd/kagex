<div align="center">
  <br />
  <a href="https://kagex.vercel.app/">
    <img src="web/public/logo.png" alt="Kagex Logo" width="144" />
  </a>

  <h1>Kagex</h1>

  <p>
    <strong>Zero-trust, disposable Linux microVMs on your own machine for AI coding agents.</strong>
  </p>

  <p>
    Boot isolated Ubuntu 24.04 sandboxes in milliseconds on macOS, Linux, and Windows.<br />
    Keep code local, lock down egress to an explicit allowlist, keep secrets out of guest RAM, and merge verified diffs back cleanly — for <strong>$0</strong>.
  </p>

  <p>
    <a href="https://kagex.vercel.app/"><img src="https://img.shields.io/badge/Live-kagex.vercel.app-ff5fa8?style=for-the-badge&labelColor=1d1a4a" alt="Live: kagex.vercel.app" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-8f8df7?style=for-the-badge&labelColor=1d1a4a" alt="License: MIT" /></a>
    <a href="go.mod"><img src="https://img.shields.io/badge/Go-1.27+-8f8df7?style=for-the-badge&logo=go&logoColor=white&labelColor=1d1a4a" alt="Go 1.27+" /></a>
    <a href="#platform-support"><img src="https://img.shields.io/badge/Platforms-macOS%20|%20Linux%20|%20Windows-ff5fa8?style=for-the-badge&labelColor=1d1a4a" alt="Platforms: macOS, Linux, Windows" /></a>
    <a href="docs/openapi.yaml"><img src="https://img.shields.io/badge/API-OpenAPI%203%20+%20MCP-8f8df7?style=for-the-badge&labelColor=1d1a4a" alt="OpenAPI + MCP" /></a>
    <a href="https://nishantgaurav.site"><img src="https://img.shields.io/badge/Author-codewithevilxd-ff5fa8?style=for-the-badge&labelColor=1d1a4a" alt="Author: codewithevilxd" /></a>
  </p>

  <p>
    <a href="#quick-start">Quick Start</a> ·
    <a href="#connect-your-agent-mcp">MCP Setup</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#sdks--http-api">SDKs &amp; HTTP API</a> ·
    <a href="#cli-reference">CLI</a> ·
    <a href="#data-safety">Data Safety</a> ·
    <a href="#web-interface--3d-cutaway">3D Web UI</a> ·
    <a href="docs/ARCHITECTURE.md">Docs</a>
  </p>
</div>

---

## Why Kagex

Running autonomous coding agents directly on a developer workstation exposes local SSH keys, `.env` secrets, browser sessions, and git working trees. Cloud sandboxes solve isolation at the cost of latency, egress fees, and sending private source code off-machine. **Kagex runs every agent inside a hardware-isolated Linux microVM on your own hardware.**

| Capability | Kagex MicroVM |
| --- | --- |
| **Dedicated Kernel Isolation** | Single-tenant Ubuntu 24.04 microVM per sandbox via Apple `Virtualization.framework` or `Firecracker` KVM — never shares the host kernel or mounts host folders (`no virtio-fs`). |
| **One-Way Sync & 3-Way Apply** | Host files delta-sync *into* `/workspace` over `AF_VSOCK`. Edits inside the VM stay contained until you inspect `diff` and merge back via `apply` / `pull` (`git merge-file`) with automatic backup + `undo`. |
| **Ghost Secret Vault** | Real credentials live strictly on the host (`0600`). VMs only see opaque placeholders (`sbxph_...`). A host MITM proxy swaps secrets solely on allowlisted hosts and scrubs echoed values from responses. |
| **Allowlist-Only Egress** | Default-deny network blocks arbitrary outbound traffic, loopback (`127.0.0.0/8`), RFC1918 LAN, cloud metadata (`169.254.0.0/16`), CGNAT, and DNS rebinding answers. Agents request missing domains through human-approved `sandbox_network`. |
| **Sub-Second Loops** | Pre-warmed pool (~20–50 ms), CoW golden snapshots (~0.5 s), disk pause/resume (~0.5–0.7 s), and instant parallel `fork` branching (~0.8 s) to race multiple agent fixes side-by-side. |
| **Native Harness & SDK Support** | First-class 11-tool MCP installer for **Antigravity**, **Cursor**, **Claude Code**, and **Codex**, alongside a public Go SDK (`pkg/client`), Python/HTTP+SSE endpoints, Prometheus metrics, and OpenTelemetry traces. |

---

## Platform Support

| Host OS | Hypervisor & Isolation Stack | Storage / Sync | Status |
| --- | --- | --- | --- |
| **macOS 14+** (Apple Silicon) | `Virtualization.framework` (`Code-Hex/vz/v3`) + gVisor userspace netstack | APFS `clonefile` CoW + Unix domain socket | **Supported** |
| **Linux** (`amd64` & `arm64`, `/dev/kvm`) | `Firecracker v1.12.1` + per-VM network namespace & `nftables` proxy | `FICLONE` / sparse CoW + Unix domain socket | **Supported** |
| **Windows 10 / 11** (`x64` & `arm64`, Home/Pro/Enterprise) | Native Windows binaries + WSL2 KVM `Firecracker` engine | WSL2 CoW + loopback TCP (`127.0.0.1:17070` + Bearer token) | **Supported** |

---

## Performance

Measured on an Apple M4 MacBook (16 GB RAM); Linux KVM and Windows WSL2 vary by NVMe throughput and memory headroom.

| Operation | Latency | Mechanism |
| --- | --- | --- |
| **Create from warm pool** | **20–50 ms** | Pre-booted microVM idle slot + fast delta sync |
| **Create from golden snapshot** | **0.5–0.6 s** | CoW image clone (`clonefile` / `FICLONE`) + workspace sync |
| **Resume paused sandbox** | **0.5–0.7 s** | Restore guest vCPU & memory state from disk |
| **Parallel sandbox fork** | **~0.8 s / clone** | Concurrent CoW branch from running sandbox (`c.Fork`) |
| **Cold Linux kernel boot** | **1.2 s** | Minimal initramfs (`initd` → `sandbox-agent` PID 1) |
| **Golden base snapshot** | **0.3–0.8 s** | Snapshot rootfs + template dependency warm layer |
| **Trivial `exec` round trip** | **< 5 ms** | Multiplexed gRPC over `AF_VSOCK` port `52` |

---

## Architecture

Your AI agent or script never communicates with a guest VM directly. All operations flow through `sandboxd`, which schedules vCPU/RAM quotas, enforces one-way workspace sync, terminates TLS for host-verified secret substitution, and runs commands via PID 1 `sandbox-agent` over vsock.

```mermaid
flowchart LR
  subgraph Clients["AI Agents & Custom Harnesses"]
    ide["Antigravity · Cursor · Claude Code · Codex"]
    sdk["Go SDK (pkg/client) · Python · curl / SSE"]
  end

  mcp["sandbox-mcp<br/>(stdio MCP server)"]
  daemon["sandboxd<br/>(Host Daemon / Win–WSL2 Supervisor)"]

  subgraph ControlPlane["Host Control Plane"]
    sched["Scheduler · SQLite WAL · CoW Snapshots"]
    sync["Delta Sync & 3-Way Apply · Artifact Backup"]
    net["DNS Guard · Allowlist Egress Proxy · Secret Vault"]
  end

  subgraph MicroVMs["Isolated Ubuntu 24.04 microVMs"]
    vm1["sbx_7f3 · sandbox-agent (PID 1)"]
    vm2["sbx_2c9 · sandbox-agent (PID 1)"]
  end

  hosts(("Allowlisted<br/>Hosts Only"))

  ide -- "MCP (JSON-RPC stdio)" --> mcp
  mcp -- "HTTP · Unix sock / 127.0.0.1:17070" --> daemon
  sdk -- "HTTP · Unix sock / TCP + Bearer" --> daemon
  daemon --- ControlPlane
  daemon -- "gRPC · AF_VSOCK :52" --> vm1
  daemon -- "gRPC · AF_VSOCK :52" --> vm2
  vm1 & vm2 -- "All outbound packets" --> net
  net -- "Verified + scrubbed" --> hosts
```

### Runtime Binaries & Storage Layout

| Binary | Role |
| --- | --- |
| `sandboxd` | Host daemon (macOS/Linux) or Windows–WSL2 Firecracker supervisor: serves HTTP/SSE API, schedules vCPU/RAM budgets, manages VMM drivers, snapshots, workspace sync, and egress firewall/secret proxy. |
| `sandboxctl` | Operator CLI (`create`, `exec`, `shell`, `diff`, `apply`, `pull`, `undo`, `fork`, `net`, `secret`, `trace`, `doctor`, and `mcp install`). |
| `sandbox-mcp` | Standard I/O MCP adapter exposing 11 sandbox tools to coding agents (with automatic Windows ↔ WSL2 workspace path translation). |
| `sandbox-agent` | Static Linux binary running as `PID 1` inside every microVM (`initd` boot, orphan process reaping, PTY/pipe execution, on-disk frame spooling, traversal-safe file ops, gRPC over vsock). |

- **Daemon state, snapshots, and logs live outside your repositories**:
  - **macOS**: `~/Library/Application Support/sandboxd/`
  - **Linux / WSL2**: `/var/lib/sandboxd/`
  - **Windows**: `%LOCALAPPDATA%\sandboxd\` (endpoint URL, bearer token, logs)

> For deep subsystem details (`internal/scheduler`, `internal/guest`, `internal/network`, `internal/service`), read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Quick Start

> Full multi-OS setup and troubleshooting notes live in [docs/TESTING.md](docs/TESTING.md).

### Prerequisites

- **macOS**: Apple Silicon Mac on macOS 14+, Go `1.27+` (see `go.mod`), and Docker Desktop (needed only once for `make images`; no Docker or root required at runtime).
- **Linux**: Hardware KVM (`/dev/kvm`), Go `1.27+`, `firecracker`, `nftables`, `iproute2`, `e2fsprogs` (`sudo ./infra/scripts/setup-linux.sh`), plus Docker or `debootstrap` to build the base rootfs.
- **Windows**: Windows 10 (build 19041+) or Windows 11 (`x64`/`arm64`), WSL2 with KVM (`wsl --install -d Ubuntu-24.04`), and Go.

### 1. Build Binaries & Guest Images

**macOS & Linux:**

```bash
git clone https://github.com/codewithevilxd/kagex.git && cd kagex

# Linux hosts only (once, as root): install Firecracker & networking tools
sudo ./infra/scripts/setup-linux.sh

# Download sha256-pinned kernel + build Ubuntu 24.04 ext4 rootfs (into _out/images/)
make images

# Compile sandboxd, sandboxctl, sandbox-mcp, and static Linux sandbox-agent (into _out/bin/)
make build
```

**Windows (PowerShell):**

```powershell
git clone https://github.com/codewithevilxd/kagex.git; cd kagex

# One-command provisioning: builds Windows + WSL2 binaries, installs Firecracker/nftables in WSL2,
# builds kernel + Ubuntu 24.04 rootfs via debootstrap (no Docker required), sets up login service, and starts daemon
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-windows.ps1
```

### 2. Install & Start `sandboxd`

<details open>
<summary><b>macOS / Linux</b> (background login service or foreground testing)</summary>

```bash
# Option A: install & start as a persistent service (LaunchAgent on macOS / systemd on Linux; use sudo on Linux)
./_out/bin/sandboxd install --artifacts _out

# Option B: foreground mode for development & verbose event debugging (Ctrl-C cleanly pauses sandboxes to disk)
./_out/bin/sandboxd install --artifacts _out --no-service
./_out/bin/sandboxd serve --debug
```

</details>

<details>
<summary><b>Windows (PowerShell)</b> (if configuring manually outside setup-windows.ps1)</summary>

```powershell
# Option A: background HKCU login startup (logs: %LOCALAPPDATA%\sandboxd\sandboxd.log)
.\_out\bin\sandboxd.exe install --artifacts _out

# Option B: foreground supervisor mode
.\_out\bin\sandboxd.exe install --artifacts _out --no-service
.\_out\bin\sandboxd.exe serve --debug
```

</details>

Optionally link binaries onto your `PATH`:

```bash
ln -s "$PWD/_out/bin/"{sandboxd,sandboxctl,sandbox-mcp} ~/.local/bin/
```

### 3. Verify Host & Daemon Health

```bash
sandboxd doctor     # Validates OS virtualization/KVM/WSL2, sparse/APFS storage, kernel/rootfs artifacts, and socket/port
sandboxctl doctor   # Verifies daemon responsiveness, warm pool status, and schedulable vCPU/RAM headroom
```

### 4. First 60-Second Sandbox Run

```bash
ID=$(sandboxctl create -w ~/code/my-app | awk '{print $1}')   # Attaches a warm microVM (~32 ms)
sandboxctl exec "$ID" -- npm test                             # Repo is synced in; tests run in total isolation
sandboxctl exec "$ID" -d -- python3 -m http.server 8000       # Start an isolated server inside the microVM
sandboxctl port "$ID" 8000                                    # Forward safely -> http://127.0.0.1:NNNNN
sandboxctl diff "$ID"                                         # Inspect changes in /workspace relative to git HEAD
sandboxctl apply "$ID"                                        # Merge reviewed changes back to host (prints backup art_id)
sandboxctl undo art_...                                       # Roll back host changes instantaneously if needed
sandboxctl rm "$ID"
```

---

## Connect Your Agent (MCP)

`sandboxctl mcp install` configures **both** the MCP stdio server (`sandbox-mcp`) **and** always-on agent rules/skills so coding agents reach for a sandbox automatically. Make sure `sandboxd` is running first.

| Harness | Command | Files Written |
| --- | --- | --- |
| **Antigravity** | `sandboxctl mcp install antigravity --project /path/to/repo` | `.agents/plugins/kagex/{plugin.json,mcp_config.json,rules/AGENTS.md,skills/sandbox/SKILL.md}` *(or `~/.gemini/config/plugins/kagex/` with `--global`)* |
| **Cursor** | `sandboxctl mcp install cursor --project /path/to/repo` | `.cursor/mcp.json` *(or `~/.cursor/mcp.json`)* + `.cursor/rules/sandbox.mdc` |
| **Claude Code** | `sandboxctl mcp install claude --project /path/to/repo` | `.claude/skills/sandbox/SKILL.md` + `claude mcp add` registration *(`--scope user` with `--global`)* |
| **Codex** | `sandboxctl mcp install codex --project /path/to/repo` | `~/.codex/config.toml` *(backed up to `config.toml.bak`)* + project/global `AGENTS.md` |

### Shared Installer Flags (Host-Controlled Policy)

| Flag | Purpose |
| --- | --- |
| `--project <dir>` | Target repository directory (defaults to current working directory). |
| `--global` | Install user-wide across all workspaces rather than per project. |
| `--auto-pull` | Automatically sync modified dependency manifests and lockfiles back to the host (always creating a backup artifact). |
| `--setup "<cmds>"` | Run bootstrap commands once per sandbox with open network (`;;`-separated, e.g., `"npm ci ;; npx prisma generate"`) before engaging allowlist lockdown. |
| `--secrets K1,K2` | Expose stored host secrets to session sandboxes strictly as placeholders (`sbxph_...`). |

<details>
<summary><b>Manual MCP Snippets</b> (Cursor JSON &amp; Codex TOML)</summary>

**Cursor (`.cursor/mcp.json`)**:
```json
{
  "mcpServers": {
    "sandbox": {
      "command": "/path/to/kagex/_out/bin/sandbox-mcp",
      "args": [],
      "env": {
        "SANDBOX_WORKSPACE": "${workspaceFolder}",
        "SANDBOX_CLIENT": "cursor"
      }
    }
  }
}
```

**Codex (`~/.codex/config.toml`)**:
```toml
[mcp_servers.sandbox]
command = "/path/to/kagex/_out/bin/sandbox-mcp"
args = []
env = { SANDBOX_CLIENT = "codex" }
startup_timeout_sec = 30
tool_timeout_sec = 900
```

</details>

### The 11 MCP Tools Exposed to Your Agent

| Tool | Responsibility |
| --- | --- |
| `sandbox_exec` | Execute commands in `/workspace` (latest host changes sync in automatically before every run). |
| `sandbox_read_file` | Read files from inside the guest filesystem. |
| `sandbox_write_file` | Write files inside the isolated sandbox only (never mutating host files). |
| `sandbox_diff` | Generate a unified patch of sandbox modifications against git `HEAD`. |
| `sandbox_apply` | Run a 3-way host merge (`git merge-file`) on selected changes after backing up target files. |
| `sandbox_pull` | Pull generated build/formatter/lockfile outputs from VM back to host safely. |
| `sandbox_snapshot` | Create, restore, fork, or list CoW checkpoints inside an agent session. |
| `sandbox_network` | Request temporary/session access to a blocked host (requires explicit user tool approval). |
| `sandbox_port` | Forward a guest service port onto host `127.0.0.1` for local preview. |
| `sandbox_status` | Report active sandbox ID, policy, and schedulable host vCPU/RAM budget. |
| `sandbox_destroy` | Tear down the sandbox microVM and reclaim disk and memory immediately. |

Observe every tool invocation, sync, firewall block, and merge live with:

```bash
sandboxctl events
```

---

## SDKs & HTTP API

`sandboxd` exposes a clean HTTP/JSON + SSE API over a Unix domain socket (`~/Library/Application Support/sandboxd/sandboxd.sock` on macOS, `/var/lib/sandboxd/sandboxd.sock` on Linux) or loopback TCP (`127.0.0.1:17070` with Bearer authentication on Windows; configurable via `tcp_listen: 127.0.0.1:7070` on Unix).

- **OpenAPI Contract**: [`docs/openapi.yaml`](docs/openapi.yaml) (also served live at `GET /v1/openapi.yaml`)

### Go SDK (`pkg/client`) — Parallel Fork Evaluation

From [`docs/examples/go-harness/main.go`](docs/examples/go-harness/main.go): spin up a sandbox, clone 2 parallel CoW forks to race candidate fixes, and diff only the winning branch:

```go
package main

import (
	"context"
	"fmt"
	"log"
	"path/filepath"
	"sync"
	"time"

	"github.com/codewithevilxd/kagex/pkg/client"
)

func main() {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
	defer cancel()

	c, err := client.New(client.Options{Name: "custom-harness"})
	if err != nil {
		log.Fatal(err)
	}

	abs, _ := filepath.Abs("test/node-app")
	sb, err := c.CreateSandbox(ctx, client.CreateSandboxRequest{
		Template:  "auto",
		Workspace: &client.WorkspaceSpec{HostPath: abs, Mode: "sandbox"},
	})
	if err != nil {
		log.Fatal(err)
	}
	defer c.DestroySandbox(context.Background(), sb.ID)

	// Fork the running VM twice (~0.8s each) and race two candidate patches in parallel
	fork, err := c.Fork(ctx, sb.ID, 2)
	if err != nil {
		log.Fatal(err)
	}

	var wg sync.WaitGroup
	for i, clone := range fork.Sandboxes {
		wg.Add(1)
		go func(idx int, id string) {
			defer wg.Done()
			defer c.DestroySandbox(context.Background(), id)
			res, _ := c.Exec(ctx, id, client.ExecRequest{Cmd: "npm test", TimeoutS: 120})
			if *res.ExitCode == 0 {
				diff, _ := c.Diff(ctx, id)
				fmt.Printf("fork %d (%s) passed! artifact=%s\n", idx, id, diff.ArtifactID)
			}
		}(i, clone.ID)
	}
	wg.Wait()
}
```

<details>
<summary><b>Python (Stdlib over Unix Socket or TCP + SSE Streaming) &amp; curl Examples</b></summary>

See the full zero-dependency Python example in [`docs/examples/python-harness/harness.py`](docs/examples/python-harness/harness.py):

```bash
python3 docs/examples/python-harness/harness.py ./test/node-app
# Or over TCP (e.g. Windows / containers):
SANDBOXD_URL=http://127.0.0.1:17070 SANDBOXD_TOKEN="$(sandboxd token)" python3 docs/examples/python-harness/harness.py
```

**curl (Unix Socket):**
```bash
SOCK="$HOME/Library/Application Support/sandboxd/sandboxd.sock"

SBX_ID=$(curl -s --unix-socket "$SOCK" -X POST http://localhost/v1/sandboxes \
  -H 'Content-Type: application/json' \
  -d '{"workspace":{"host_path":"'"$PWD"'"},"template":"auto"}' | jq -r '.id')

curl -s --unix-socket "$SOCK" -X POST "http://localhost/v1/sandboxes/$SBX_ID/exec" \
  -d '{"cmd":"npm test"}'

curl -s --unix-socket "$SOCK" -X DELETE "http://localhost/v1/sandboxes/$SBX_ID"
```

**curl (TCP / Windows Bearer Token):**
```bash
TOKEN=$(sandboxd token)
curl -s -H "Authorization: Bearer $TOKEN" http://127.0.0.1:17070/v1/health
```

</details>

---

## CLI Reference

### `sandboxctl`

| Domain | Subcommands |
| --- | --- |
| **Lifecycle** | `create` · `ps` · `rm` · `pause` · `resume` · `shell` · `port` · `top` |
| **Execution & Logs** | `exec` · `logs` · `grep` |
| **Workspace Sync & Diffs** | `sync` · `cp` · `diff` · `apply` · `pull` · `undo` · `artifacts` |
| **Snapshots & Forking** | `snapshot` · `fork` · `restore` · `recover` |
| **Network & Secrets** | `net` *(allowlist rules & probes)* · `secret` *(host vault management)* |
| **Observability** | `events` *(live SSE stream)* · `trace` *(per-phase latency waterfall)* |
| **System & Harnesses** | `templates` · `gc` *(`--dry-run` supported)* · `doctor` · `mcp install <client>` |

### `sandboxd`

| Subcommand | Description |
| --- | --- |
| `setup-wsl` | *(Windows)* Provision Firecracker, jailer, `nftables`, `iproute2`, and `e2fsprogs` inside WSL2. |
| `install --artifacts _out` | Copy kernel, guest agent, and base rootfs into the daemon data root; register login service unless `--no-service`. |
| `serve` | Run `sandboxd` in the foreground (`--debug`, `--otlp-endpoint`). On Windows, supervises the WSL2 engine cleanly. |
| `doctor` | Inspect hypervisor readiness, sparse/APFS storage headroom, image checksums, and socket/TCP endpoints. |
| `config` | Print effective resolved configuration. |
| `token` | Print API Bearer token for TCP / cross-namespace clients. |
| `uninstall` | Remove startup service while retaining data (`--purge` deletes data after confirmation; `--yes` non-interactive). |
| `version` | Print daemon build version. |

---

## Data Safety

All security guarantees below are enforced in runtime code rather than by prompt instructions alone (see [docs/SECURITY.md](docs/SECURITY.md)):

1. **Isolated Linux Kernel & Zero Shared Folders**: Every sandbox boots its own kernel and rootfs; host directories are never mounted into the VM (`virtio-fs` is disabled). Files move only via explicit traversal-checked copy over `AF_VSOCK`.
2. **One-Way Sync + Audited 3-Way Host Merges**: Deleting or corrupting `/workspace` inside a VM has zero effect on host files. Host writes happen strictly through `apply` or `pull` using temporary `git merge-file` execution — never modifying `.git` refs, index, or branch state — and every modified file is archived first for instant `sandboxctl undo <artifact_id>`.
3. **Traversal-Fenced Deletions**: Cleanup outside per-VM directories passes through [`safefs.RemoveUnder`](internal/safefs/safefs.go), which resolves symlinks and rejects escaping paths.
4. **Zero-Leak Ghost Secrets & Scrubbing**: Sync excludes `.env*`, `*.pem`, `*.key`, `id_*`, `.npmrc`, `.aws`, `.ssh`, and strips auth headers/credentials from `.git/config`. Stored secrets (`0600`) enter VMs solely as placeholders (`sbxph_<name>_<hex>`), are substituted at a per-daemon ECDSA P-256 HTTPS MITM proxy solely for approved hosts, are scrubbed from HTTP responses (`scrubReader`), and are blocked if passed raw in commands, env vars, stdin, or cleartext HTTP.
5. **Scoped Git Push Proxy**: Credentialed git smart-HTTP pushes are constrained by allowed `owner/repo` and branch globs (such as `sbx/*`).
6. **Strict Default-Deny Egress & DNS Rebinding Defense**: Only allowlisted domains resolve and pass. Host loopback (`127.0.0.0/8`), private LAN (RFC1918), link-local/IMDS (`169.254.0.0/16`), and CGNAT (`100.64.0.0/10`) are always denied, including DNS responses pointing to those ranges.
7. **Host API Hardening**: Unix socket callers are authenticated via OS peer credentials (`SO_PEERCRED` / `LOCAL_PEERCRED`), TCP mode enforces Bearer auth, and browser `Origin` / unexpected `Host` headers are rejected against CSRF/DNS rebinding.

---

## Observability

- **Phase-Level Waterfall Tracing**: Run `sandboxctl trace <sbx_id|exe_id>` to inspect microsecond breakdowns across `scheduler.reserve`, `vm.restore`, `guest.configure`, `workspace.sync`, and `exec`.
- **OpenTelemetry Export**: Start the daemon with `sandboxd serve --otlp-endpoint http://127.0.0.1:4318` to ship spans to Jaeger, Grafana Tempo, or any OTLP receiver.
- **Prometheus & Grafana Stack**: Scrape `GET /metrics` directly, import [`infra/observability/grafana-dashboard.json`](infra/observability/grafana-dashboard.json), or launch the pre-wired Compose stack:

```bash
docker compose -f infra/observability/docker-compose.yml up -d
```

---

## Web Interface & 3D Cutaway

The [`web/`](web) workspace powers Kagex's live Next.js 16 + React 19 + Three.js application at **[kagex.vercel.app](https://kagex.vercel.app/)**:

- **Landing Studio ([`/`](https://kagex.vercel.app/))**: Interactive cel-shaded 3D workstation, `#how-it-works` live `$ sandboxctl` simulator (`ls`, `exec`, `curl`, `allow add`, `diff`, `apply`, `undo`) with live **Policy** & **Ghost Secrets** drawers, a 12-tile **Runtime Matrix** that traces straight into `#1–#10` 3D subsystem callouts, plus the **Speed Lab** boot/concurrency simulator.
- **MK-IV Hypervisor Cutaway ([`/cutaway`](https://kagex.vercel.app/cutaway))**: Full-viewport engineering drafting blueprint (`KGX-VM-002`) with live Three.js blade cutaway, interactive `#1–#10` hardware callouts, analog throughput gauge, 4-phase cycle timeline, `Trace | Policy | Diff` inspector, and integrated CLI terminal.
- **Engineering Guides & AI/SEO Discovery ([`/guides`](https://kagex.vercel.app/guides))**: 31 statically pre-rendered technical guides, search/topic hub, JSON-LD (`SoftwareApplication`, `TechArticle`, `FAQPage`, `BreadcrumbList`), multi-sitemap endpoints (`/sitemap.xml`, `/sitemap-index.xml`, `/sitemap-pages.xml`, `/sitemap-guides.xml`, `/sitemap-ai.xml`), plus `/llms.txt` and `/llms-full.txt`.

```bash
cd web && bun install && bun run dev
# Checks enforced in CI:
bun run lint && bunx next typegen && bunx tsc --noEmit && bun run build
```

---

## Project Structure

```text
kagex/
├── .github/                  # CI workflows (Go + Next.js web) & issue/PR templates
├── cmd/                      # Entry points
│   ├── sandboxd/             # Host daemon & Windows->WSL2 Firecracker supervisor
│   ├── sandboxctl/           # CLI client & MCP harness installer
│   ├── sandbox-mcp/          # MCP stdio adapter (11 agent tools)
│   └── sandbox-agent/        # Static Linux guest agent (PID 1 inside every microVM)
├── internal/                 # Core engine & runtime packages
│   ├── agentrules/           # Embedded instructions & SKILL.md for Antigravity, Cursor, Claude, Codex
│   ├── api/                  # Unix/TCP HTTP router, middleware (peercred/bearer/CSRF), SSE streams
│   ├── guest/                # VM runtime: initd, proc (SIGCHLD reaper), execd, spool, files, gRPC server
│   ├── proto/                # Buf config, guest.proto & generated gRPC/protobuf Go bindings
│   ├── service/              # Lifecycle orchestrator: warm pool, templates, sync, diff/apply/pull/undo, fork, GC
│   ├── scheduler/            # Single-goroutine vCPU & RAM quota ledger, priority queue, eviction
│   ├── vmm/                  # Hypervisor drivers (`vz` on macOS, `firecracker` on Linux/WSL2)
│   ├── winwsl/               # Windows WSL2 discovery, path translation, VHDX & TCP port supervision
│   ├── network/              # Egress policy engine, DNS filter, SNI sniff, gVisor usernet, netns/nftables proxy
│   ├── workspace/            # One-way delta tar sync, .git sanitization, 3-way git merge-file, backup/undo
│   ├── output/               # Execution ring buffers, ANSI cleanup, log files, SSE fan-out, grep
│   ├── store/                # SQLite WAL persistence, embedded migrations & sqlc generated queries
│   ├── safefs/               # Symlink-safe fenced delete helpers
│   ├── secrets/              # Host secret store, placeholder generation & response scrubbing
│   └── telemetry/            # OpenTelemetry & Prometheus metrics instrumentation
├── pkg/client/               # Public Go SDK (`CreateSandbox`, `Exec`, `Fork`, `Diff`, `Apply`, `Pull`, `Undo`)
├── infra/                    # macOS entitlements, Ubuntu rootfs builder, Lima dev config, Prometheus/Grafana stack
├── scripts/                  # Windows setup & cross-compilation PowerShell scripts
├── docs/                     # `openapi.yaml`, `ARCHITECTURE.md`, `SECURITY.md`, `TESTING.md`, `CONTRIBUTING.md`, `examples/`
├── test/                     # End-to-end VM tests, fixtures (`node-app`), MCP smoke suites
└── web/                      # Interactive Kagex website & MK-IV 3D Hypervisor Cutaway (Next.js, Three.js, Bun)
```

---

## Development

All primary Go build, cross-vet, codegen, and verification targets are defined in [`Makefile`](Makefile) and run automatically on GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):

| Target | Command | Description |
| --- | --- | --- |
| **Build Images** | `make images` | Fetch sha256-verified guest kernel + build Ubuntu 24.04 ext4 rootfs. |
| **Build Host + Agent** | `make build` | Build host binaries for current OS + static `sandbox-agent` (`amd64`/`arm64`). |
| **Cross-Build Windows** | `make build-windows` | Cross-compile Windows `.exe` binaries (`amd64`/`arm64`) + Linux WSL2 binaries. |
| **Unit Tests** | `make test` | Run Go unit test suite (`go test ./...`; CI runs `go test -race ./...`). |
| **Linux Guest Tests** | `make test-linux` | Cross-compile guest process tests and execute inside `ubuntu:24.04` Docker container. |
| **E2E MicroVM Tests** | `make e2e-darwin` | Run live microVM end-to-end suite (`SANDBOXD_E2E=1 go test -count=1 -v ./test/e2e/...`). |
| **Lint & Cross-Vet** | `make lint` | Run `go vet ./...` across host, Linux (`arm64`/`amd64`), Windows (`amd64`/`arm64`) + `gofmt`. |
| **Codegen** | `make proto` · `make sqlc` | Regenerate protobuf/gRPC (`buf`) and SQLite query bindings (`sqlc`). |
| **Full Verification** | `make verify` | Run `lint`, `test`, and `web-lint` together. |

For detailed contribution guidelines, invariants, and code style rules, see [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md).

---

## License & Maintainer

Maintained by **codewithevilxd** ([nishantgaurav.site](https://nishantgaurav.site) · `codewithevilxd@gmail.com`).

Distributed under the [MIT License](LICENSE). You are free to use, modify, fork, and distribute Kagex—including for commercial workloads—with the copyright notice preserved.

<div align="center">
  <br />
  <sub>Built with care by <a href="https://nishantgaurav.site">codewithevilxd</a> · If Kagex helps keep your local dev environment safe, consider leaving a star ⭐</sub>
</div>
