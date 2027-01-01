//go:build !(linux || darwin || freebsd)

package main

import "os"

func diskUsage(string) (total, used, free uint64, ok bool) { return 0, 0, 0, false }

func hardLink(os.FileInfo) linkKey { return linkKey{} }

func fileOwner(os.FileInfo) (uid, gid int, ok bool) { return 0, 0, false }
