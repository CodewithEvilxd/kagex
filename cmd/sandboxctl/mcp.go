package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"strings"

	"github.com/spf13/cobra"

	agentrules "github.com/codewithevilxd/kagex/internal/agentrules"
)

func mcpBinary() (string, error) {
	name := "sandbox-mcp"
	if runtime.GOOS == "windows" {
		name += ".exe"
	}
	if exe, err := os.Executable(); err == nil {
		exe, _ = filepath.EvalSymlinks(exe)
		p := filepath.Join(filepath.Dir(exe), name)
		if _, err := os.Stat(p); err == nil {
			return p, nil
		}
	}
	if p, err := exec.LookPath(name); err == nil {
		return filepath.Abs(p)
	}
	return "", errors.New("sandbox-mcp not found next to sandboxctl or on PATH; build binaries first")
}

func writeFileMkdir(p, content string) error {
	if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
		return err
	}
	return os.WriteFile(p, []byte(content), 0o644)
}

func writeJSONMkdir(p string, v any) error {
	b, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return err
	}
	return writeFileMkdir(p, string(b)+"\n")
}

// mergeMCPJSON sets mcpServers.sandbox in a Cursor/Antigravity JSON config.
func mergeMCPJSON(path string, server map[string]any) error {
	cfg := map[string]any{}
	if b, err := os.ReadFile(path); err == nil && len(strings.TrimSpace(string(b))) > 0 {
		if err := json.Unmarshal(b, &cfg); err != nil {
			return fmt.Errorf("%s is not valid JSON (%v); not modifying it", path, err)
		}
		if err := os.WriteFile(path+".bak", b, 0o644); err != nil {
			return err
		}
	}
	servers, _ := cfg["mcpServers"].(map[string]any)
	if servers == nil {
		servers = map[string]any{}
	}
	servers["sandbox"] = server
	cfg["mcpServers"] = servers
	return writeJSONMkdir(path, cfg)
}

func extraEnv(secrets, setup string, autoPull bool) map[string]string {
	env := map[string]string{}
	if secrets != "" {
		env["SANDBOX_SECRETS"] = secrets
	}
	if setup != "" {
		env["SANDBOX_SETUP"] = setup
	}
	if autoPull {
		env["SANDBOX_AUTO_PULL"] = "default"
	}
	return env
}

func formatTOMLInlineTable(m map[string]string) string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	parts := make([]string, 0, len(keys))
	for _, k := range keys {
		parts = append(parts, fmt.Sprintf("%s = %q", k, m[k]))
	}
	return "{ " + strings.Join(parts, ", ") + " }"
}

func appendOrCreateMarkdown(path, rule string) (action string, err error) {
	if existing, readErr := os.ReadFile(path); readErr == nil {
		if strings.Contains(string(existing), "sandbox_exec") {
			return "unchanged", nil
		}
		if err := os.WriteFile(path+".bak", existing, 0o644); err != nil {
			return "", err
		}
		if err := os.WriteFile(path, append(existing, []byte("\n"+rule)...), 0o644); err != nil {
			return "", err
		}
		return "appended", nil
	}
	if err := writeFileMkdir(path, rule); err != nil {
		return "", err
	}
	return "wrote", nil
}

type mcpInstallOpts struct {
	harness  string
	bin      string
	project  string
	home     string
	global   bool
	secrets  string
	setup    string
	autoPull bool
}

