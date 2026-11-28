// Command sandboxctl is the CLI for sandboxd.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/spf13/cobra"

	"github.com/codewithevilxd/kagex/pkg/client"
)

var (
	flagJSON   bool
	flagSocket string
	flagURL    string
)

func main() {
	root := &cobra.Command{Use: "sandboxctl", Short: "Control local microVM sandboxes (sandboxd)", SilenceUsage: true}
	root.PersistentFlags().BoolVar(&flagJSON, "json", false, "print raw JSON")
	root.PersistentFlags().StringVar(&flagSocket, "socket", "", "daemon socket (default: per-OS location)")
	root.PersistentFlags().StringVar(&flagURL, "url", "", "daemon URL for TCP access (uses SANDBOXD_TOKEN)")
	root.AddCommand(
		psCmd(), createCmd(), execCmd(), logsCmd(), grepCmd(), shellCmd(), rmCmd(), pauseCmd(), resumeCmd(),
		syncCmd(), cpCmd(), diffCmd(), applyCmd(), pullCmd(), undoCmd(), snapshotCmd(), forkCmd(), restoreCmd(),
		portCmd(), recoverCmd(), templatesCmd(), topCmd(), eventsCmd(), gcCmd(), healthCmd(), mcpCmd(), artifactsCmd(),
		secretCmd(), traceCmd(), netCmd(),
	)
	if err := root.Execute(); err != nil {
		os.Exit(1)
	}
}

func cli() *client.Client {
	c, err := client.New(client.Options{Socket: flagSocket, URL: flagURL, Name: "sandboxctl"})
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	return c
}

func ctx() (context.Context, context.CancelFunc) {
	return signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
}

func printJSON(v any) {
	enc := json.NewEncoder(os.Stdout)
	enc.SetIndent("", "  ")
	_ = enc.Encode(v)
}

func ago(ms int64) string {
	if ms == 0 {
		return "-"
	}
	d := time.Since(time.UnixMilli(ms)).Round(time.Second)
	if d < time.Minute {
		return d.String() + " ago"
	}
	if d < time.Hour {
		return fmt.Sprintf("%dm ago", int(d.Minutes()))
	}
	return fmt.Sprintf("%dh%dm ago", int(d.Hours()), int(d.Minutes())%60)
}

func shortSHA(s string) string {
	if len(s) > 10 {
		return s[:10]
	}
	return s
}

func simpleSandboxCmd(use, short string, fn func(context.Context, *client.Client, string) (any, error)) *cobra.Command {
	return &cobra.Command{
		Use: use + " SANDBOX", Short: short, Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			v, err := fn(cx, cli(), args[0])
			if err != nil {
				return err
			}
			printJSON(v)
			return nil
		},
	}
}
