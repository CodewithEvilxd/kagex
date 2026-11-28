//go:build darwin || linux

package service

import "syscall"

func allocatedBytes(p string) int64 {
	var st syscall.Stat_t
	if err := syscall.Stat(p, &st); err != nil {
		return 0
	}
	return int64(st.Blocks) * 512
}
