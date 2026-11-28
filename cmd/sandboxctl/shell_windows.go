//go:build windows

package main

import (
	"os"

	"golang.org/x/sys/windows"
)

func enableConsoleVT() func() {
	h := windows.Handle(os.Stdout.Fd())
	var mode uint32
	if err := windows.GetConsoleMode(h, &mode); err != nil {
		return nil
	}
	if mode&windows.ENABLE_VIRTUAL_TERMINAL_PROCESSING != 0 {
		return nil
	}
	if err := windows.SetConsoleMode(h, mode|windows.ENABLE_VIRTUAL_TERMINAL_PROCESSING); err != nil {
		return nil
	}
	return func() { _ = windows.SetConsoleMode(h, mode) }
}
