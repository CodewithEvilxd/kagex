package events

import (
	"context"
	"io"
	"log/slog"
	"path/filepath"
	"testing"
	"time"

	"github.com/codewithevilxd/kagex/internal/store"
)

func TestBusEmitReplayAndFilter(t *testing.T) {
	ctx := context.Background()
	st, err := store.Open(ctx, filepath.Join(t.TempDir(), "state.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()

	bus := New(st, slog.New(slog.NewTextHandler(io.Discard, nil)))
	bus.Emit("sbx_1", "exe_1", "exec.started", map[string]string{"cmd": "go test"})
	bus.Emit("sbx_2", "", "sandbox.created", nil)
	bus.Emit("sbx_1", "exe_1", "exec.finished", map[string]int{"exit": 0})

	past, live, cancel := bus.Subscribe(ctx, 1, "sbx_1")
	defer cancel()
	if len(past) != 1 || past[0].Type != "exec.finished" || past[0].SandboxID != "sbx_1" {
		t.Fatalf("unexpected filtered replay after id 1: %+v", past)
	}

	// Event for sbx_2 should not appear on sbx_1 live channel; sbx_1 should.
	bus.Emit("sbx_2", "", "sandbox.paused", nil)
	bus.Emit("sbx_1", "", "sandbox.ready", map[string]string{"ok": "yes"})

	select {
	case ev := <-live:
		if ev.SandboxID != "sbx_1" || ev.Type != "sandbox.ready" {
			t.Fatalf("unexpected live event: %+v", ev)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for filtered live event")
	}
}
