package main

import (
	"context"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"text/tabwriter"

	"github.com/spf13/cobra"

	"github.com/codewithevilxd/kagex/pkg/client"
)

func psCmd() *cobra.Command {
	var all bool
	c := &cobra.Command{
		Use: "ps", Short: "List sandboxes",
		RunE: func(cmd *cobra.Command, _ []string) error {
			cx, cancel := ctx()
			defer cancel()
			q := url.Values{}
			if all {
				q.Set("all", "1")
			}
			list, err := cli().ListSandboxes(cx, q)
			if err != nil {
				return err
			}
			if flagJSON {
				printJSON(list)
				return nil
			}
			tw := tabwriter.NewWriter(os.Stdout, 0, 4, 2, ' ', 0)
			fmt.Fprintln(tw, "ID\tSTATE\tHEALTH\tSIZE\tNET\tWORKSPACE\tEXECS\tACTIVE")
			for _, s := range list {
				ws := s.WorkspaceMode
				if s.HostPath != "" {
					ws += ":" + filepath.Base(s.HostPath)
				}
				fmt.Fprintf(tw, "%s\t%s\t%s\t%dc/%dM\t%s\t%s\t%d\t%s\n", s.ID, s.State, s.Health, s.VCPU, s.MemMB, s.NetworkMode, ws, s.ExecCount, ago(s.LastActiveAt))
			}
			return tw.Flush()
		},
	}
	c.Flags().BoolVarP(&all, "all", "a", false, "include destroyed")
	return c
}

func createCmd() *cobra.Command {
	var req client.CreateSandboxRequest
	var workspace, mode, net, setupMode string
	var allow, autoPull []string
	c := &cobra.Command{
		Use: "create", Short: "Create a sandbox",
		RunE: func(cmd *cobra.Command, _ []string) error {
			cx, cancel := ctx()
			defer cancel()
			if workspace != "" {
				abs, _ := filepath.Abs(workspace)
				req.Workspace = &client.WorkspaceSpec{HostPath: abs, Mode: mode, AutoPull: autoPull}
			}
			if net != "" || len(allow) > 0 || setupMode != "" {
				req.Network = &client.NetworkSpec{Mode: net, Allow: allow, SetupMode: setupMode}
			}
			s, err := cli().CreateSandbox(cx, req)
			if err != nil {
				return err
			}
			if flagJSON {
				printJSON(s)
				return nil
			}
			fmt.Printf("%s  %s (booted from %s in %dms)\n", s.ID, s.State, s.BootedFrom, s.BootMs)
			for _, st := range s.Setup {
				code := "?"
				if st.ExitCode != nil {
					code = strconv.Itoa(*st.ExitCode)
				}
				fmt.Printf("  setup: %-40s exit=%s (%s)\n", st.Cmd, code, st.ExecID)
			}
			if s.Notice != "" {
				fmt.Println("note:", s.Notice)
			}
			return nil
		},
	}
	f := c.Flags()
	f.StringVarP(&workspace, "workspace", "w", "", "host repo to sync into /workspace")
	f.StringVar(&mode, "mode", "", "workspace mode: host | sandbox")
	f.StringVarP(&req.Template, "template", "t", "", `"base", "auto", or a template name`)
	f.IntVar(&req.VCPU, "cpus", 0, "vCPUs")
	f.IntVar(&req.MemMB, "mem", 0, "memory MB")
	f.IntVar(&req.DiskMB, "disk", 0, "disk MB")
	f.StringVar(&net, "net", "", "network mode: none | allowlist | full")
	f.StringSliceVar(&allow, "allow", nil, "extra allowed hosts, CIDRs, or @presets (@browsers, @huggingface, ...)")
	f.StringArrayVar(&req.Setup, "setup", nil, "setup command run once with open network, then the sandbox is locked down (repeatable)")
	f.StringVar(&setupMode, "setup-net", "", "network mode during setup (default full)")
	f.StringSliceVar(&autoPull, "auto-pull", nil, `files copied back to the host when commands change them ("default" = manifests + lockfiles)`)
	f.StringVar(&req.SessionKey, "session", "", "session key (reuse a live sandbox)")
	f.StringSliceVar(&req.Secrets, "secret", nil, "bind a stored secret by name (VM sees a placeholder only)")
	f.IntVar(&req.IdleTimeoutS, "idle", 0, "idle timeout seconds before pause-to-disk")
	return c
}

func rmCmd() *cobra.Command {
	return &cobra.Command{
		Use: "rm SANDBOX...", Short: "Destroy sandboxes", Args: cobra.MinimumNArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			cl := cli()
			for _, id := range args {
				if err := cl.DestroySandbox(cx, id); err != nil {
					return err
				}
				fmt.Println("destroyed", id)
			}
			return nil
		},
	}
}

func pauseCmd() *cobra.Command {
	return simpleSandboxCmd("pause", "Pause a sandbox to disk", func(c context.Context, cl *client.Client, id string) (any, error) { return cl.Pause(c, id) })
}

func resumeCmd() *cobra.Command {
	return simpleSandboxCmd("resume", "Resume a paused sandbox", func(c context.Context, cl *client.Client, id string) (any, error) { return cl.Resume(c, id) })
}

func portCmd() *cobra.Command {
	return &cobra.Command{
		Use: "port SANDBOX GUEST_PORT", Short: "Expose a guest port on 127.0.0.1", Args: cobra.ExactArgs(2),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			p, _ := strconv.Atoi(args[1])
			r, err := cli().ForwardPort(cx, args[0], p)
			if err != nil {
				return err
			}
			fmt.Println(r.URL)
			return nil
		},
	}
}

func recoverCmd() *cobra.Command {
	var out string
	c := &cobra.Command{
		Use: "recover SANDBOX", Short: "Extract a lost sandbox's workspace into a tar", Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			cl := cli()
			a, err := cl.Recover(cx, args[0])
			if err != nil {
				return err
			}
			fmt.Printf("recovery artifact %s (%d bytes)\n", a.ID, a.SizeBytes)
			if out != "" {
				b, err := cl.ArtifactContent(cx, a.ID)
				if err != nil {
					return err
				}
				if err := os.WriteFile(out, b, 0o600); err != nil {
					return err
				}
				fmt.Println("wrote", out)
			}
			return nil
		},
	}
	c.Flags().StringVarP(&out, "output", "o", "", "write the tar here")
	return c
}
