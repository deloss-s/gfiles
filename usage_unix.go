//go:build linux || darwin || freebsd

package main

import (
	"os"
	"syscall"
)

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

// hardLink returns the device and inode of a file that has more than one hard
// link, so the index can count its size once; zero for ordinary files.
func hardLink(fi os.FileInfo) linkKey {
	st, ok := fi.Sys().(*syscall.Stat_t)
	if !ok || st.Nlink <= 1 || fi.IsDir() {
		return linkKey{}
	}
	return linkKey{dev: uint64(st.Dev), ino: uint64(st.Ino)}
}

func fileOwner(fi os.FileInfo) (uid, gid int, ok bool) {
	st, ok := fi.Sys().(*syscall.Stat_t)
	if !ok {
		return 0, 0, false
	}
	return int(st.Uid), int(st.Gid), true
}
