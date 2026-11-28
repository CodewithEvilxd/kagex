# Kagex Architecture

Kagex gives AI coding agents and custom harnesses disposable, single-tenant Linux microVMs running locally on **macOS** (`Virtualization.framework`), **Linux** (`Firecracker` + KVM), and **Windows 10/11** (native Windows CLI/MCP/supervisor + WSL2 KVM `Firecracker`).

## System Topology

```mermaid
flowchart LR
  subgraph Clients["AI Harnesses & SDKs"]
    ide["Antigravity · Cursor · Claude Code · Codex"]
    sdk["Go SDK (pkg/client) · HTTP / curl"]
  end

  mcp["sandbox-mcp (stdio)"]
  daemon["sandboxd (Host Daemon / Win-WSL2 Supervisor)"]

  subgraph Core["Host Control Plane"]
    sched["Scheduler (vCPU/RAM actor loop)"]
    store["SQLite WAL + Artifacts"]
    sync["Workspace Delta Sync & 3-Way Apply"]
    net["DNS + Egress MITM Proxy & Secret Vault"]
  end

  subgraph VMs["Disposable Linux microVMs"]
    vm["sandbox-agent (PID 1) · vsock :52"]
  end

  ide -- "MCP (JSON-RPC stdio)" --> mcp
  mcp -- "HTTP (Unix socket)" --> daemon
  sdk -- "HTTP (Unix socket / TCP+Bearer)" --> daemon
  daemon --- Core
  daemon -- "gRPC over AF_VSOCK" --> vm
  vm -- "All outbound packets" --> net
```

## Core Subsystems

| Layer | Location | Responsibility |
| :--- | :--- | :--- |
| **Binaries** | `cmd/` | `sandboxd` (host daemon), `sandboxctl` (CLI + MCP installer), `sandbox-mcp` (MCP stdio server), `sandbox-agent` (Linux PID 1 guest agent). |
| **Contracts & Docs** | `docs/` & `internal/proto/` | HTTP REST spec (`docs/openapi.yaml`) and guest gRPC protocol (`internal/proto/guest/v1/guest.proto`). |
| **Guest Runtime** | `internal/guest/` | `initd` (initramfs `switch_root`, mounts, netlink setup, deadman timer), `proc` (singleton `SIGCHLD` reaper), `execd` (PTY/pipes, process groups, `/proc/vmstat` OOM check), `spool` (on-disk frame replay), `files` (traversal-safe tar ops), `server` (vsock gRPC). |
| **Orchestration** | `internal/service/` | Sandbox lifecycle, warm pool, golden snapshots, CoW forks, repo template auto-builds, auto-pull, and rescue-VM crash recovery (`recover.go`). |
| **Admission** | `internal/scheduler/` | Channel-based single-goroutine quota ledger (`vCPU`, `RAM`), priority queueing, and memory-pressure pool eviction. |
| **Hypervisors** | `internal/vmm/` & `internal/winwsl/` | `vz` (macOS `Virtualization.framework` + APFS `clonefile`), `firecracker` (Linux/WSL2 KVM + `FICLONE` / sparse `SEEK_DATA`+`CopyFileRange`), and `winwsl` (WSL2 distro discovery, Windows<->Linux path translation, physical VHDX disk checks, and conflict-safe loopback TCP supervision). |
| **Egress & Secrets** | `internal/network/` & `internal/secrets/` | Policy engine (`none`, `allowlist`, `full`, `@presets`), DNS rebinding defense, SNI/Host sniffing, ECDSA P-256 local CA, placeholder injection (`sbxph_...`), response secret scrubbing, and Git branch push enforcement. |
| **Workspace** | `internal/workspace/` | One-way delta tar sync, `.git/config` credential stripping, tar backups, `git merge-file` 3-way host apply, and `undo`. |
| **Storage** | `internal/store/` | SQLite in WAL mode (single writer, 8-reader pool), embedded SQL migrations, and `sqlc`-generated queries (`internal/store/db`). |

## Lifecycle Flows

1. **Create (`sandboxctl create` / first `sandbox_exec`)**: Scheduler checks resource budgets -> attaches from warm pool (~20–50 ms) or clones golden/template snapshot via CoW (~0.5 s) or cold-boots -> syncs host workspace into `/workspace` -> runs optional `--setup` with open network, then switches to allowlist lockdown.
2. **Execute (`sandbox_exec`)**: Delta-syncs recent host edits -> sends `Exec` RPC over vsock port `52` -> `execd` runs `bash -lc` in its own process group (`agent` user) while `spool` records unacked frames -> checks OOM counters & git `changed_files` -> optionally auto-pulls manifests/lockfiles with a backup.
3. **Apply (`sandbox_apply` / `sandbox_pull`)**: Creates a backup tar artifact of touched host files -> runs `git merge-file` on temp files (never mutating host `.git` state) -> supports instant rollback via `sandboxctl undo <artifact_id>`.
