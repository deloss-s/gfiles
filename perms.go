package main

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strconv"
)

// Unix permissions: the nine rwx bits, setuid/setgid/sticky and the owner.

var errNoUnixPerms = errors.New("the system did not keep these permissions: the file system may not support them, or setuid/setgid are not allowed for this owner")

// unixMode converts Go's file mode to the usual octal number.
func unixMode(m fs.FileMode) uint32 {
	u := uint32(m.Perm())
	if m&fs.ModeSetuid != 0 {
		u |= 0o4000
	}
	if m&fs.ModeSetgid != 0 {
		u |= 0o2000
	}
	if m&fs.ModeSticky != 0 {
		u |= 0o1000
	}
	return u
}

func goMode(u uint32) fs.FileMode {
	m := fs.FileMode(u & 0o777)
	if u&0o4000 != 0 {
		m |= fs.ModeSetuid
	}
	if u&0o2000 != 0 {
		m |= fs.ModeSetgid
	}
	if u&0o1000 != 0 {
		m |= fs.ModeSticky
	}
	return m
}

func (a *App) handlePerms(w http.ResponseWriter, r *http.Request) {
	abs, _, err := a.resolve(r.URL.Query().Get("path"))
	if err != nil {
		fsError(w, err)
		return
	}
	fi, err := os.Stat(abs)
	if err != nil {
		fsError(w, err)
		return
	}
	uid, gid, hasOwner := fileOwner(fi)
	writeJSON(w, map[string]any{"mode": fmt.Sprintf("%04o", unixMode(fi.Mode())), "isDir": fi.IsDir(),
		"uid": uid, "gid": gid, "canChown": hasOwner && os.Geteuid() == 0})
}

type permsChange struct {
	mode     uint32
	uid, gid int  // -1 = leave as is
	keepX    bool // recursive: files keep being (non-)executable, like chmod's X
}

func (a *App) handlePermsSet(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Path      string `json:"path"`
		Mode      string `json:"mode"`
		UID       *int   `json:"uid"`
		GID       *int   `json:"gid"`
		Recursive bool   `json:"recursive"`
		KeepX     bool   `json:"keepX"`
	}
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	mode, err := strconv.ParseUint(req.Mode, 8, 32)
	if err != nil || mode > 0o7777 {
		jsonError(w, http.StatusBadRequest, "the mode must be octal, e.g. 755")
		return
	}
	c := permsChange{mode: uint32(mode), uid: -1, gid: -1, keepX: req.KeepX}
	for _, o := range []struct {
		in  *int
		out *int
	}{{req.UID, &c.uid}, {req.GID, &c.gid}} {
		if o.in == nil {
			continue
		}
		if *o.in < 0 || int64(*o.in) > 1<<32-2 {
			jsonError(w, http.StatusBadRequest, "bad owner or group number")
			return
		}
		*o.out = *o.in
	}
	abs, rel, err := a.resolve(req.Path)
	if err == nil && rel == "/" {
		err = errForbidden
	}
	if err != nil {
		fsError(w, err)
		return
	}
	fi, err := os.Stat(abs)
	if err != nil {
		fsError(w, err)
		return
	}
	if !req.Recursive || !fi.IsDir() {
		if err := c.apply(abs, fi, false); err != nil {
			if errors.Is(err, errNoUnixPerms) {
				jsonError(w, http.StatusConflict, err.Error())
				return
			}
			fsError(w, err)
			return
		}
		writeJSON(w, map[string]any{"ok": true})
		return
	}
	j := &Job{Kind: "perms", Name: path.Base(rel), Dir: path.Dir(rel), Unit: "items", result: rel}
	if _, files, dirs, ok := a.idx.DirStats(rel); ok {
		j.total.Store(files + dirs + 1)
	}
	a.startJob(j, func(ctx context.Context) error {
		failed := 0
		var first error
		c.tree(ctx, abs, func(err error) {
			j.done.Add(1)
			if err != nil {
				failed++
				if first == nil {
					first = err
				}
			}
		})
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if failed > 0 {
			return fmt.Errorf("%d items were not changed: %w", failed, first)
		}
		return nil
	})
	writeJSON(w, map[string]any{"job": j.view()})
}

// tree changes the contents before the folder itself, so taking away our own
// access to a folder doesn't stop the walk. Symlinks are not followed.
func (c permsChange) tree(ctx context.Context, abs string, report func(error)) {
	if ctx.Err() != nil {
		return
	}
	fi, err := os.Lstat(abs)
	if err != nil {
		report(err)
		return
	}
	if fi.Mode()&fs.ModeSymlink != 0 {
		report(nil)
		return
	}
	if fi.IsDir() {
		entries, err := os.ReadDir(abs)
		if err != nil {
			report(err)
		}
		for _, e := range entries {
			c.tree(ctx, filepath.Join(abs, e.Name()), report)
		}
		if ctx.Err() != nil {
			return
		}
	}
	report(c.apply(abs, fi, true))
}

func (c permsChange) apply(abs string, fi fs.FileInfo, recursive bool) error {
	mode := c.mode
	if recursive && !fi.IsDir() {
		mode &= 0o777 // setgid and sticky are meant for the folders
		if c.keepX && fi.Mode().Perm()&0o111 == 0 {
			mode &^= 0o111
		}
	}
	uid, gid, ok := fileOwner(fi)
	if ok && ((c.uid >= 0 && c.uid != uid) || (c.gid >= 0 && c.gid != gid)) {
		// Before chmod: changing the owner clears setuid and setgid.
		if err := os.Chown(abs, c.uid, c.gid); err != nil {
			return err
		}
	}
	if err := os.Chmod(abs, goMode(mode)); err != nil {
		return err
	}
	if st, err := os.Stat(abs); err == nil && unixMode(st.Mode()) != mode {
		return errNoUnixPerms
	}
	return nil
}
