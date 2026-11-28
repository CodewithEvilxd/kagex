package main

import (
	"fmt"
	"os"
	"path/filepath"
	"text/tabwriter"

	"github.com/spf13/cobra"

	"github.com/codewithevilxd/kagex/pkg/client"
)

func snapshotCmd() *cobra.Command {
	var label string
	c := &cobra.Command{
		Use: "snapshot [SANDBOX]", Short: "Checkpoint a sandbox, or list snapshots", Args: cobra.MaximumNArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			cl := cli()
			if len(args) == 1 && cmd.Flags().Changed("label") || len(args) == 1 && !cmd.Flags().Changed("list") {
				s, err := cl.Checkpoint(cx, args[0], label)
				if err != nil {
					return err
				}
				fmt.Printf("%s  checkpoint of %s (%d MB)\n", s.ID, s.SandboxID, s.SizeBytes>>20)
				return nil
			}
			id := ""
			if len(args) == 1 {
				id = args[0]
			}
			list, err := cl.ListSnapshots(cx, id)
			if err != nil {
				return err
			}
			tw := tabwriter.NewWriter(os.Stdout, 0, 4, 2, ' ', 0)
			fmt.Fprintln(tw, "ID\tKIND\tSANDBOX\tLABEL\tSIZE\tCREATED")
			for _, s := range list {
				fmt.Fprintf(tw, "%s\t%s\t%s\t%s\t%dM\t%s\n", s.ID, s.Kind, s.SandboxID, s.Label, s.SizeBytes>>20, ago(s.CreatedAt))
			}
			return tw.Flush()
		},
	}
	c.Flags().StringVar(&label, "label", "", "checkpoint label")
	c.Flags().Bool("list", false, "list snapshots instead of creating one")
	return c
}

func forkCmd() *cobra.Command {
	var n int
	c := &cobra.Command{
		Use: "fork SANDBOX", Short: "Clone a running sandbox N times", Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			r, err := cli().Fork(cx, args[0], n)
			if err != nil {
				return err
			}
			if flagJSON {
				printJSON(r)
				return nil
			}
			for _, s := range r.Sandboxes {
				fmt.Printf("%s  %s (%dms)\n", s.ID, s.State, s.BootMs)
			}
			for _, f := range r.Failed {
				fmt.Fprintln(os.Stderr, "clone failed:", f)
			}
			return nil
		},
	}
	c.Flags().IntVarP(&n, "count", "n", 2, "number of clones")
	return c
}

func restoreCmd() *cobra.Command {
	var snap string
	c := &cobra.Command{
		Use: "restore SANDBOX", Short: "New sandbox from a snapshot (default: latest checkpoint)", Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			s, err := cli().Restore(cx, args[0], snap)
			if err != nil {
				return err
			}
			fmt.Printf("%s  %s (from %s)\n", s.ID, s.State, args[0])
			return nil
		},
	}
	c.Flags().StringVar(&snap, "snapshot", "latest", "snapshot id")
	return c
}

func templatesCmd() *cobra.Command {
	var build string
	var wait bool
	c := &cobra.Command{
		Use: "templates", Short: "List templates, or --build REPO to prebuild a repo template",
		RunE: func(cmd *cobra.Command, _ []string) error {
			cx, cancel := ctx()
			defer cancel()
			cl := cli()
			if build != "" {
				abs, _ := filepath.Abs(build)
				t, err := cl.CreateTemplate(cx, client.TemplateRequest{RepoPath: abs, Wait: wait})
				if err != nil {
					return err
				}
				printJSON(t)
				return nil
			}
			list, err := cl.Templates(cx)
			if err != nil {
				return err
			}
			tw := tabwriter.NewWriter(os.Stdout, 0, 4, 2, ' ', 0)
			fmt.Fprintln(tw, "ID\tNAME\tSTATUS\tSTACK\tBUILT")
			for _, t := range list {
				fmt.Fprintf(tw, "%s\t%s\t%s\t%s\t%s\n", t.ID, t.Name, t.Status, t.DetectedFrom, ago(t.BuiltAt))
			}
			return tw.Flush()
		},
	}
	c.Flags().StringVar(&build, "build", "", "repo path to build a dependency-preinstalled template for")
	c.Flags().BoolVar(&wait, "wait", false, "wait for the build")
	return c
}
