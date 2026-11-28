//go:build !darwin && !linux && !windows

package config

func memTotalMB() int { return 0 }
