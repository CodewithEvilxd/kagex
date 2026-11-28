#!/usr/bin/env bash
# Installs runtime dependencies for Kagex on any Linux host or WSL2 distro:
# Firecracker (+ jailer), nftables, iproute2, curl, and e2fsprogs.
set -euo pipefail

[ "$(id -u)" = 0 ] || { echo "run as root (e.g. sudo $0)" >&2; exit 1; }

ARCH="$(uname -m)" # x86_64 | aarch64
FC_VERSION="${FC_VERSION:-v1.12.1}"

install_pkgs() {
  if command -v apt-get >/dev/null 2>&1; then
    apt-get update -q
    DEBIAN_FRONTEND=noninteractive apt-get install -y -q nftables iproute2 curl ca-certificates e2fsprogs xz-utils tar
  elif command -v dnf >/dev/null 2>&1; then
    dnf install -y -q nftables iproute curl ca-certificates e2fsprogs xz tar
  elif command -v pacman >/dev/null 2>&1; then
    pacman -Sy --noconfirm --needed nftables iproute2 curl ca-certificates e2fsprogs xz tar
  elif command -v apk >/dev/null 2>&1; then
    apk add --no-cache nftables iproute2 curl ca-certificates e2fsprogs xz tar
  else
    echo "unsupported Linux package manager; install nftables, iproute2, curl, tar, e2fsprogs manually" >&2
    exit 1
  fi
}

install_pkgs

if ! command -v firecracker >/dev/null 2>&1; then
  t="$(mktemp -d)"
  trap 'rm -rf "$t"' EXIT
  base="https://github.com/firecracker-microvm/firecracker/releases/download/${FC_VERSION}"
  tgz="firecracker-${FC_VERSION}-${ARCH}.tgz"
  curl -4 -fsSL --retry 3 -o "$t/$tgz" "$base/$tgz" || curl -fsSL --retry 3 -o "$t/$tgz" "$base/$tgz"
  curl -4 -fsSL --retry 3 -o "$t/$tgz.sha256.txt" "$base/$tgz.sha256.txt" || curl -fsSL --retry 3 -o "$t/$tgz.sha256.txt" "$base/$tgz.sha256.txt"
  (cd "$t" && sha256sum -c "$tgz.sha256.txt")
  tar -xzf "$t/$tgz" -C "$t"
  install -m 0755 "$t/release-${FC_VERSION}-${ARCH}/firecracker-${FC_VERSION}-${ARCH}" /usr/local/bin/firecracker
  install -m 0755 "$t/release-${FC_VERSION}-${ARCH}/jailer-${FC_VERSION}-${ARCH}" /usr/local/bin/jailer
fi

modprobe tun 2>/dev/null || true
modprobe vhost_vsock 2>/dev/null || true

firecracker --version
nft --version
