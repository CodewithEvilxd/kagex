#!/usr/bin/env bash
# Downloads an uncompressed Linux guest kernel into _out/images/vmlinux-<arch>.
# Supports arm64 (macOS Virtualization.framework & Linux KVM) and amd64
# (Linux KVM & Windows WSL2 Firecracker).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DL="$ROOT/_out/dl"
OUT="$ROOT/_out/images"

host_arch() {
  case "$(uname -m)" in
    aarch64|arm64) echo "arm64" ;;
    x86_64|amd64)  echo "amd64" ;;
    *) echo "unsupported arch: $(uname -m)" >&2; exit 1 ;;
  esac
}

ARCH="${ARCH:-$(host_arch)}"
KATA_VERSION="3.17.0"

sha256_verify() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum -c -
  else
    shasum -a 256 -c -
  fi
}

sha256_emit() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1"
  else
    shasum -a 256 "$1"
  fi
}

fetch() {
  local url="$1" dst="$2"
  curl -4 -fL --retry 3 -o "$dst" "$url" || curl -fL --retry 3 -o "$dst" "$url"
}

mkdir -p "$DL" "$OUT"

if [[ "$ARCH" == "arm64" ]]; then
  TARBALL="kata-static-${KATA_VERSION}-arm64.tar.xz"
  TARBALL_SHA256="647c7612e6edf789d5e14698c48c99d8bac15ad139ffaa1c8bb7d229f748d181"
  KERNEL_MEMBER="./opt/kata/share/kata-containers/vmlinux-6.12.28-153"
  KERNEL_SHA256="67bac9f416af4cdc9b151e4ba4962d6515e0ad7acc53816761cf964aa6af6ea0"

  if [[ -f "$OUT/vmlinux-arm64" ]] && echo "$KERNEL_SHA256  $OUT/vmlinux-arm64" | sha256_verify >/dev/null 2>&1; then
    echo "kernel already present: $OUT/vmlinux-arm64"
    exit 0
  fi
  if [[ ! -f "$DL/$TARBALL" ]]; then
    fetch "https://github.com/kata-containers/kata-containers/releases/download/${KATA_VERSION}/${TARBALL}" "$DL/$TARBALL.part"
    mv "$DL/$TARBALL.part" "$DL/$TARBALL"
  fi
  echo "$TARBALL_SHA256  $DL/$TARBALL" | sha256_verify
  tar -xJf "$DL/$TARBALL" -C "$DL" "$KERNEL_MEMBER"
  cp "$DL/${KERNEL_MEMBER#./}" "$OUT/vmlinux-arm64.tmp"
  echo "$KERNEL_SHA256  $OUT/vmlinux-arm64.tmp" | sha256_verify
  mv "$OUT/vmlinux-arm64.tmp" "$OUT/vmlinux-arm64"
  sha256_emit "$OUT/vmlinux-arm64" > "$OUT/vmlinux-arm64.sha256"
  echo "kernel: $OUT/vmlinux-arm64"
  exit 0
fi

# amd64 (x86_64): prefer lightweight Firecracker CI kernel, fall back to Kata static amd64.
DEST="$OUT/vmlinux-amd64"
if [[ -f "$DEST" ]] && [[ -s "$DEST" ]]; then
  echo "kernel already present: $DEST"
  exit 0
fi

FC_URL="${FC_KERNEL_URL:-https://s3.amazonaws.com/spec.ccfc.min/firecracker-ci/v1.12/x86_64/vmlinux-6.1.128}"
if [[ "${KERNEL_SOURCE:-auto}" != "kata" ]] && fetch "$FC_URL" "$DEST.tmp" 2>/dev/null; then
  mv "$DEST.tmp" "$DEST"
  sha256_emit "$DEST" > "$DEST.sha256"
  echo "kernel (firecracker-ci x86_64): $DEST"
  exit 0
fi
rm -f "$DEST.tmp"

TARBALL="kata-static-${KATA_VERSION}-amd64.tar.xz"
if [[ ! -f "$DL/$TARBALL" ]]; then
  fetch "https://github.com/kata-containers/kata-containers/releases/download/${KATA_VERSION}/${TARBALL}" "$DL/$TARBALL.part"
  mv "$DL/$TARBALL.part" "$DL/$TARBALL"
fi
MEMBER="$(tar -tJf "$DL/$TARBALL" | grep -E '\./opt/kata/share/kata-containers/vmlinux-[0-9]' | grep -v 'debug\|compressed\|nvidia' | head -n1)"
test -n "$MEMBER" || { echo "could not locate vmlinux inside $TARBALL" >&2; exit 1; }
tar -xJf "$DL/$TARBALL" -C "$DL" "$MEMBER"
cp "$DL/${MEMBER#./}" "$DEST.tmp"
mv "$DEST.tmp" "$DEST"
sha256_emit "$DEST" > "$DEST.sha256"
echo "kernel (kata amd64): $DEST"
