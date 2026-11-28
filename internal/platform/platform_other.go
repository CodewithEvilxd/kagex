//go:build !darwin && !linux && !windows

package platform

import (
	"runtime"

	"github.com/codewithevilxd/kagex/internal/scheduler"
)

// FreeDiskGB returns 0 on unsupported daemon host OSes.
func FreeDiskGB(string) float64 { return 0 }

// MemoryPressure reports normal pressure on non-daemon host OSes.
func MemoryPressure() scheduler.Pressure { return scheduler.PressureNormal }

// Checks reports host compatibility for non-supported daemon OSes.
func Checks(dataRoot string) []Check {
	checks := []Check{{
		Name:   "host OS",
		OK:     false,
		Detail: runtime.GOOS + "/" + runtime.GOARCH,
		Fix:    "run sandboxd on macOS 14+ (Apple Silicon), Linux with KVM, or Windows 10/11 with WSL2",
	}}
	return append(checks, CommonChecks(dataRoot)...)
}
