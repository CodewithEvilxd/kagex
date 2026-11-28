//go:build !windows

package main

import (
	"errors"
	"log/slog"
	"net"
	"os"
	"time"

	"github.com/spf13/cobra"

	"github.com/codewithevilxd/kagex/internal/config"
	"github.com/codewithevilxd/kagex/internal/platform"
	"github.com/codewithevilxd/kagex/internal/service"
)

func runServePlatform(_ *config.Config, _ bool, _, _ string, _ *slog.Logger) (bool, error) {
	return false, nil
}

func runDaemonServePlatform(_ *config.Config, _ bool, _, _, _ string) (bool, error) {
	return false, nil
}

func setupBackgroundLogPlatform(_ string) (bool, func(), error) {
	return false, nil, nil
}

func configPlatform(_ *config.Config) (bool, error) {
	return false, nil
}

func installPlatform(_ *config.Config, _ string, _ bool) (bool, error) {
	return false, nil
}

func uninstallPlatform(_ *config.Config, _ bool) (bool, error) {
	return false, nil
}

func tokenPlatform(_ *config.Config) (bool, string, error) {
	return false, "", nil
}

func extraDoctorChecks(cfg *config.Config) []platform.Check {
	var checks []platform.Check
	for _, f := range []string{service.KernelFile(), service.AgentFile(), service.RootfsFile()} {
		_, err := os.Stat(cfg.Dir("kernels", f))
		checks = append(checks, platform.Check{Name: "artifact " + f, OK: err == nil, Fix: "sandboxd install --artifacts _out"})
	}
	conn, err := net.DialTimeout("unix", cfg.Socket, time.Second)
	if conn != nil {
		conn.Close()
	}
	checks = append(checks, platform.Check{Name: "daemon socket", OK: err == nil, Detail: cfg.Socket, Fix: "start the daemon: sandboxd serve (or sandboxd install)"})
	return checks
}

func setupWSLCmd() *cobra.Command {
	return &cobra.Command{
		Use:    "setup-wsl",
		Short:  "Windows only: install WSL2 Firecracker & nftables dependencies",
		Hidden: true,
		RunE: func(*cobra.Command, []string) error {
			return errors.New("setup-wsl is only applicable on Windows")
		},
	}
}
