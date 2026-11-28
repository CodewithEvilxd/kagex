package main

import (
	"encoding/json"
	"fmt"
	"os"
	"runtime"
	"sort"
	"strings"
	"text/tabwriter"
	"time"

	"github.com/spf13/cobra"

	"github.com/codewithevilxd/kagex/pkg/client"
)

func topCmd() *cobra.Command {
	return &cobra.Command{
		Use: "top", Short: "Show capacity and sandboxes (refreshes every 2s)",
		RunE: func(cmd *cobra.Command, _ []string) error {
			cx, cancel := ctx()
			defer cancel()
			cl := cli()
			if restore := enableConsoleVT(); restore != nil {
				defer restore()
			}
			for {
				capy, err := cl.Capacity(cx)
				if err != nil {
					return err
				}
				list, _ := cl.ListSandboxes(cx, nil)
				fmt.Print("\033[H\033[2J")
				fmt.Printf("sandboxd  vCPU %.0f/%.0f free  mem %d/%d MB free  sandboxes %d/%d  pool %d  queue %d  pressure %s\n\n",
					capy.VCPUFree, capy.VCPUTotal, capy.MemFreeMB, capy.MemTotalMB, capy.Sandboxes, capy.MaxSandbox, capy.PoolVMs, capy.QueueLen, capy.Pressure)
				sort.Slice(list, func(i, j int) bool { return list[i].LastActiveAt > list[j].LastActiveAt })
				tw := tabwriter.NewWriter(os.Stdout, 0, 4, 2, ' ', 0)
				fmt.Fprintln(tw, "ID\tSTATE\tHEALTH\tSIZE\tEXECS\tACTIVE")
				for _, s := range list {
					fmt.Fprintf(tw, "%s\t%s\t%s\t%dc/%dM\t%d\t%s\n", s.ID, s.State, s.Health, s.VCPU, s.MemMB, s.ExecCount, ago(s.LastActiveAt))
				}
				_ = tw.Flush()
				select {
				case <-cx.Done():
					return nil
				case <-time.After(2 * time.Second):
				}
			}
		},
	}
}

func eventsCmd() *cobra.Command {
	var sandbox string
	var after int64
	c := &cobra.Command{
		Use: "events", Short: "Follow the daemon event feed",
		RunE: func(cmd *cobra.Command, _ []string) error {
			cx, cancel := ctx()
			defer cancel()
			return cli().Events(cx, sandbox, after, func(e client.Event) error {
				if flagJSON {
					b, _ := json.Marshal(e)
					fmt.Println(string(b))
					return nil
				}
				fmt.Printf("%s  %-22s %-30s %s\n", time.UnixMilli(e.Ts).Format("15:04:05.000"), e.Type, e.SandboxID, string(e.Data))
				return nil
			})
		},
	}
	c.Flags().StringVar(&sandbox, "sandbox", "", "only this sandbox")
	c.Flags().Int64Var(&after, "after", 0, "replay events after this id")
	return c
}

func traceCmd() *cobra.Command {
	var limit int
	c := &cobra.Command{
		Use:   "trace SANDBOX_OR_EXEC_ID",
		Short: "Show recent traces (per-phase timing waterfall) for a sandbox or execution",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			sbx, exe := args[0], ""
			if strings.HasPrefix(args[0], "exe_") {
				sbx, exe = "", args[0]
			}
			traces, err := cli().Traces(cx, sbx, exe, limit)
			if err != nil {
				return err
			}
			if flagJSON {
				printJSON(traces)
				return nil
			}
			for i := len(traces) - 1; i >= 0; i-- {
				t := traces[i]
				fmt.Printf("\n%s  %s  %.1fms  trace=%s\n", t.Start.Local().Format("15:04:05.000"), t.Root, t.DurMs, t.TraceID[:12])
				depth := map[string]int{}
				for _, s := range t.Spans {
					d := 0
					if s.ParentID != "" {
						d = depth[s.ParentID] + 1
					}
					depth[s.SpanID] = d
					off := float64(s.Start.Sub(t.Start).Microseconds()) / 1000
					bar := strings.Repeat(" ", min(40, int(off/max(t.DurMs, 1)*40))) + strings.Repeat("█", max(1, int(s.DurMs/max(t.DurMs, 1)*40)))
					mark := ""
					if s.Status == "error" {
						mark = "  ERROR " + s.Error
					}
					fmt.Printf("  %-42s %9.1fms  %-41s%s\n", strings.Repeat("  ", d)+s.Name, s.DurMs, bar, mark)
				}
			}
			return nil
		},
	}
	c.Flags().IntVarP(&limit, "limit", "n", 5, "number of traces")
	return c
}

func gcCmd() *cobra.Command {
	var dry bool
	c := &cobra.Command{
		Use: "gc", Short: "Garbage-collect expired snapshots, logs, artifacts",
		RunE: func(cmd *cobra.Command, _ []string) error {
			cx, cancel := ctx()
			defer cancel()
			r, err := cli().GC(cx, dry)
			if err != nil {
				return err
			}
			verb := "deleted"
			if r.DryRun {
				verb = "would delete"
			}
			for _, d := range r.Deleted {
				fmt.Printf("%s %s\n", verb, d)
			}
			fmt.Printf("%s %d item(s), %d MB\n", verb, len(r.Deleted), r.Bytes>>20)
			return nil
		},
	}
	c.Flags().BoolVar(&dry, "dry-run", false, "list without deleting")
	return c
}

func healthCmd() *cobra.Command {
	return &cobra.Command{
		Use: "doctor", Aliases: []string{"health"}, Short: "Check that the daemon is reachable and healthy",
		RunE: func(cmd *cobra.Command, _ []string) error {
			cx, cancel := ctx()
			defer cancel()
			cl := cli()
			h, err := cl.Health(cx)
			if err != nil {
				fmt.Fprintln(os.Stderr, "daemon unreachable at", cl.Target())
				switch runtime.GOOS {
				case "windows":
					fmt.Fprintln(os.Stderr, "start it with `sandboxd serve` (foreground), `sandboxd serve --daemon` (background), or `sandboxd install --artifacts _out`, then run `sandboxd doctor` for host checks")
				case "linux":
					fmt.Fprintln(os.Stderr, "start it with `sandboxd serve` (foreground) or `sandboxd install --artifacts _out` (systemd), then run `sandboxd doctor` for host checks")
				default:
					fmt.Fprintln(os.Stderr, "start it with `sandboxd serve` (foreground) or `sandboxd install --artifacts _out` (LaunchAgent), then run `sandboxd doctor` for host checks")
				}
				return err
			}
			capy, _ := cl.Capacity(cx)
			printJSON(map[string]any{"health": h, "capacity": capy})
			return nil
		},
	}
}
