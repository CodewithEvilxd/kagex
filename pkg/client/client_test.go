package client

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestClientRequestsAndErrorMapping(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer tok_test" {
			t.Errorf("missing auth header: %q", r.Header.Get("Authorization"))
		}
		if r.Header.Get("X-Sandboxd-Client") != "sdk-test" || r.Header.Get("X-Sandboxd-Client-Version") != Version {
			t.Errorf("unexpected client headers: %v", r.Header)
		}
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/v1/health":
			_ = json.NewEncoder(w).Encode(Health{Status: "ok", Version: "1.0.0"})
		case "/v1/sandboxes/sbx_1/network":
			if r.Method == "POST" {
				_ = json.NewEncoder(w).Encode(NetworkInfo{Mode: "allowlist", Allow: []string{"api.example.com"}})
				return
			}
			_ = json.NewEncoder(w).Encode(NetworkInfo{Mode: "allowlist"})
		case "/v1/sandboxes/sbx_busy/exec":
			if r.Header.Get("Idempotency-Key") != "idem-1" {
				t.Fatalf("missing Idempotency-Key")
			}
			w.WriteHeader(http.StatusServiceUnavailable)
			_ = json.NewEncoder(w).Encode(ErrorBody{Error: ErrorDetail{
				Code: "capacity_exhausted", Message: "queue full", Retryable: true, RetryAfterS: 15,
			}})
		case "/v1/executions/exe_1/stream":
			w.Header().Set("Content-Type", "text/event-stream")
			fmt.Fprint(w, "id: 1\nevent: stdout\ndata: {\"data\":\"hello\\n\"}\n\n")
			fmt.Fprint(w, "id: 2\nevent: exit\ndata: {\"exec_id\":\"exe_1\",\"status\":\"succeeded\",\"exit_code\":0}\n\n")
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer srv.Close()

	c, err := New(Options{URL: srv.URL, Token: "tok_test", Name: "sdk-test"})
	if err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()

	h, err := c.Health(ctx)
	if err != nil || h.Status != "ok" {
		t.Fatalf("Health = %+v, err=%v", h, err)
	}
	ni, err := c.UpdateNetwork(ctx, "sbx_1", NetworkUpdate{Allow: []string{"api.example.com"}})
	if err != nil || len(ni.Allow) != 1 || ni.Allow[0] != "api.example.com" {
		t.Fatalf("UpdateNetwork = %+v, err=%v", ni, err)
	}
	_, err = c.Exec(ctx, "sbx_busy", ExecRequest{Cmd: "echo hi"}, "idem-1")
	if !IsCode(err, "capacity_exhausted") {
		t.Fatalf("expected capacity_exhausted error, got %v", err)
	}

	var frames []StreamFrame
	if err := c.Stream(ctx, "exe_1", 0, func(f StreamFrame) error {
		frames = append(frames, f)
		return nil
	}); err != nil {
		t.Fatalf("Stream failed: %v", err)
	}
	if len(frames) != 2 || frames[0].Data != "hello\n" || frames[1].Exit == nil || *frames[1].Exit.ExitCode != 0 {
		t.Fatalf("unexpected stream frames: %+v", frames)
	}
}
