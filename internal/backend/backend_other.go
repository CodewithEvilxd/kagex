//go:build !darwin && !linux

package backend

import (
	"errors"
	"log/slog"
)

// New reports that the daemon hypervisor backend is unavailable on this host OS.
func New(_ string, _ *slog.Logger) (Backend, error) {
	return nil, errors.New("sandboxd backend requires macOS 14+ (Apple Silicon) or Linux with KVM")
}
