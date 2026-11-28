//go:build windows

package config

import (
	"os"
	"path/filepath"
)

func defaultDataRootOS() string {
	if r := os.Getenv("LOCALAPPDATA"); r != "" {
		return filepath.Join(r, "sandboxd")
	}
	if cfgDir, err := os.UserConfigDir(); err == nil && cfgDir != "" {
		return filepath.Join(cfgDir, "sandboxd")
	}
	home, _ := os.UserHomeDir()
	return filepath.Join(home, ".kagex")
}

func defaultSocketOS(dataRoot string) string {
	return filepath.Join(dataRoot, "sandboxd.sock")
}

func configPathOS(dataRoot string) string {
	return filepath.Join(dataRoot, "config.yaml")
}

// HostUID returns -1 on Windows (Unix numeric UIDs are inapplicable).
func HostUID() int { return -1 }
