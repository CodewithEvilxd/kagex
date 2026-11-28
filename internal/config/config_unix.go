//go:build !windows

package config

import (
	"os"
	"path/filepath"
	"runtime"
	"strconv"
)

func defaultDataRootOS() string {
	if runtime.GOOS == "darwin" {
		home, _ := os.UserHomeDir()
		return filepath.Join(home, "Library", "Application Support", "sandboxd")
	}
	if os.Geteuid() == 0 {
		return "/var/lib/sandboxd"
	}
	home, _ := os.UserHomeDir()
	return filepath.Join(home, ".local", "share", "sandboxd")
}

func defaultSocketOS(dataRoot string) string {
	if runtime.GOOS == "linux" && os.Geteuid() == 0 {
		return "/run/sandboxd/sandboxd.sock"
	}
	p := filepath.Join(dataRoot, "sandboxd.sock")
	if len(p) < 100 {
		return p
	}
	return filepath.Join(os.TempDir(), "sandboxd-"+strconv.Itoa(os.Getuid()), "sandboxd.sock")
}

func configPathOS(dataRoot string) string {
	if runtime.GOOS == "linux" && os.Geteuid() == 0 {
		return "/etc/sandboxd/config.yaml"
	}
	return filepath.Join(dataRoot, "config.yaml")
}

// HostUID returns the OS user id for socket peer-credential checks.
func HostUID() int { return os.Getuid() }
