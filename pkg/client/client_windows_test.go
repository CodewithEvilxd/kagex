//go:build windows

package client

import (
	"path/filepath"
	"testing"

	"github.com/codewithevilxd/kagex/internal/winwsl"
)

func TestWindowsClientAutoDiscoveryAndLoopback(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("SANDBOXD_ROOT", "")
	t.Setenv("SANDBOXD_SOCKET", "")
	t.Setenv("SANDBOXD_URL", "")
	t.Setenv("SANDBOXD_TOKEN", "")
	t.Setenv("LOCALAPPDATA", dir)

	root := winDataRoot()
	wantRoot := filepath.Join(dir, "sandboxd")
	if root != wantRoot {
		t.Fatalf("winDataRoot = %q, want %q", root, wantRoot)
	}
	if err := winwsl.WriteConnection(root, "http://127.0.0.1:7171", "sbx_tok_test", "Ubuntu"); err != nil {
		t.Fatal(err)
	}
	opts := defaultOSOptions(Options{})
	if opts.URL != "http://127.0.0.1:7171" || opts.Token != "sbx_tok_test" {
		t.Fatalf("defaultOSOptions = %+v", opts)
	}
	if !isLoopbackHTTP("http://127.0.0.1:7171") || !isLoopbackHTTP("http://localhost:7070") || isLoopbackHTTP("https://example.com") {
		t.Fatal("unexpected isLoopbackHTTP result")
	}
}
