package middleware

import (
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
)

func TestTokenLoadAndAuth(t *testing.T) {
	tokPath := filepath.Join(t.TempDir(), "token")
	tok, raw, err := LoadOrCreateToken(tokPath)
	if err != nil || !strings.HasPrefix(raw, "sbx_") {
		t.Fatalf("LoadOrCreateToken failed: raw=%q err=%v", raw, err)
	}
	tok2, raw2, err := LoadOrCreateToken(tokPath)
	if err != nil || raw2 != raw || !tok2.ok(raw) {
		t.Fatal("reloaded token did not verify")
	}

	okHandler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		c := CallerFrom(r.Context())
		_, _ = w.Write([]byte(c.Name))
	})
	h := Auth(tok, 501, okHandler)

	// Reject browser Origin / Sec-Fetch-Site.
	for _, hdr := range [][2]string{{"Origin", "https://evil.example"}, {"Sec-Fetch-Site", "cross-site"}} {
		req := httptest.NewRequest("GET", "http://127.0.0.1/v1/health", nil)
		req.Header.Set(hdr[0], hdr[1])
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		if rec.Code != http.StatusForbidden {
			t.Fatalf("%s=%s -> status %d, want 403", hdr[0], hdr[1], rec.Code)
		}
	}

	// Reject unexpected Host (DNS rebinding).
	req := httptest.NewRequest("GET", "http://evil.example/v1/health", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("host evil.example -> status %d, want 403", rec.Code)
	}

	// Reject missing / bad bearer on TCP.
	req = httptest.NewRequest("GET", "http://127.0.0.1/v1/health", nil)
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("missing bearer -> status %d, want 401", rec.Code)
	}

	// Accept valid bearer.
	req = httptest.NewRequest("GET", "http://127.0.0.1/v1/health", nil)
	req.Header.Set("Authorization", "Bearer "+raw)
	req.Header.Set("X-Sandboxd-Client", "antigravity")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || rec.Body.String() != "token:antigravity" {
		t.Fatalf("valid bearer -> status %d body %q", rec.Code, rec.Body.String())
	}

	// Unix peercred UID checks.
	req = httptest.NewRequest("GET", "http://sandboxd/v1/health", nil)
	req = req.WithContext(WithPeer(req.Context(), Peer{Transport: "unix", UID: 502}))
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("mismatched unix UID -> status %d, want 401", rec.Code)
	}

	req = httptest.NewRequest("GET", "http://sandboxd/v1/health", nil)
	req = req.WithContext(WithPeer(req.Context(), Peer{Transport: "unix", UID: 501}))
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || rec.Body.String() != "uid501:default" {
		t.Fatalf("matching unix UID -> status %d body %q", rec.Code, rec.Body.String())
	}
}

func TestCommonMiddlewareHeadersAndPanicRecovery(t *testing.T) {
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	h := Common(log, "1.2.3", "0.1.0", http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		panic("boom")
	}))
	req := httptest.NewRequest("GET", "/boom", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("panic status = %d, want 500", rec.Code)
	}
	if !strings.HasPrefix(rec.Header().Get("X-Request-Id"), "req_") || rec.Header().Get("X-Sandboxd-Version") != "1.2.3" {
		t.Fatalf("missing response headers: %v", rec.Header())
	}
}
