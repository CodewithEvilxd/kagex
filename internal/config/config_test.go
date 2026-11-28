package config

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/codewithevilxd/kagex/internal/network/policy"
)

func TestDefaultAndLoad(t *testing.T) {
	dir := t.TempDir()
	missing := filepath.Join(dir, "nonexistent.yaml")
	cfg, err := Load(missing)
	if err != nil {
		t.Fatalf("Load(missing) failed: %v", err)
	}
	if cfg.Budgets.MaxMemMB <= 0 || cfg.Budgets.MaxVCPU <= 0 {
		t.Fatalf("expected positive budgets, got %+v", cfg.Budgets)
	}

	cfgPath := filepath.Join(dir, "config.yaml")
	yml := "data_root: " + filepath.ToSlash(dir) + "\nlog_level: debug\nbudgets:\n  max_vcpu: 4\n  max_mem_mb: 4096\n"
	if err := os.WriteFile(cfgPath, []byte(yml), 0o600); err != nil {
		t.Fatal(err)
	}
	loaded, err := Load(cfgPath)
	if err != nil {
		t.Fatalf("Load(yaml) failed: %v", err)
	}
	if loaded.LogLevel != "debug" || loaded.Budgets.MaxVCPU != 4 || loaded.Budgets.MaxMemMB != 4096 {
		t.Fatalf("YAML overrides not applied: %+v", loaded)
	}
	if got, want := loaded.Dir("a", "b"), filepath.Join(loaded.DataRoot, "a", "b"); got != want {
		t.Fatalf("Dir = %q, want %q", got, want)
	}
}

func TestValidateRejectsInvalid(t *testing.T) {
	c := Default()
	c.DataRoot = "relative/path"
	if err := c.Validate(); err == nil {
		t.Fatal("expected error for relative data_root")
	}

	c = Default()
	c.Budgets.MaxMemMB = 0
	if err := c.Validate(); err == nil {
		t.Fatal("expected error for zero max_mem_mb")
	}

	c = Default()
	c.Network.DefaultMode = policy.Mode("invalid-mode")
	if err := c.Validate(); err == nil {
		t.Fatal("expected error for invalid network default_mode")
	}
}

func TestPresetEntries(t *testing.T) {
	n := Network{Presets: []string{"node", "@python"}}
	got := n.PresetEntries()
	if len(got) != 2 || got[0] != "@node" || got[1] != "@python" {
		t.Fatalf("PresetEntries = %v, want [@node @python]", got)
	}
}

func TestDefaultMemBudgets(t *testing.T) {
	// 16 GB Windows laptop -> ~7777 MB WSL2 VM should fit 4+ concurrent sandboxes.
	maxMem, defMem := defaultMemBudgets(7777, true)
	if maxMem < 6000 || defMem != 1024 || maxMem/defMem < 6 {
		t.Fatalf("WSL2 7777MB got maxMem=%d defMem=%d", maxMem, defMem)
	}
	// 16 GB native Linux/macOS keeps 2048 MB per sandbox.
	maxMem, defMem = defaultMemBudgets(16384, false)
	if maxMem != 8192 || defMem != 2048 {
		t.Fatalf("native 16GB got maxMem=%d defMem=%d", maxMem, defMem)
	}
	// 8 GB native laptop steps default sandbox RAM to 1024 MB so fork/restore work.
	maxMem, defMem = defaultMemBudgets(8192, false)
	if maxMem != 4096 || defMem != 1024 {
		t.Fatalf("native 8GB got maxMem=%d defMem=%d", maxMem, defMem)
	}
}
