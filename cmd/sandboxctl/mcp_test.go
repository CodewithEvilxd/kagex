package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestInstallMCPHarnessAntigravityProject(t *testing.T) {
	project := t.TempDir()
	home := t.TempDir()

	err := installMCPHarness(mcpInstallOpts{
		harness:  "antigravity",
		bin:      "/usr/local/bin/sandbox-mcp",
		project:  project,
		home:     home,
		secrets:  "OPENAI_API_KEY,GITHUB",
		setup:    "npm ci",
		autoPull: true,
	})
	if err != nil {
		t.Fatalf("install antigravity project: %v", err)
	}

	pluginDir := filepath.Join(project, ".agents", "plugins", "kagex")
	for _, rel := range []string{
		"plugin.json",
		"mcp_config.json",
		filepath.Join("rules", "AGENTS.md"),
		filepath.Join("skills", "sandbox", "SKILL.md"),
	} {
		if _, err := os.Stat(filepath.Join(pluginDir, rel)); err != nil {
			t.Fatalf("missing %s: %v", rel, err)
		}
	}

	raw, err := os.ReadFile(filepath.Join(pluginDir, "mcp_config.json"))
	if err != nil {
		t.Fatal(err)
	}
	var cfg struct {
		MCPServers map[string]struct {
			Command string            `json:"command"`
			Args    []string          `json:"args"`
			Env     map[string]string `json:"env"`
		} `json:"mcpServers"`
	}
	if err := json.Unmarshal(raw, &cfg); err != nil {
		t.Fatal(err)
	}
	sb, ok := cfg.MCPServers["sandbox"]
	if !ok {
		t.Fatalf("missing mcpServers.sandbox in %s", raw)
	}
	if sb.Command != "/usr/local/bin/sandbox-mcp" {
		t.Fatalf("command = %q", sb.Command)
	}
	wantEnv := map[string]string{
		"SANDBOX_CLIENT":    "antigravity",
		"SANDBOX_WORKSPACE": project,
		"SANDBOX_SECRETS":   "OPENAI_API_KEY,GITHUB",
		"SANDBOX_SETUP":     "npm ci",
		"SANDBOX_AUTO_PULL": "default",
	}
	for k, v := range wantEnv {
		if sb.Env[k] != v {
			t.Fatalf("env[%q] = %q, want %q", k, sb.Env[k], v)
		}
	}

	ruleBytes, err := os.ReadFile(filepath.Join(pluginDir, "rules", "AGENTS.md"))
	if err != nil {
		t.Fatal(err)
	}
	if strings.HasPrefix(string(ruleBytes), "---\n") {
		t.Fatalf("Antigravity rule must not include YAML frontmatter")
	}
	if !strings.Contains(string(ruleBytes), "sandbox_exec") {
		t.Fatalf("Antigravity rule missing sandbox_exec instructions")
	}

	skillBytes, err := os.ReadFile(filepath.Join(pluginDir, "skills", "sandbox", "SKILL.md"))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(string(skillBytes), "---\nname: sandbox\n") {
		t.Fatalf("Antigravity SKILL.md missing frontmatter: %q", skillBytes)
	}
}

func TestInstallMCPHarnessAntigravityGlobal(t *testing.T) {
	project := t.TempDir()
	home := t.TempDir()

	err := installMCPHarness(mcpInstallOpts{
		harness: "agy",
		bin:     "/usr/local/bin/sandbox-mcp",
		project: project,
		home:    home,
		global:  true,
	})
	if err != nil {
		t.Fatalf("install antigravity global: %v", err)
	}

	mcpPath := filepath.Join(home, ".gemini", "config", "plugins", "kagex", "mcp_config.json")
	raw, err := os.ReadFile(mcpPath)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(raw), "SANDBOX_WORKSPACE") {
		t.Fatalf("global Antigravity mcp_config must omit SANDBOX_WORKSPACE so MCP roots resolve per workspace: %s", raw)
	}
}

func TestInstallMCPHarnessCodexFlagsAndAgentsBackup(t *testing.T) {
	project := t.TempDir()
	home := t.TempDir()

	agentsPath := filepath.Join(project, "AGENTS.md")
	if err := os.WriteFile(agentsPath, []byte("# Existing repo rules\n"), 0o644); err != nil {
		t.Fatal(err)
	}

	err := installMCPHarness(mcpInstallOpts{
		harness:  "codex",
		bin:      "/usr/local/bin/sandbox-mcp",
		project:  project,
		home:     home,
		secrets:  "OPENAI_API_KEY",
		setup:    "npm ci",
		autoPull: true,
	})
	if err != nil {
		t.Fatalf("install codex: %v", err)
	}

	tomlPath := filepath.Join(home, ".codex", "config.toml")
	tomlBytes, err := os.ReadFile(tomlPath)
	if err != nil {
		t.Fatal(err)
	}
	tomlStr := string(tomlBytes)
	for _, want := range []string{
		`[mcp_servers.sandbox]`,
		`command = "/usr/local/bin/sandbox-mcp"`,
		`SANDBOX_CLIENT = "codex"`,
		`SANDBOX_SECRETS = "OPENAI_API_KEY"`,
		`SANDBOX_SETUP = "npm ci"`,
		`SANDBOX_AUTO_PULL = "default"`,
	} {
		if !strings.Contains(tomlStr, want) {
			t.Fatalf("config.toml missing %q:\n%s", want, tomlStr)
		}
	}
	if strings.Contains(tomlStr, "SANDBOX_WORKSPACE") {
		t.Fatalf("global codex config.toml must not pin SANDBOX_WORKSPACE:\n%s", tomlStr)
	}

	updatedAgents, err := os.ReadFile(agentsPath)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(updatedAgents), "# Existing repo rules") || !strings.Contains(string(updatedAgents), "sandbox_exec") {
		t.Fatalf("AGENTS.md did not preserve existing content and append rules:\n%s", updatedAgents)
	}
	if _, err := os.Stat(agentsPath + ".bak"); err != nil {
		t.Fatalf("expected AGENTS.md.bak backup: %v", err)
	}
}

func TestClaudeMCPAddArgsOrdering(t *testing.T) {
	args := claudeMCPAddArgs("project", `C:\bin\sandbox-mcp.exe`, map[string]string{
		"SANDBOX_AUTO_PULL": "default",
		"SANDBOX_SECRETS":   "GITHUB",
	})
	lastEnv := -1
	scopeIdx := -1
	nameIdx := -1
	for i, a := range args {
		switch a {
		case "--env":
			lastEnv = i
		case "--scope":
			scopeIdx = i
		case "sandbox":
			nameIdx = i
		}
	}
	if lastEnv < 0 || scopeIdx <= lastEnv || nameIdx != scopeIdx+2 {
		t.Fatalf("unexpected claude mcp add arg order %v (lastEnv=%d scopeIdx=%d nameIdx=%d)", args, lastEnv, scopeIdx, nameIdx)
	}
	if args[len(args)-2] != "--" || args[len(args)-1] != `C:\bin\sandbox-mcp.exe` {
		t.Fatalf("unexpected trailing binary args %v", args)
	}
}