func installMCPHarness(o mcpInstallOpts) error {
	extra := extraEnv(o.secrets, o.setup, o.autoPull)
	switch o.harness {
	case "cursor":
		cfgPath := filepath.Join(o.project, ".cursor", "mcp.json")
		if o.global {
			cfgPath = filepath.Join(o.home, ".cursor", "mcp.json")
		}
		env := map[string]string{"SANDBOX_WORKSPACE": "${workspaceFolder}", "SANDBOX_CLIENT": "cursor"}
		for k, v := range extra {
			env[k] = v
		}
		server := map[string]any{"command": o.bin, "args": []string{}, "env": env}
		if err := mergeMCPJSON(cfgPath, server); err != nil {
			return err
		}
		fmt.Println("wrote", cfgPath)
		rule := filepath.Join(o.project, ".cursor", "rules", "sandbox.mdc")
		if err := writeFileMkdir(rule, agentrules.Cursor()); err != nil {
			return err
		}
		fmt.Println("wrote", rule)
		fmt.Println("Next: open Cursor Settings -> MCP and enable the 'sandbox' server (reload the window if it is not listed).")
		return nil

	case "claude":
		skill := filepath.Join(o.project, ".claude", "skills", "sandbox", "SKILL.md")
		if err := writeFileMkdir(skill, agentrules.ClaudeSkill()); err != nil {
			return err
		}
		fmt.Println("wrote", skill)
		scope := "project"
		if o.global {
			scope = "user"
		}
		claudeArgs := claudeMCPAddArgs(scope, o.bin, extra)
		if _, err := exec.LookPath("claude"); err == nil {
			c := exec.Command("claude", claudeArgs...)
			c.Dir = o.project
			c.Stdout, c.Stderr = os.Stdout, os.Stderr
			return c.Run()
		}
		fmt.Println("claude CLI not found; run this yourself:\n  claude " + strings.Join(claudeArgs, " "))
		return nil

	case "codex":
		cfgPath := filepath.Join(o.home, ".codex", "config.toml")
		b, _ := os.ReadFile(cfgPath)
		if strings.Contains(string(b), "[mcp_servers.sandbox]") {
			fmt.Println(cfgPath, "already has [mcp_servers.sandbox]; leaving it unchanged")
		} else {
			if len(b) > 0 {
				_ = os.WriteFile(cfgPath+".bak", b, 0o600)
			}
			env := map[string]string{"SANDBOX_CLIENT": "codex"}
			for k, v := range extra {
				env[k] = v
			}
			block := fmt.Sprintf("\n[mcp_servers.sandbox]\ncommand = %q\nargs = []\nenv = %s\nstartup_timeout_sec = 30\ntool_timeout_sec = 900\n", o.bin, formatTOMLInlineTable(env))
			if err := writeFileMkdir(cfgPath, string(b)+block); err != nil {
				return err
			}
			fmt.Println("updated", cfgPath)
		}
		agentsPath := filepath.Join(o.project, "AGENTS.md")
		if o.global {
			agentsPath = filepath.Join(o.home, ".codex", "AGENTS.md")
		}
		act, err := appendOrCreateMarkdown(agentsPath, agentrules.Sandbox)
		if err != nil {
			return err
		}
		switch act {
		case "appended":
			fmt.Println("appended sandbox rules to", agentsPath, "(backup in AGENTS.md.bak)")
		case "wrote":
			fmt.Println("wrote", agentsPath)
		}
		return nil

	case "antigravity", "agy":
		pluginDir := filepath.Join(o.project, ".agents", "plugins", "kagex")
		if o.global {
			pluginDir = filepath.Join(o.home, ".gemini", "config", "plugins", "kagex")
		}
		manifest := map[string]any{
			"name": "kagex",
			"author": map[string]string{
				"name": "codewithevilxd",
				"url":  "https://nishantgaurav.site",
			},
			"homepage":   "https://nishantgaurav.site",
			"repository": "https://github.com/codewithevilxd/kagex",
		}
		manifestPath := filepath.Join(pluginDir, "plugin.json")
		if err := writeJSONMkdir(manifestPath, manifest); err != nil {
			return err
		}
		fmt.Println("wrote", manifestPath)

		env := map[string]string{"SANDBOX_CLIENT": "antigravity"}
		if !o.global && o.project != "" {
			env["SANDBOX_WORKSPACE"] = o.project
		}
		for k, v := range extra {
			env[k] = v
		}
		mcpPath := filepath.Join(pluginDir, "mcp_config.json")
		server := map[string]any{"command": o.bin, "args": []string{}, "env": env}
		if err := mergeMCPJSON(mcpPath, server); err != nil {
			return err
		}
		fmt.Println("wrote", mcpPath)

		rulePath := filepath.Join(pluginDir, "rules", "AGENTS.md")
		if err := writeFileMkdir(rulePath, agentrules.AntigravityRule()); err != nil {
			return err
		}
		fmt.Println("wrote", rulePath)

		skillPath := filepath.Join(pluginDir, "skills", "sandbox", "SKILL.md")
		if err := writeFileMkdir(skillPath, agentrules.AntigravitySkill()); err != nil {
			return err
		}
		fmt.Println("wrote", skillPath)
		fmt.Println("Next: reload Antigravity or check Additional Options (...) -> MCP Servers / Plugins to confirm 'kagex' is active.")
		return nil

	default:
		return fmt.Errorf("unknown harness %q (cursor, claude, codex, antigravity)", o.harness)
	}
}

func mcpCmd() *cobra.Command {
	mcp := &cobra.Command{Use: "mcp", Short: "Connect harnesses (Cursor, Claude Code, Codex, Antigravity) to sandboxd"}
	var project, secretsFlag, setupFlag string
	var global, autoPull bool
	install := &cobra.Command{
		Use:   "install cursor|claude|codex|antigravity",
		Short: "Write the MCP server config and agent rules/plugin for a harness",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			bin, err := mcpBinary()
			if err != nil {
				return err
			}
			if project == "" {
				project, _ = os.Getwd()
			}
			project, _ = filepath.Abs(project)
			home, _ := os.UserHomeDir()
			return installMCPHarness(mcpInstallOpts{
				harness:  strings.ToLower(args[0]),
				bin:      bin,
				project:  project,
				home:     home,
				global:   global,
				secrets:  secretsFlag,
				setup:    setupFlag,
				autoPull: autoPull,
			})
		},
	}
	install.Flags().StringVar(&project, "project", "", "project directory (default: current directory)")
	install.Flags().StringVar(&secretsFlag, "secrets", "", "comma-separated stored secret names to bind to every sandbox (VM sees placeholders)")
	install.Flags().StringVar(&setupFlag, "setup", "", `setup command run once per sandbox with open network, e.g. "npm ci" (separate several with ";;")`)
	install.Flags().BoolVar(&autoPull, "auto-pull", false, "copy changed manifests/lockfiles back to the host automatically (with backup)")
	install.Flags().BoolVar(&global, "global", false, "install for the user instead of the project (Cursor: ~/.cursor/mcp.json; Claude: --scope user; Codex: ~/.codex/AGENTS.md; Antigravity: ~/.gemini/config/plugins/kagex)")
	mcp.AddCommand(install)
	return mcp
}

// claudeMCPAddArgs builds arguments for `claude mcp add` with --scope placed after
// variadic --env flags so Claude CLI does not consume <name> as an env entry.
func claudeMCPAddArgs(scope, bin string, extra map[string]string) []string {
	args := []string{"mcp", "add", "--transport", "stdio", "--env", "SANDBOX_CLIENT=claude"}
	if len(extra) > 0 {
		keys := make([]string, 0, len(extra))
		for k := range extra {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		for _, k := range keys {
			args = append(args, "--env", k+"="+extra[k])
		}
	}
	return append(args, "--scope", scope, "sandbox", "--", bin)
}
