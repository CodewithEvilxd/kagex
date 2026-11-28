//go:build !windows

package client

import (
	"context"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
)

// DefaultSocket mirrors the daemon's default unix socket location.
func DefaultSocket() string {
	if s := os.Getenv("SANDBOXD_SOCKET"); s != "" {
		return s
	}
	root := os.Getenv("SANDBOXD_ROOT")
	if root == "" {
		home, _ := os.UserHomeDir()
		switch {
		case runtime.GOOS == "darwin":
			root = filepath.Join(home, "Library", "Application Support", "sandboxd")
		case os.Geteuid() == 0 || fileExists("/run/sandboxd/sandboxd.sock"):
			return "/run/sandboxd/sandboxd.sock"
		default:
			root = filepath.Join(home, ".local", "share", "sandboxd")
		}
	}
	p := filepath.Join(root, "sandboxd.sock")
	if len(p) < 100 {
		return p
	}
	return filepath.Join(os.TempDir(), "sandboxd-"+strconv.Itoa(os.Getuid()), "sandboxd.sock")
}

func defaultOSOptions(o Options) Options { return o }

func (c *Client) translateHostPath(_ context.Context, p string) string { return p }
