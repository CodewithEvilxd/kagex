//go:build !darwin && !linux

package middleware

import "net"

// PeerCred is unavailable on platforms without SO_PEERCRED / LOCAL_PEERCRED.
func PeerCred(_ net.Conn) (uid, pid int, ok bool) { return 0, 0, false }
