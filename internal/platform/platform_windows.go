//go:build windows

package platform

import (
	"context"
	"fmt"
	"runtime"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"

	"github.com/codewithevilxd/kagex/internal/scheduler"
	"github.com/codewithevilxd/kagex/internal/winwsl"
)

type memoryStatusEx struct {
	Length               uint32
	MemoryLoad           uint32
	TotalPhys            uint64
	AvailPhys            uint64
	TotalPageFile        uint64
	AvailPageFile        uint64
	TotalVirtual         uint64
	AvailVirtual         uint64
	AvailExtendedVirtual uint64
}

var (
	kernel32               = windows.NewLazySystemDLL("kernel32.dll")
	procGlobalMemoryStatus = kernel32.NewProc("GlobalMemoryStatusEx")
)

// FreeDiskGB returns free bytes (in GiB) on the volume holding path.
func FreeDiskGB(path string) float64 {
	var freeBytesAvailable, totalNumberOfBytes, totalNumberOfFreeBytes uint64
	p, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return 0
	}
	if err := windows.GetDiskFreeSpaceEx(p, &freeBytesAvailable, &totalNumberOfBytes, &totalNumberOfFreeBytes); err != nil {
		return 0
	}
	return float64(freeBytesAvailable) / (1 << 30)
}

// MemoryPressure reads Windows physical memory load percentage.
func MemoryPressure() scheduler.Pressure {
	var ms memoryStatusEx
	ms.Length = uint32(unsafe.Sizeof(ms))
	r, _, _ := procGlobalMemoryStatus.Call(uintptr(unsafe.Pointer(&ms)))
	if r == 0 {
		return scheduler.PressureNormal
	}
	switch {
	case ms.MemoryLoad >= 92:
		return scheduler.PressureCritical
	case ms.MemoryLoad >= 82:
		return scheduler.PressureWarn
	}
	return scheduler.PressureNormal
}

// Checks verifies Windows 10/11 + WSL2 KVM + Firecracker runtime prerequisites.
func Checks(dataRoot string) []Check {
	v := windows.RtlGetVersion()
	winOK := v.MajorVersion >= 10 && v.BuildNumber >= 19041
	osLabel := fmt.Sprintf("Windows %d.%d (build %d)", v.MajorVersion, v.MinorVersion, v.BuildNumber)
	if v.MajorVersion == 10 {
		if v.BuildNumber >= 22000 {
			osLabel = fmt.Sprintf("Windows 11 (build %d)", v.BuildNumber)
		} else {
			osLabel = fmt.Sprintf("Windows 10 (build %d)", v.BuildNumber)
		}
	}
	checks := []Check{
		{
			Name:   "Windows version",
			OK:     winOK,
			Detail: osLabel,
			Fix:    "Windows 10 (build 19041+) or Windows 11 is required for WSL2 KVM",
		},
	}

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	info, err := winwsl.Inspect(ctx, dataRoot)
	if err != nil {
		checks = append(checks, Check{
			Name:   "WSL2 runtime",
			OK:     false,
			Detail: err.Error(),
			Fix:    "enable WSL2 and install a distro: `wsl --install -d Ubuntu-24.04` (then reboot if prompted)",
		})
		return append(checks, CommonChecks(dataRoot)...)
	}

	realFree := info.FreeDiskGB
	diskDetail := fmt.Sprintf("%.1f GB free under %s", info.FreeDiskGB, info.DataRoot)
	if vhdxDir := winwsl.VHDXHostPath(info.Distro); vhdxDir != "" {
		if hostFree := FreeDiskGB(vhdxDir); hostFree > 0 && hostFree < realFree {
			realFree = hostFree
			diskDetail = fmt.Sprintf("%.1f GB physical free for WSL2 VHDX (%s; WSL logical %.1f GB)", hostFree, vhdxDir, info.FreeDiskGB)
		}
	}

	checks = append(checks,
		Check{
			Name:   "WSL2 distro",
			OK:     true,
			Detail: fmt.Sprintf("%s (%s, kernel %s)", info.Distro, info.Arch, info.KernelRelease),
		},
		Check{
			Name:   "WSL2 /dev/kvm",
			OK:     info.HasKVM && info.KVMWritable,
			Detail: boolDetail(info.HasKVM && info.KVMWritable, "/dev/kvm read/write", "missing or inaccessible"),
			Fix:    "enable nested virtualization / SVM / VT-x in BIOS and ensure WSL2 kernel exposes /dev/kvm",
		},
		Check{
			Name:   "WSL2 /dev/net/tun",
			OK:     info.HasTun,
			Detail: boolDetail(info.HasTun, "ready", "missing"),
			Fix:    "run `sandboxd setup-wsl`",
		},
		Check{
			Name:   "WSL2 /dev/vhost-vsock",
			OK:     info.HasVsock,
			Detail: boolDetail(info.HasVsock, "ready", "missing"),
			Fix:    "run `wsl --update` to update the WSL2 Linux kernel",
		},
		Check{
			Name:   "WSL2 firecracker",
			OK:     info.HasFirecracker,
			Detail: boolDetail(info.HasFirecracker, "installed", "not installed"),
			Fix:    "run `sandboxd setup-wsl`",
		},
		Check{
			Name:   "WSL2 nftables & iproute2",
			OK:     info.HasNFT && info.HasIP,
			Detail: boolDetail(info.HasNFT && info.HasIP, "ready", fmt.Sprintf("nft=%v ip=%v", info.HasNFT, info.HasIP)),
			Fix:    "run `sandboxd setup-wsl`",
		},
		Check{
			Name:   "WSL2 sandboxd binary",
			OK:     info.HasSandboxd,
			Detail: boolDetail(info.HasSandboxd, "installed in WSL2 PATH", "not installed"),
			Fix:    "run `sandboxd install --artifacts _out`",
		},
		Check{
			Name:   "WSL2 free disk",
			OK:     realFree >= 10,
			Detail: diskDetail,
			Fix:    "free at least 10 GB on the drive hosting WSL2 ext4.vhdx (or move the WSL distro to a drive with more space)",
		},
		Check{
			Name:   "Windows config disk",
			OK:     FreeDiskGB(dataRoot) >= 0.05,
			Detail: fmt.Sprintf("%.1f GB free under %s", FreeDiskGB(dataRoot), dataRoot),
		},
		Check{
			Name:   "arch",
			OK:     runtime.GOARCH == "arm64" || runtime.GOARCH == "amd64",
			Detail: runtime.GOOS + "/" + runtime.GOARCH,
		},
	)
	return checks
}

func boolDetail(ok bool, good, bad string) string {
	if ok {
		return good
	}
	return bad
}
