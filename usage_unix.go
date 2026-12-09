//go:build linux || darwin || freebsd

package main

import "syscall"

// diskUsage reports the file system like df: used = blocks in use, free = what
// a regular user can still write. Blocks reserved for root (5% on ext4 by
// default) are neither, so used + free can be less than total.
func diskUsage(p string) (total, used, free uint64, ok bool) {
	var st syscall.Statfs_t
	if err := syscall.Statfs(p, &st); err != nil {
		return 0, 0, 0, false
	}
	bs := uint64(st.Bsize)
	return uint64(st.Blocks) * bs, (uint64(st.Blocks) - uint64(st.Bfree)) * bs, uint64(st.Bavail) * bs, true
}
