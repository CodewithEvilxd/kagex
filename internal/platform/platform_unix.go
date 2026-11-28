//go:build darwin || linux

package platform

import (
	"path/filepath"
	"syscall"
)

// FreeDiskGB returns free space on the filesystem holding path.
func FreeDiskGB(path string) float64 {
	for p := path; ; p = filepath.Dir(p) {
		var st syscall.Statfs_t
		if err := syscall.Statfs(p, &st); err == nil {
			return float64(st.Bavail) * float64(st.Bsize) / (1 << 30)
		}
		if p == filepath.Dir(p) {
			return 0
		}
	}
}
