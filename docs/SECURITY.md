# Security Model & Policy

Kagex executes untrusted code and AI-generated commands inside isolated microVMs alongside local developer repositories and credentials. The invariants below are enforced across code and verified in automated tests.

## Core Security Boundaries

1. **Kernel & Filesystem Isolation**:
   - Every sandbox runs in its own Linux microVM (`Virtualization.framework` on macOS or `Firecracker` on Linux) rather than sharing the host kernel.
   - Host folders are **never** mounted into VMs (no `virtio-fs` / shared folders). Files move only by explicit tar copy over `AF_VSOCK` with symlink traversal checks (`guest/files`).

2. **One-Way Sync & Safe Host Merges**:
   - Default workspace sync is strictly one-way (`host -> VM`). Deleting or corrupting `/workspace` inside the VM never touches host files.
   - Host writes occur only via explicit `sandboxctl apply` / `pull` (`sandbox_apply` / `sandbox_pull`), both creating a backup tar beforehand (`sandboxctl undo <artifact_id>`) and performing 3-way merges via `git merge-file` on temporary files.
   - Deletions outside the daemon data root must pass through `internal/safefs.RemoveUnder`, which resolves symlinks and refuses root or escaped paths.

3. **Zero-Leak Secret Vault & Egress Scrubbing (`internal/secrets`, `internal/network/egress`)**:
   - Secret sync excludes `.env*`, `*.pem`, `*.key`, `id_*`, `.npmrc`, `.aws`, `.ssh`, and strips credentials/auth headers from synced `.git/config`.
   - Stored host secrets (`0600`) enter VMs only as random placeholders (`sbxph_<name>_<hex>`).
   - Outbound HTTPS traffic to secret-bound hosts is terminated using a per-daemon ECDSA P-256 local CA; real values are swapped in only on approved hosts, echoed secrets are scrubbed from responses (`scrubReader`), and cleartext HTTP requests carrying placeholders are dropped.
   - Git smart-HTTP proxy tokens are restricted to allowed `owner/repo` globs and approved push branch globs (for example `sbx/*`).
   - Commands, env vars, stdin, and synced files containing raw stored secret values are rejected.

4. **Default-Deny Network & DNS Rebinding Protection (`internal/network/policy`, `dns`)**:
   - Default network policy is `allowlist` (package registries, GitHub, Ubuntu mirrors, container registries).
   - Host loopback (`127.0.0.0/8`), private LAN (RFC1918), link-local/cloud metadata (`169.254.0.0/16`), and CGNAT (`100.64.0.0/10`) are always blocked, and DNS answers resolving to those ranges are dropped.

5. **Daemon API Access Control (`internal/api/middleware`)**:
   - Unix domain socket authentication verifies caller UID via OS peer credentials (`SO_PEERCRED` / `LOCAL_PEERCRED`).
   - Optional TCP mode requires a bearer token (`sandboxd token`).
   - Browser `Origin` headers and unexpected `Host` headers are rejected to block CSRF and DNS rebinding attacks.

## Reporting a Vulnerability

Please **do not** open public issues for security vulnerabilities (VM escapes, secret leaks, policy bypasses, or `safefs` escapes).

Report vulnerabilities privately to **codewithevilxd**:
- Email: `codewithevilxd@gmail.com`
- Portfolio: [nishantgaurav.site](https://nishantgaurav.site)
