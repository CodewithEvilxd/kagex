//go:build !darwin && !linux

package service

import "os"

func allocatedBytes(p string) int64 {
	fi, err := os.Stat(p)
	if err != nil {
		return 0
	}
	return fi.Size()
}
