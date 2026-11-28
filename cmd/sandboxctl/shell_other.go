//go:build !windows

package main

func enableConsoleVT() func() { return nil }
