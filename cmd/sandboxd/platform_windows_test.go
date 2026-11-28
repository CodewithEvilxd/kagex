//go:build windows

package main

import (
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/codewithevilxd/kagex/internal/config"
)

func TestEndpointHelpers(t *testing.T) {
	c := &config.Config{}
	if got := endpointURLFromConfig(c); got != "http://127.0.0.1:17070" {
		t.Fatalf("endpointURLFromConfig(empty) = %q", got)
	}
	c.TCPListen = ":8080"
	if got := endpointURLFromConfig(c); got != "http://127.0.0.1:8080" {
		t.Fatalf("endpointURLFromConfig(:8080) = %q", got)
	}
}

func TestWinPortFreeOnHostAndProbe(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	addr := ln.Addr().String()
	if winPortFreeOnHost(addr) {
		ln.Close()
		t.Fatalf("expected busy port %s to report unavailable", addr)
	}
	ln.Close()
	if !winPortFreeOnHost(addr) {
		t.Fatalf("expected released port %s to report available", addr)
	}

	nonSandboxd := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))
	defer nonSandboxd.Close()
	if isSandboxd, conflict := probeSandboxdHTTP(nonSandboxd.URL); isSandboxd || !conflict {
		t.Fatalf("expected non-sandboxd server to report conflict, got isSandboxd=%v conflict=%v", isSandboxd, conflict)
	}

	realSandboxd := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Sandboxd-Version", "dev")
		w.WriteHeader(http.StatusUnauthorized)
	}))
	defer realSandboxd.Close()
	if isSandboxd, conflict := probeSandboxdHTTP(realSandboxd.URL); !isSandboxd || conflict {
		t.Fatalf("expected sandboxd 401 with header to validate cleanly, got isSandboxd=%v conflict=%v", isSandboxd, conflict)
	}
}

func TestMergeWSLConfigYAML(t *testing.T) {
	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "config.yaml")

	// Missing Windows config still emits clean WSL2 internal socket/root/tcp_listen.
	b, err := mergeWSLConfigYAML(cfgPath, "127.0.0.1:17070")
	if err != nil {
		t.Fatal(err)
	}
	s := string(b)
	for _, want := range []string{"data_root: /var/lib/sandboxd", "socket: /run/sandboxd/sandboxd.sock", "tcp_listen: 127.0.0.1:17070"} {
		if !strings.Contains(s, want) {
			t.Fatalf("missing %q in:\n%s", want, s)
		}
	}

	// User overrides in Windows config.yaml are preserved into WSL2 while internal paths stay WSL-native.
	userYAML := "data_root: C:\\wrong\\path\nlog_level: debug\nnetwork:\n  allow:\n    - custom.internal\n"
	if err := os.WriteFile(cfgPath, []byte(userYAML), 0o600); err != nil {
		t.Fatal(err)
	}
	b2, err := mergeWSLConfigYAML(cfgPath, "127.0.0.1:17071")
	if err != nil {
		t.Fatal(err)
	}
	s2 := string(b2)
	for _, want := range []string{"log_level: debug", "custom.internal", "data_root: /var/lib/sandboxd", "tcp_listen: 127.0.0.1:17071"} {
		if !strings.Contains(s2, want) {
			t.Fatalf("merged YAML missing %q in:\n%s", want, s2)
		}
	}
}
