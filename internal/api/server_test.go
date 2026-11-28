package api

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"gopkg.in/yaml.v3"

	"github.com/codewithevilxd/kagex/docs"
	"github.com/codewithevilxd/kagex/internal/api/middleware"
	"github.com/codewithevilxd/kagex/internal/backend"
	"github.com/codewithevilxd/kagex/internal/config"
	"github.com/codewithevilxd/kagex/internal/service"
	"github.com/codewithevilxd/kagex/internal/store"
	"github.com/codewithevilxd/kagex/internal/vmm"
	"github.com/codewithevilxd/kagex/pkg/client"
)

type stubDriver struct{}

func (stubDriver) Name() string                   { return "stub" }
func (stubDriver) Version() string                { return "0.0.1" }
func (stubDriver) Capabilities() vmm.Capabilities { return vmm.Capabilities{Backend: "stub"} }
func (stubDriver) Boot(context.Context, vmm.Spec) (vmm.Machine, error) {
	return nil, vmm.ErrUnsupported
}
func (stubDriver) Restore(context.Context, vmm.SnapshotFiles, vmm.Spec) (vmm.Machine, error) {
	return nil, vmm.ErrUnsupported
}
func (stubDriver) CloneFile(string, string) error { return vmm.ErrUnsupported }

type stubBackend struct{}

func (stubBackend) Driver() vmm.Driver                             { return stubDriver{} }
func (stubBackend) NewNet(backend.NetOptions) (backend.Net, error) { return nil, vmm.ErrUnsupported }

func newTestServer(t *testing.T) (*Server, *middleware.Token, string) {
	t.Helper()
	dir := t.TempDir()
	kdir := filepath.Join(dir, "kernels")
	if err := os.MkdirAll(kdir, 0o700); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{service.KernelFile(), service.AgentFile()} {
		if err := os.WriteFile(filepath.Join(kdir, name), make([]byte, 32), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	cfg := config.Default()
	cfg.DataRoot = dir
	cfg.Socket = filepath.Join(dir, "sandboxd.sock")
	cfg.WarmPool.Enabled = false

	st, err := store.Open(context.Background(), cfg.Dir("state.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = st.Close() })

	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	mgr, err := service.New(context.Background(), cfg, st, stubBackend{}, log)
	if err != nil {
		t.Fatal(err)
	}
	tok, raw, err := middleware.LoadOrCreateToken(cfg.Dir("token"))
	if err != nil {
		t.Fatal(err)
	}
	srv := New(mgr, log, []byte("openapi: 3.1.0\n"), nil)
	return srv, tok, raw
}

func TestServerRoutesAndSecretsLifecycle(t *testing.T) {
	srv, tok, raw := newTestServer(t)
	h := srv.Handler(tok)

	do := func(method, target string, body any) *httptest.ResponseRecorder {
		var r io.Reader
		if body != nil {
			b, _ := json.Marshal(body)
			r = bytes.NewReader(b)
		}
		req := httptest.NewRequest(method, "http://127.0.0.1"+target, r)
		req.Header.Set("Authorization", "Bearer "+raw)
		req.Header.Set("X-Sandboxd-Client", "api-test")
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec
	}

	if rec := do("GET", "/v1/health", nil); rec.Code != 200 {
		t.Fatalf("/v1/health = %d: %s", rec.Code, rec.Body.String())
	}
	if rec := do("GET", "/v1/openapi.yaml", nil); rec.Code != 200 || !bytes.Contains(rec.Body.Bytes(), []byte("openapi: 3.1.0")) {
		t.Fatalf("/v1/openapi.yaml = %d: %s", rec.Code, rec.Body.String())
	}
	if rec := do("GET", "/v1/capacity", nil); rec.Code != 200 {
		t.Fatalf("/v1/capacity = %d: %s", rec.Code, rec.Body.String())
	}

	// Secret create -> list -> delete round-trip.
	rec := do("POST", "/v1/secrets", client.SecretRequest{Name: "API_KEY", Value: "secret-token-1234", Hosts: []string{"api.example.com"}})
	if rec.Code != 201 {
		t.Fatalf("POST /v1/secrets = %d: %s", rec.Code, rec.Body.String())
	}
	if rec := do("GET", "/v1/secrets", nil); rec.Code != 200 || bytes.Contains(rec.Body.Bytes(), []byte("secret-token-1234")) {
		t.Fatalf("GET /v1/secrets leaked value or failed (%d): %s", rec.Code, rec.Body.String())
	}
	if rec := do("DELETE", "/v1/secrets/API_KEY", nil); rec.Code != 200 {
		t.Fatalf("DELETE /v1/secrets/API_KEY = %d: %s", rec.Code, rec.Body.String())
	}

	// Not-found sandbox returns structured 404.
	rec = do("GET", "/v1/sandboxes/sbx_missing", nil)
	if rec.Code != 404 || !bytes.Contains(rec.Body.Bytes(), []byte(`"not_found"`)) {
		t.Fatalf("GET missing sandbox = %d: %s", rec.Code, rec.Body.String())
	}

	// Embedded OpenAPI spec must always parse cleanly as valid YAML.
	var doc map[string]any
	if err := yaml.Unmarshal(docs.OpenAPI, &doc); err != nil {
		t.Fatalf("embedded openapi.yaml invalid YAML: %v", err)
	}
	if _, ok := doc["paths"]; !ok {
		t.Fatal("embedded openapi.yaml missing paths")
	}

	// ConnContext tags non-unix connections as tcp.
	c1, c2 := net.Pipe()
	defer c1.Close()
	defer c2.Close()
	peer, ok := middleware.PeerFrom(ConnContext(context.Background(), c1))
	if !ok || peer.Transport != "tcp" {
		t.Fatalf("ConnContext = %+v, ok=%v", peer, ok)
	}
}
