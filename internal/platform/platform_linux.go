package platform

import (
	"fmt"
	"os"
	"os/exec"
	"strconv"
	"strings"

	"golang.org/x/sys/unix"

	"github.com/codewithevilxd/kagex/internal/scheduler"
)

// MemoryPressure uses PSI: sustained "full" stalls are critical.
func MemoryPressure() scheduler.Pressure {
	b, err := os.ReadFile("/proc/pressure/memory")
	if err != nil {
		return scheduler.PressureNormal
	}
	var some, full float64
	for _, line := range strings.Split(string(b), "\n") {
		f := strings.Fields(line)
		if len(f) < 2 {
			continue
		}
		v, _ := strconv.ParseFloat(strings.TrimPrefix(f[1], "avg10="), 64)
		if f[0] == "some" {
			some = v
		} else if f[0] == "full" {
			full = v
		}
	}
	switch {
	case full > 10:
		return scheduler.PressureCritical
	case some > 20:
		return scheduler.PressureWarn
	}
	return scheduler.PressureNormal
}

// Checks returns Linux-specific doctor checks across standard distros and WSL2.
func Checks(dataRoot string) []Check {
	var checks []Check

	f, err := os.OpenFile("/dev/kvm", os.O_RDWR, 0)
	kvmDetail := "ready (/dev/kvm rw)"
	if err != nil {
		kvmDetail = fmt.Sprint(err)
	} else {
		f.Close()
	}
	checks = append(checks, Check{
		Name:   "/dev/kvm",
		OK:     err == nil,
		Detail: kvmDetail,
		Fix:    "enable hardware virtualization (VT-x/AMD-V), load kvm module, or grant access to group kvm (sudo usermod -aG kvm $USER)",
	})

	_, tunErr := os.Stat("/dev/net/tun")
	checks = append(checks, Check{
		Name:   "/dev/net/tun",
		OK:     tunErr == nil,
		Detail: errOrReady(tunErr, "ready"),
		Fix:    "load tun kernel module: sudo modprobe tun",
	})

	_, vsockErr := os.Stat("/dev/vhost-vsock")
	checks = append(checks, Check{
		Name:   "/dev/vhost-vsock",
		OK:     vsockErr == nil,
		Detail: errOrReady(vsockErr, "ready"),
		Fix:    "load vhost_vsock kernel module: sudo modprobe vhost_vsock",
	})

	_, cgErr := os.Stat("/sys/fs/cgroup/cgroup.controllers")
	checks = append(checks, Check{Name: "cgroups v2", OK: cgErr == nil, Detail: errOrReady(cgErr, "unified hierarchy")})

	fcPath, fcErr := exec.LookPath("firecracker")
	checks = append(checks, Check{
		Name:   "firecracker",
		OK:     fcErr == nil,
		Detail: fcPath,
		Fix:    "run infra/scripts/setup-linux.sh (or `sandboxd setup-wsl` on Windows)",
	})

	nftPath, nftErr := exec.LookPath("nft")
	checks = append(checks, Check{
		Name:   "nftables",
		OK:     nftErr == nil,
		Detail: nftPath,
		Fix:    "install nftables (apt install -y nftables | dnf install -y nftables | pacman -S nftables)",
	})

	ipPath, ipErr := exec.LookPath("ip")
	checks = append(checks, Check{
		Name:   "iproute2",
		OK:     ipErr == nil,
		Detail: ipPath,
		Fix:    "install iproute2 (apt install -y iproute2 | dnf install -y iproute)",
	})

	var st unix.Statfs_t
	fsOK := false
	fsDetail := dataRoot
	if unix.Statfs(dataRoot, &st) == nil {
		switch st.Type {
		case 0x58465342: // XFS
			fsOK, fsDetail = true, dataRoot+" (XFS — CoW reflink ready)"
		case 0x9123683e: // btrfs
			fsOK, fsDetail = true, dataRoot+" (btrfs — CoW reflink ready)"
		case 0xef53: // ext4
			fsOK, fsDetail = true, dataRoot+" (ext4 — sparse copy_file_range; XFS/btrfs enables CoW reflinks)"
		case 0x01021994, 0x794c7630: // tmpfs, overlayfs
			fsOK, fsDetail = true, dataRoot+" (sparse copy supported)"
		default:
			fsOK, fsDetail = true, fmt.Sprintf("%s (fs type 0x%x)", dataRoot, st.Type)
		}
	}
	checks = append(checks, Check{
		Name:   "data filesystem",
		OK:     fsOK,
		Detail: fsDetail,
		Fix:    "put data_root on a Linux ext4, XFS, or btrfs filesystem (not an NTFS/Plan9 share)",
	})

	_, psiErr := os.Stat("/proc/pressure/memory")
	checks = append(checks, Check{Name: "PSI", OK: psiErr == nil, Detail: errOrReady(psiErr, "enabled")})
	return append(checks, CommonChecks(dataRoot)...)
}

func errOrReady(err error, ready string) string {
	if err == nil {
		return ready
	}
	return err.Error()
}
