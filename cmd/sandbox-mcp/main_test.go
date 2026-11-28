package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"runtime"
	"strings"
	"testing"

	"github.com/codewithevilxd/kagex/pkg/client"
)

func TestFmtHelpersAndWorkspaceResolution(t *testing.T) {
	if got := truncate("abcdef", 3); got != "abc…" {
		t.Fatalf("truncate = %q", got)
	}
	code := 2
	out := fmtExec(client.Execution{
		ID: "exe_1", Status: "failed", ExitCode: &code, DurationMs: 1200,
		Stdout: "out\n", Stderr: "err\n", NetworkDenied: []string{"api.stripe.com"},
		ChangedFiles: []string{"sum.js"},
	}, "(started sandbox sbx_1)")
	for _, want := range []string{"exit_code: 2 (failed in 1.2s)", "network_blocked: api.stripe.com", "changed_files", "sum.js"} {
		if !strings.Contains(out, want) {
			t.Fatalf("fmtExec missing %q in:\n%s", want, out)
		}
	}

	ap := fmtApply(client.ApplyResult{
		Applied: 1, Conflicts: 0, Skipped: 1, BackupArtifactID: "art_1",
		Files: []client.FileResult{{Action: "written", Path: "a.go"}, {Action: "skipped", Path: "b.go", Reason: "dirty"}},
	})
	if !strings.Contains(ap, "backup: art_1") || !strings.Contains(ap, "applied 1, conflicts 0, skipped 1") {
		t.Fatalf("unexpected fmtApply output:\n%s", ap)
	}

	wsDir := t.TempDir()
	t.Setenv("SANDBOX_WORKSPACE", "${unexpanded}")
	a := &adapter{}
	got := a.resolveWorkspace(context.Background(), nil)
	wd, _ := os.Getwd()
	if got != wd {
		t.Fatalf("resolveWorkspace = %q, want cwd %q when SANDBOX_WORKSPACE has ${...}", got, wd)
	}
	t.Setenv("SANDBOX_WORKSPACE", wsDir)
	b := &adapter{}
	if got := b.resolveWorkspace(context.Background(), nil); got != wsDir {
		t.Fatalf("resolveWorkspace = %q, want %q", got, wsDir)
	}
}

func TestExplicitSandboxDoesNotResetSession(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNotFound)
		_ = json.NewEncoder(w).Encode(client.ErrorBody{Error: client.ErrorDetail{Code: "not_found", Message: "missing fork"}})
	}))
	defer srv.Close()

	cl, err := client.New(client.Options{URL: srv.URL, Token: "t", Name: "mcp-test"})
	if err != nil {
		t.Fatal(err)
	}
	a := &adapter{cl: cl, sandboxID: "sbx_session"}
	id, _, err := a.sandbox(context.Background(), nil, "sbx_fork_dead")
	if err != nil || id != "sbx_fork_dead" {
		t.Fatalf("explicit sandbox return = (%q, %v)", id, err)
	}
	if a.sandboxID != "sbx_session" {
		t.Fatal("explicit sandbox lookup mutated session sandbox")
	}
}

func TestFileURIToPathAndRootGuard(t *testing.T) {
	u, _ := url.Parse("file:///D:/work/my-repo")
	got := fileURIToPath(u)
	if runtime.GOOS == "windows" {
		if got != `D:\work\my-repo` {
			t.Fatalf("fileURIToPath = %q, want D:\\work\\my-repo", got)
		}
		enc, _ := url.Parse("file:///d%3A/Users/Alice%20Smith/my%20repo")
		if g := fileURIToPath(enc); g != `d:\Users\Alice Smith\my repo` {
			t.Fatalf("percent-encoded fileURIToPath = %q", g)
		}
		unc, _ := url.Parse("file://fileserver/share/repo")
		if g := fileURIToPath(unc); g != `\\fileserver\share\repo` {
			t.Fatalf("UNC fileURIToPath = %q", g)
		}
		if !isRootOrHome(`C:\`, `C:\Users\alice`) {
			t.Fatal("expected C:\\ to be flagged as root")
		}
		if isRootOrHome(`C:\Users\alice\repo`, `C:\Users\alice`) {
			t.Fatal("did not expect repo subdir to be flagged as root")
		}
	} else if got != "/D:/work/my-repo" {
		t.Fatalf("fileURIToPath = %q", got)
	}
}
