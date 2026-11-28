#!/usr/bin/env bash
# Builds the base guest rootfs as a sparse ext4 file into _out/images/.
# Uses Docker when available (macOS / Linux / Windows Docker Desktop), or falls
# back cleanly to native Linux debootstrap + chroot when run as root on Linux/WSL2.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/_out/images"
SIZE="${ROOTFS_SIZE:-4G}"

host_arch() {
  case "$(uname -m)" in
    aarch64|arm64) echo "arm64" ;;
    x86_64|amd64)  echo "amd64" ;;
    *) echo "unsupported arch: $(uname -m)" >&2; exit 1 ;;
  esac
}

ARCH="${ARCH:-$(host_arch)}"
TAG="sandboxd-base:dev-$ARCH"
OUT_IMG="$OUT/base-rootfs-$ARCH.ext4"

sha256_emit() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1"
  else
    shasum -a 256 "$1"
  fi
}

mkdir -p "$OUT"

if [[ "${ROOTFS_METHOD:-auto}" != "native" ]] && command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  docker build --platform "linux/$ARCH" -t "$TAG" "$ROOT/infra/image"

  cid="$(docker create --platform "linux/$ARCH" "$TAG" /bin/true)"
  trap 'docker rm -f "$cid" >/dev/null 2>&1 || true' EXIT
  docker export "$cid" -o "$OUT/base-rootfs-$ARCH.tar"

  rm -f "$OUT_IMG.tmp"
  MSYS_NO_PATHCONV=1 docker run --rm --platform "linux/$ARCH" -v "$OUT:/out" debian:trixie-slim sh -euc "
    apt-get update -qq && apt-get install -y -qq e2fsprogs >/dev/null
    mkdir /r && tar -xpf /out/base-rootfs-$ARCH.tar -C /r --numeric-owner
    rm -f /r/.dockerenv
    printf 'nameserver 192.168.127.1\n' > /r/etc/resolv.conf
    printf '127.0.0.1 localhost\n127.0.1.1 sandbox\n' > /r/etc/hosts
    mke2fs -q -t ext4 -L sbxroot -E root_owner=0:0 -d /r /out/base-rootfs-$ARCH.ext4.tmp $SIZE
  "
  mv "$OUT_IMG.tmp" "$OUT_IMG"
  rm -f "$OUT/base-rootfs-$ARCH.tar"
  sha256_emit "$OUT_IMG" | tee "$OUT_IMG.sha256"
  exit 0
fi

# Native Linux / WSL2 fallback (Docker daemon not running).
if [[ "$(uname -s)" != "Linux" ]] || [[ "$(id -u)" != "0" ]]; then
  echo "Docker daemon is not reachable. Start Docker (or on Linux/WSL2 run as root for native debootstrap build)." >&2
  exit 1
fi

command -v apt-get >/dev/null 2>&1 || { echo "Docker not running and apt-get unavailable for native Ubuntu rootfs build" >&2; exit 1; }
apt-get update -qq
DEBIAN_FRONTEND=noninteractive apt-get install -y -qq debootstrap e2fsprogs curl ca-certificates >/dev/null

WORK="$(mktemp -d /tmp/sbx-rootfs.XXXXXX)"
R="$WORK/rootfs"
cleanup() {
  for mp in dev/pts dev proc sys; do
    umount -lf "$R/$mp" 2>/dev/null || true
  done
  rm -rf "$WORK"
}
trap cleanup EXIT

MIRROR="http://archive.ubuntu.com/ubuntu"
if [[ "$ARCH" == "arm64" ]]; then
  MIRROR="http://ports.ubuntu.com/ubuntu-ports"
fi

mkdir -p "$R"
debootstrap --arch="$ARCH" --variant=minbase --include=ca-certificates,gnupg noble "$R" "$MIRROR"

cat > "$R/etc/apt/sources.list" <<EOF
deb $MIRROR noble main restricted universe multiverse
deb $MIRROR noble-updates main restricted universe multiverse
EOF
if [[ "$ARCH" == "amd64" ]]; then
  echo "deb http://security.ubuntu.com/ubuntu noble-security main restricted universe multiverse" >> "$R/etc/apt/sources.list"
fi

mount --bind /dev "$R/dev"
mount --bind /dev/pts "$R/dev/pts"
mount -t proc proc "$R/proc"
mount -t sysfs sysfs "$R/sys"
cp /etc/resolv.conf "$R/etc/resolv.conf" || printf 'nameserver 1.1.1.1\nnameserver 8.8.8.8\n' > "$R/etc/resolv.conf"

cp "$ROOT/infra/image/start-docker" "$R/usr/local/sbin/start-docker"
cp "$ROOT/infra/image/docker-wrapper" "$R/usr/local/bin/docker"
chmod 0755 "$R/usr/local/sbin/start-docker" "$R/usr/local/bin/docker"

chroot "$R" /usr/bin/env DEBIAN_FRONTEND=noninteractive bash -eu <<'CHROOT_EOF'
apt-get update -qq
apt-get install -y -qq --no-install-recommends \
  ca-certificates curl wget git sudo build-essential pkg-config \
  python3 python3-pip python3-venv python-is-python3 \
  iproute2 iputils-ping dnsutils procps psmisc less vim-tiny \
  e2fsprogs unzip xz-utils zstd jq file openssh-client tzdata locales \
  docker.io docker-compose-v2 iptables
curl -4 -fsSL --retry 3 https://deb.nodesource.com/setup_22.x | bash - || curl -fsSL --retry 3 https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y -qq --no-install-recommends nodejs
npm install -g corepack && corepack enable
apt-get clean && rm -rf /var/lib/apt/lists/* /root/.npm /tmp/*
update-alternatives --set iptables /usr/sbin/iptables-legacy
update-alternatives --set ip6tables /usr/sbin/ip6tables-legacy
(userdel -r ubuntu 2>/dev/null || true)
useradd -m -u 1000 -U -s /bin/bash -G docker agent
echo 'agent ALL=(ALL) NOPASSWD:ALL' > /etc/sudoers.d/agent
chmod 0440 /etc/sudoers.d/agent
mkdir -p /workspace /var/lib/sandbox-agent/spool
chown agent:agent /workspace
echo 'sandbox' > /etc/hostname
locale-gen en_US.UTF-8
printf 'export LANG=en_US.UTF-8\nexport PATH=$HOME/.local/bin:$PATH\n' > /etc/profile.d/sandbox.sh
CHROOT_EOF

for mp in dev/pts dev proc sys; do
  umount -lf "$R/$mp" 2>/dev/null || true
done
printf 'nameserver 192.168.127.1\n' > "$R/etc/resolv.conf"
printf '127.0.0.1 localhost\n127.0.1.1 sandbox\n' > "$R/etc/hosts"

rm -f "$OUT_IMG.tmp"
mke2fs -q -t ext4 -L sbxroot -E root_owner=0:0 -d "$R" "$WORK/rootfs.ext4" "$SIZE"
cp --sparse=always "$WORK/rootfs.ext4" "$OUT_IMG.tmp"
mv "$OUT_IMG.tmp" "$OUT_IMG"
sha256_emit "$OUT_IMG" | tee "$OUT_IMG.sha256"
