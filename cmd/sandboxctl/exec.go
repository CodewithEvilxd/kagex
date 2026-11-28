package main

import (
	"context"
	"fmt"
	"os"
	"strconv"
	"strings"

	"github.com/spf13/cobra"

	"github.com/codewithevilxd/kagex/pkg/client"
)

func execCmd() *cobra.Command {
	var timeout int
	var bg, noWait, raw bool
	var cwd string
	c := &cobra.Command{
		Use: "exec SANDBOX -- COMMAND...", Short: "Run a command (streams output)", Args: cobra.MinimumNArgs(2),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			cl := cli()
			req := client.ExecRequest{Cmd: strings.Join(args[1:], " "), TimeoutS: timeout, Background: bg, Cwd: cwd, Wait: client.Bool(false)}
			e, err := cl.Exec(cx, args[0], req)
			if err != nil {
				return err
			}
			if bg || noWait {
				fmt.Println(e.ID)
				return nil
			}
			var final *client.Execution
			err = cl.Stream(cx, e.ID, 0, func(f client.StreamFrame) error {
				switch f.Stream {
				case "stdout":
					fmt.Fprint(os.Stdout, f.Data)
				case "stderr":
					fmt.Fprint(os.Stderr, f.Data)
				case "exit":
					final = f.Exit
				}
				return nil
			})
			if err != nil {
				return err
			}
			if final == nil {
				ex, err := cl.GetExecution(context.Background(), e.ID)
				if err != nil {
					return err
				}
				final = &ex
			}
			if flagJSON {
				printJSON(final)
			} else if !raw {
				code := "?"
				if final.ExitCode != nil {
					code = strconv.Itoa(*final.ExitCode)
				}
				fmt.Fprintf(os.Stderr, "[%s exit=%s %s %dms", final.ID, code, final.Status, final.DurationMs)
				if len(final.ChangedFiles) > 0 {
					fmt.Fprintf(os.Stderr, " changed=%s", strings.Join(final.ChangedFiles, ","))
				}
				fmt.Fprintln(os.Stderr, "]")
			}
			if final.ExitCode != nil && *final.ExitCode != 0 {
				os.Exit(*final.ExitCode)
			}
			return nil
		},
	}
	c.Flags().IntVar(&timeout, "timeout", 0, "timeout seconds")
	c.Flags().BoolVarP(&bg, "background", "d", false, "run in background (servers)")
	c.Flags().BoolVar(&noWait, "no-wait", false, "print the exec id and return")
	c.Flags().BoolVar(&raw, "raw", false, "no summary line")
	c.Flags().StringVar(&cwd, "cwd", "", "working directory (default /workspace)")
	return c
}

func logsCmd() *cobra.Command {
	var stream string
	var follow bool
	c := &cobra.Command{
		Use: "logs EXEC_ID", Short: "Print an execution's output", Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			cl := cli()
			if follow {
				return cl.Stream(cx, args[0], 0, func(f client.StreamFrame) error {
					if f.Stream == "stdout" || (f.Stream == "stderr" && stream != "stdout") {
						fmt.Print(f.Data)
					}
					return nil
				})
			}
			var off int64
			for {
				ch, err := cl.Output(cx, args[0], stream, off, 1<<20)
				if err != nil {
					return err
				}
				fmt.Print(ch.Data)
				off += int64(len(ch.Data))
				if ch.EOF || len(ch.Data) == 0 {
					return nil
				}
			}
		},
	}
	c.Flags().StringVar(&stream, "stream", "stdout", "stdout | stderr")
	c.Flags().BoolVarP(&follow, "follow", "f", false, "follow live output")
	return c
}

func grepCmd() *cobra.Command {
	return &cobra.Command{
		Use: "grep EXEC_ID PATTERN", Short: "Search an execution's output", Args: cobra.ExactArgs(2),
		RunE: func(cmd *cobra.Command, args []string) error {
			cx, cancel := ctx()
			defer cancel()
			res, err := cli().Grep(cx, args[0], args[1], "")
			if err != nil {
				return err
			}
			for _, m := range res.Matches {
				fmt.Printf("%d: %s\n", m.Line, m.Text)
			}
			return nil
		},
	}
}
