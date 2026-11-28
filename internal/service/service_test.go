package service

import (
	"database/sql"
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"github.com/codewithevilxd/kagex/internal/scheduler"
)

func TestAsErrorMappings(t *testing.T) {
	if e := AsError(sql.ErrNoRows); e.Status != 404 || e.Code != "not_found" {
		t.Fatalf("sql.ErrNoRows -> %+v", e)
	}
	if e := AsError(errTimeout); e.Status != 504 || e.Code != "timeout" {
		t.Fatalf("errTimeout -> %+v", e)
	}
	capErr := &scheduler.ErrCapacity{Reason: "mem full"}
	if e := AsError(capErr); e.Status != 503 || e.Code != "capacity_exhausted" || !e.Retryable {
		t.Fatalf("ErrCapacity -> %+v", e)
	}
	if e := AsError(errors.New("boom")); e.Status != 500 || e.Code != "internal" {
		t.Fatalf("generic -> %+v", e)
	}
}

func TestDetectStackAndAutoPull(t *testing.T) {
	dir := t.TempDir()
	for _, f := range []string{"package.json", "bun.lock", "go.mod"} {
		if err := os.WriteFile(filepath.Join(dir, f), []byte("{}"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	d := DetectStack(dir)
	if !strings.Contains(d.Stack, "node-bun") || !strings.Contains(d.Stack, "go") {
		t.Fatalf("unexpected detected stack: %+v", d)
	}
	wantArch := "linux-amd64"
	if runtime.GOARCH == "arm64" {
		wantArch = "linux-arm64"
	}
	goCmd := d.Install[len(d.Install)-1]
	if !strings.Contains(goCmd, wantArch) {
		t.Fatalf("Go stack install command %q missing host arch %q", goCmd, wantArch)
	}

	expanded := expandAutoPull([]string{" default ", "../evil", ".git/config", "/abs", "go.mod", "custom.out"})
	if len(expanded) != len(DefaultAutoPull)+1 {
		t.Fatalf("unexpected expanded auto-pull count (%d): %v", len(expanded), expanded)
	}
	if !matchAutoPull("web/package.json", []string{"package.json"}) || matchAutoPull("src/app.go", []string{"package.json"}) {
		t.Fatal("matchAutoPull failed")
	}
}
