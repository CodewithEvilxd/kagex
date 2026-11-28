package main

import (
	"context"
	"fmt"
	"os"
	"strings"
	"text/tabwriter"

	"github.com/spf13/cobra"

	"github.com/codewithevilxd/kagex/pkg/client"
)

func syncCmd() *cobra.Command {
	return simpleSandboxCmd("sync", "Push host workspace changes into the sandbox", func(c context.Context, cl *client.Client, id string) (any, error) { return cl.Sync(c, id) })
}

func diffCmd() *cobra.Command {
	return &cobra.Command{
		Use: "diff SANDBOX", Short: "Show the sandbox's workspace diff", Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			d, err := cli().Diff(cx, args[0])
			if err != nil {
				return err
			}
			if flagJSON {
				printJSON(d)
				return nil
			}
			fmt.Printf("artifact %s (base %s)\n", d.ArtifactID, shortSHA(d.Head))
			for _, c := range d.Changes {
				fmt.Printf("  %s %s\n", c.Status, c.Path)
			}
			fmt.Print(d.Patch)
			return nil
		},
	}
}

func printApply(r client.ApplyResult) {
	if flagJSON {
		printJSON(r)
		return
	}
	for _, f := range r.Files {
		line := fmt.Sprintf("  %-9s %s", f.Action, f.Path)
		if f.Reason != "" {
			line += "  (" + f.Reason + ")"
		}
		fmt.Println(line)
	}
	fmt.Printf("applied=%d conflicts=%d skipped=%d\n", r.Applied, r.Conflicts, r.Skipped)
	if r.BackupArtifactID != "" {
		fmt.Printf("undo with: sandboxctl undo %s\n", r.BackupArtifactID)
	}
}

func applyCmd() *cobra.Command {
	var artifact string
	c := &cobra.Command{
		Use: "apply SANDBOX [PATH...]", Short: "Merge sandbox changes into the host repo (backup + undo)", Args: cobra.MinimumNArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			r, err := cli().Apply(cx, args[0], client.ApplyRequest{ArtifactID: artifact, Paths: args[1:]})
			if err != nil {
				return err
			}
			printApply(r)
			return nil
		},
	}
	c.Flags().StringVar(&artifact, "artifact", "", "diff artifact (default: a fresh diff)")
	return c
}

func pullCmd() *cobra.Command {
	var force bool
	c := &cobra.Command{
		Use: "pull SANDBOX [PATH...]", Short: "Copy files changed in the sandbox to the host (backup + undo)", Args: cobra.MinimumNArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			r, err := cli().Pull(cx, args[0], client.PullRequest{Paths: args[1:], Force: force})
			if err != nil {
				return err
			}
			printApply(r)
			return nil
		},
	}
	c.Flags().BoolVar(&force, "force", false, "overwrite host files changed since the last sync")
	return c
}

func undoCmd() *cobra.Command {
	return &cobra.Command{
		Use: "undo BACKUP_ARTIFACT", Short: "Restore host files from a backup", Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			r, err := cli().Undo(cx, args[0])
			if err != nil {
				return err
			}
			fmt.Printf("restored %d file(s), removed %d created file(s)\n", r.Restored, r.Removed)
			return nil
		},
	}
}

func cpCmd() *cobra.Command {
	return &cobra.Command{
		Use: "cp SRC DST", Short: "Copy a file: local -> SANDBOX:/path or SANDBOX:/path -> local", Args: cobra.ExactArgs(2),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			cl := cli()
			src, dst := args[0], args[1]
			if id, p, ok := strings.Cut(dst, ":"); ok && strings.HasPrefix(id, "sbx_") {
				data, err := os.ReadFile(src)
				if err != nil {
					return err
				}
				return cl.WriteFile(cx, id, p, data)
			}
			if id, p, ok := strings.Cut(src, ":"); ok && strings.HasPrefix(id, "sbx_") {
				data, err := cl.ReadFile(cx, id, p)
				if err != nil {
					return err
				}
				if dst == "-" {
					_, err = os.Stdout.Write(data)
					return err
				}
				return os.WriteFile(dst, data, 0o644)
			}
			return fmt.Errorf("one side must be SANDBOX:/path")
		},
	}
}

func artifactsCmd() *cobra.Command {
	var sandbox, kind, out string
	c := &cobra.Command{
		Use: "artifacts [ARTIFACT_ID]", Short: "List artifacts, or download one with -o", Args: cobra.MaximumNArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			cl := cli()
			if len(args) == 1 {
				b, err := cl.ArtifactContent(cx, args[0])
				if err != nil {
					return err
				}
				if out == "" || out == "-" {
					_, err = os.Stdout.Write(b)
					return err
				}
				return os.WriteFile(out, b, 0o600)
			}
			list, err := cl.ListArtifacts(cx, sandbox, kind)
			if err != nil {
				return err
			}
			tw := tabwriter.NewWriter(os.Stdout, 0, 4, 2, ' ', 0)
			fmt.Fprintln(tw, "ID\tKIND\tSANDBOX\tSIZE\tCREATED")
			for _, a := range list {
				fmt.Fprintf(tw, "%s\t%s\t%s\t%d\t%s\n", a.ID, a.Kind, a.SandboxID, a.SizeBytes, ago(a.CreatedAt))
			}
			return tw.Flush()
		},
	}
	c.Flags().StringVar(&sandbox, "sandbox", "", "filter by sandbox")
	c.Flags().StringVar(&kind, "kind", "", "diff | backup | tar | recovery")
	c.Flags().StringVarP(&out, "output", "o", "", "download destination")
	return c
}
