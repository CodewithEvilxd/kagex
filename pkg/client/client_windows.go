//go:build windows

package client

import (
	"context"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/codewithevilxd/kagex/internal/winwsl"
)

func winDataRoot() string {
	if r := os.Getenv("SANDBOXD_ROOT"); r != "" {
		return r
	}
	if r := os.Getenv("LOCALAPPDATA"); r != "" {
		return filepath.Join(r, "sandboxd")
	}
	if cfgDir, err := os.UserConfigDir(); err == nil && cfgDir != "" {
		return filepath.Join(cfgDir, "sandboxd")
	}
	home, _ := os.UserHomeDir()
	return filepath.Join(home, ".kagex")
}

// DefaultSocket returns the fallback unix socket path on Windows.
func DefaultSocket() string {
	if s := os.Getenv("SANDBOXD_SOCKET"); s != "" {
		return s
	}
	return filepath.Join(winDataRoot(), "sandboxd.sock")
}

func defaultOSOptions(o Options) Options {
	if o.Socket != "" || o.URL != "" {
		return o
	}
	root := winDataRoot()
	ep, tok, _ := winwsl.LocalConnection(root)
	if ep != "" {
		o.URL = ep
	} else {
		o.URL = winwsl.DefaultTCPEndpoint
	}
	if o.Token == "" && tok != "" {
		o.Token = tok
	}
	if o.Token == "" {
		ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
		defer cancel()
		if distro, err := winwsl.ResolveDistro(ctx, root); err == nil {
			out, err := winwsl.RunRoot(ctx, distro, "cat /var/lib/sandboxd/token 2>/dev/null || cat ~/.local/share/sandboxd/token 2>/dev/null || true")
			if err == nil {
				if t := strings.TrimSpace(string(out)); strings.HasPrefix(t, "sbx_") {
					o.Token = t
					_ = winwsl.WriteConnection(root, o.URL, t, distro)
				}
			}
		}
	}
	return o
}

func isLoopbackHTTP(base string) bool {
	u, err := url.Parse(base)
	if err != nil {
		return false
	}
	h := u.Hostname()
	return h == "127.0.0.1" || strings.EqualFold(h, "localhost") || h == "::1"
}

func (c *Client) needsLinuxPathTranslation(ctx context.Context) bool {
	if !isLoopbackHTTP(c.base) {
		return false
	}
	c.remoteMu.Lock()
	if c.remoteChecked {
		v := c.remoteWSL
		c.remoteMu.Unlock()
		return v
	}
	c.remoteMu.Unlock()

	hctx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()
	h, err := c.Health(hctx)
	isWSL := err == nil && (h.Backend == "firecracker" || strings.HasPrefix(h.DataRoot, "/"))

	c.remoteMu.Lock()
	c.remoteChecked = true
	c.remoteWSL = isWSL
	c.remoteMu.Unlock()
	return isWSL
}

func (c *Client) translateHostPath(ctx context.Context, p string) string {
	if p == "" || !winwsl.LooksLikeWindowsPath(p) {
		return p
	}
	if !c.needsLinuxPathTranslation(ctx) {
		return p
	}
	distro, _ := winwsl.ResolveDistro(ctx, winDataRoot())
	lp, err := winwsl.ToLinuxPath(ctx, distro, p)
	if err == nil && lp != "" {
		return lp
	}
	return p
}
