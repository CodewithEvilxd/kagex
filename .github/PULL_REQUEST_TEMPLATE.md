## Summary

Describe the change and why it is needed.

## Safety & Architecture Checklist

- [ ] Sync remains one-way (`host -> VM`); host writes happen only through `apply` / `pull` with tar backups and `undo`.
- [ ] Any path deletions outside the data root go through `internal/safefs.RemoveUnder`.
- [ ] No host folders are shared directly into VMs (vsock copy only).
- [ ] Default egress remains allowlist-only with private/link-local/CGNAT ranges blocked.
- [ ] Added or updated tests (`make verify`).

## Verification

Paste the commands and outputs you ran (`make test`, `make lint`, `make web-lint`, etc.).
