//go:build !(linux || darwin || freebsd)

package main

func diskUsage(string) (total, used, free uint64, ok bool) { return 0, 0, 0, false }
