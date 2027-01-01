package main

import (
	"archive/zip"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"syscall"
	"time"
)

const uploadTmpPrefix = ".~gfiles-"

// ---------- read-only handlers ----------

func (a *App) handleUsage(w http.ResponseWriter, r *http.Request) {
	total, used, free, ok := diskUsage(a.cfg.Root)
	writeJSON(w, map[string]any{
		"name": a.cfg.Name, "total": total, "free": free, "used": used, "ok": ok,
		"index": a.idx.Status(),
	})
}

func (a *App) handleList(w http.ResponseWriter, r *http.Request) {
	abs, rel, err := a.resolve(r.URL.Query().Get("path"))
	if err != nil {
		fsError(w, err)
		return
	}
	st, err := os.Stat(abs)
	if err != nil {
		fsError(w, err)
		return
	}
	if !st.IsDir() {
		jsonError(w, http.StatusBadRequest, "not a folder")
		return
	}
	entries, err := os.ReadDir(abs)
	if err != nil {
		fsError(w, err)
		return
	}
	items := make([]Item, 0, len(entries))
	for _, e := range entries {
		if rel == "/" && e.Name() == metaDirName {
			continue
		}
		if strings.HasPrefix(e.Name(), uploadTmpPrefix) {
			continue
		}
		fi, err := e.Info()
		if err != nil {
			continue
		}
		items = append(items, a.itemFromInfo(filepath.Join(abs, e.Name()), fi))
	}
	a.idx.SyncChildren(rel, entries)
	writeJSON(w, map[string]any{"path": rel, "items": items})
}

func (a *App) handleInfo(w http.ResponseWriter, r *http.Request) {
	abs, _, err := a.resolve(r.URL.Query().Get("path"))
	if err != nil {
		fsError(w, err)
		return
	}
	fi, err := os.Lstat(abs)
	if err != nil {
		fsError(w, err)
		return
	}
	it := a.itemFromInfo(abs, fi)
	res := map[string]any{"item": it, "mode": fi.Mode().String()}
	if it.IsDir {
		if size, files, dirs, ok := a.idx.DirStats(it.Path); ok {
			res["files"], res["dirs"], res["totalSize"], res["partial"] = files, dirs, size, false
			writeJSON(w, res)
			return
		}
		var files, dirs, size int64
		deadline := time.Now().Add(5 * time.Second)
		partial := false
		_ = filepath.WalkDir(abs, func(p string, d fs.DirEntry, err error) error {
			if err != nil {
				return nil
			}
			if p == a.metaDir {
				return filepath.SkipDir
			}
			if time.Now().After(deadline) {
				partial = true
				return filepath.SkipAll
			}
			if p == abs {
				return nil
			}
			if d.IsDir() {
				dirs++
			} else {
				files++
				if i, err := d.Info(); err == nil {
					size += i.Size()
				}
			}
			return nil
		})
		res["files"], res["dirs"], res["totalSize"], res["partial"] = files, dirs, size, partial
	}
	writeJSON(w, res)
}

func contentDisposition(kind, name string) string {
	ascii := strings.Map(func(r rune) rune {
		if r < 0x20 || r > 0x7e || r == '"' || r == '\\' {
			return '_'
		}
		return r
	}, name)
	return fmt.Sprintf(`%s; filename="%s"; filename*=UTF-8''%s`, kind, ascii, url.PathEscape(name))
}

func (a *App) handleRaw(w http.ResponseWriter, r *http.Request) {
	abs, _, err := a.resolve(r.URL.Query().Get("path"))
	if err != nil {
		fsError(w, err)
		return
	}
	f, err := os.Open(abs)
	if err != nil {
		fsError(w, err)
		return
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil {
		fsError(w, err)
		return
	}
	if st.IsDir() {
		jsonError(w, http.StatusBadRequest, "this is a folder")
		return
	}
	name := st.Name()
	h := w.Header()
	if r.URL.Query().Get("download") == "1" {
		h.Set("Content-Disposition", contentDisposition("attachment", name))
	} else {
		h.Set("Content-Disposition", contentDisposition("inline", name))
	}
	// User content must never run scripts in our origin.
	if !strings.EqualFold(filepath.Ext(name), ".pdf") {
		h.Set("Content-Security-Policy", "sandbox; default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'")
	}
	if r.URL.Query().Get("text") == "1" {
		h.Set("Content-Type", "text/plain; charset=utf-8")
	}
	h.Set("Cache-Control", "private, no-cache")
	http.ServeContent(w, r, name, st.ModTime(), f)
}

var storedExt = map[string]bool{
	".zip": true, ".gz": true, ".tgz": true, ".xz": true, ".bz2": true, ".7z": true, ".rar": true, ".zst": true,
	".jpg": true, ".jpeg": true, ".png": true, ".gif": true, ".webp": true, ".heic": true, ".avif": true,
	".mp4": true, ".mkv": true, ".mov": true, ".avi": true, ".webm": true, ".mp3": true, ".m4a": true,
	".ogg": true, ".flac": true, ".opus": true, ".docx": true, ".xlsx": true, ".pptx": true,
}

func (a *App) handleZip(w http.ResponseWriter, r *http.Request) {
	paths := r.URL.Query()["path"]
	if len(paths) == 0 {
		jsonError(w, http.StatusBadRequest, "no paths")
		return
	}
	type src struct{ abs, base string }
	var srcs []src
	for _, p := range paths {
		abs, rel, err := a.resolve(p)
		if err != nil {
			fsError(w, err)
			return
		}
		if _, err := os.Stat(abs); err != nil {
			fsError(w, err)
			return
		}
		base := path.Base(rel)
		if rel == "/" {
			base = "files"
		}
		srcs = append(srcs, src{abs, base})
	}
	name := "gfiles-" + time.Now().Format("2006-01-02") + ".zip"
	if len(srcs) == 1 {
		name = srcs[0].base + ".zip"
	}
	w.Header().Set("Content-Type", "application/zip")
	w.Header().Set("Content-Disposition", contentDisposition("attachment", name))
	zw := zip.NewWriter(w)
	defer zw.Close()
	for _, s := range srcs {
		_ = filepath.WalkDir(s.abs, func(p string, d fs.DirEntry, err error) error {
			if err != nil {
				return nil
			}
			if p == a.metaDir {
				return filepath.SkipDir
			}
			rel, _ := filepath.Rel(s.abs, p)
			zname := filepath.ToSlash(filepath.Join(s.base, rel))
			info, err := d.Info()
			if err != nil {
				return nil
			}
			if d.IsDir() {
				_, err = zw.CreateHeader(&zip.FileHeader{Name: zname + "/", Modified: info.ModTime()})
				return err
			}
			if !info.Mode().IsRegular() {
				return nil
			}
			hdr, _ := zip.FileInfoHeader(info)
			hdr.Name = zname
			hdr.Method = zip.Deflate
			if storedExt[strings.ToLower(filepath.Ext(p))] {
				hdr.Method = zip.Store
			}
			zf, err := zw.CreateHeader(hdr)
			if err != nil {
				return err
			}
			f, err := os.Open(p)
			if err != nil {
				return nil
			}
			defer f.Close()
			_, err = io.Copy(zf, f)
			return err
		})
	}
}

// walkFiles walks the tree under abs, skipping the metadata dir, and calls fn
// for every entry. It stops after maxEntries entries.
func (a *App) walkFiles(abs string, maxEntries int, fn func(p string, d fs.DirEntry) bool) {
	n := 0
	_ = filepath.WalkDir(abs, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if p == a.metaDir {
			return filepath.SkipDir
		}
		if p == abs || strings.HasPrefix(d.Name(), uploadTmpPrefix) {
			return nil
		}
		n++
		if n > maxEntries || !fn(p, d) {
			return filepath.SkipAll
		}
		return nil
	})
}

func (a *App) entryItem(e IndexEntry) Item {
	it := Item{Name: e.Name, Path: e.Rel, IsDir: e.Dir, Size: e.Size, ModTime: time.Unix(e.Mod, 0)}
	if e.Dir {
		it.Pinned = a.isPinned(e.Rel)
	}
	it.Sticky = a.isSticky(e.Rel)
	it.Shared = a.isShared(e.Rel)
	return it
}

// handleSearch: q (words, any order, partial), type (comma list of
// folder,image,video,audio,pdf,doc,sheet,slides,archive,code,other), ext,
// in (folder), days (modified within), minSize/maxSize (bytes).
func (a *App) handleSearch(w http.ResponseWriter, r *http.Request) {
	qv := r.URL.Query()
	in := cleanRel(qv.Get("in"))
	inAbs, _, err := a.resolve(in)
	if err != nil {
		fsError(w, err)
		return
	}
	sq := SearchQuery{In: in, Limit: 300}
	if l, err := strconv.Atoi(qv.Get("limit")); err == nil && l > 0 && l <= 20000 {
		sq.Limit = l
	}
	// Exact search: the whole query is one case-insensitive substring of the name
	// (spaces included), not separate words in any order.
	if q := strings.TrimSpace(lowerName(qv.Get("q"))); q != "" {
		sq.Terms = []string{q}
	}
	if t := strings.TrimSpace(qv.Get("type")); t != "" {
		sq.Types = map[string]bool{}
		for _, x := range strings.Split(t, ",") {
			sq.Types[strings.TrimSpace(x)] = true
		}
	}
	sq.Ext = strings.TrimPrefix(strings.ToLower(strings.TrimSpace(qv.Get("ext"))), ".")
	if d, err := strconv.Atoi(qv.Get("days")); err == nil && d > 0 {
		sq.After = time.Now().Add(-time.Duration(d) * 24 * time.Hour).Unix()
	}
	sq.MinSize, _ = strconv.ParseInt(qv.Get("minSize"), 10, 64)
	sq.MaxSize, _ = strconv.ParseInt(qv.Get("maxSize"), 10, 64)

	items := []Item{}
	if len(sq.Terms) == 0 && sq.Types == nil && sq.Ext == "" && sq.After == 0 && sq.MinSize == 0 && sq.MaxSize == 0 {
		writeJSON(w, map[string]any{"items": items, "total": 0, "indexed": a.idx.Ready()})
		return
	}
	if a.idx.Ready() {
		found, total := a.idx.Search(sq)
		for _, e := range found {
			items = append(items, a.entryItem(e))
		}
		writeJSON(w, map[string]any{"items": items, "total": total, "indexed": true})
		return
	}
	// Index still building: slow walk with the same filters.
	total := 0
	a.walkFiles(inAbs, 2_000_000, func(p string, d fs.DirEntry) bool {
		fi, err := d.Info()
		if err != nil {
			return true
		}
		n := &node{name: d.Name(), lower: lowerName(d.Name()), size: fi.Size(), mod: fi.ModTime().Unix()}
		if d.IsDir() {
			n.kids = map[string]*node{}
			n.size = 0
		}
		if matches(n, &sq) {
			total++
			items = append(items, a.itemFromInfo(p, fi))
		}
		return len(items) < sq.Limit
	})
	writeJSON(w, map[string]any{"items": items, "total": total, "indexed": false})
}

func (a *App) handleRecent(w http.ResponseWriter, r *http.Request) {
	const keep = 80
	var items []Item
	if a.idx.Ready() {
		for _, e := range a.idx.Recent(keep) {
			items = append(items, a.entryItem(e))
		}
		if items == nil {
			items = []Item{}
		}
		writeJSON(w, map[string]any{"items": items})
		return
	}
	a.walkFiles(a.cfg.Root, 1_000_000, func(p string, d fs.DirEntry) bool {
		if d.IsDir() {
			return true
		}
		fi, err := d.Info()
		if err != nil {
			return true
		}
		items = append(items, Item{Name: d.Name(), Path: a.relOf(p), Size: fi.Size(), ModTime: fi.ModTime()})
		if len(items) > keep*4 {
			sort.Slice(items, func(i, j int) bool { return items[i].ModTime.After(items[j].ModTime) })
			items = items[:keep]
		}
		return true
	})
	sort.Slice(items, func(i, j int) bool { return items[i].ModTime.After(items[j].ModTime) })
	if len(items) > keep {
		items = items[:keep]
	}
	if items == nil {
		items = []Item{}
	}
	writeJSON(w, map[string]any{"items": items})
}

// ---------- write handlers ----------

func (a *App) handleMkdir(w http.ResponseWriter, r *http.Request) {
	var req struct{ Dir, Name string }
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if !validName(req.Name) {
		fsError(w, errBadName)
		return
	}
	abs, _, err := a.resolve(path.Join(cleanRel(req.Dir), req.Name))
	if err != nil {
		fsError(w, err)
		return
	}
	if err := os.Mkdir(abs, 0o755); err != nil {
		fsError(w, err)
		return
	}
	a.idx.Refresh(a.relOf(abs))
	fi, _ := os.Stat(abs)
	writeJSON(w, a.itemFromInfo(abs, fi))
}

func (a *App) handleNewFile(w http.ResponseWriter, r *http.Request) {
	var req struct{ Dir, Name string }
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if !validName(req.Name) {
		fsError(w, errBadName)
		return
	}
	abs, _, err := a.resolve(path.Join(cleanRel(req.Dir), req.Name))
	if err != nil {
		fsError(w, err)
		return
	}
	f, err := os.OpenFile(abs, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o644)
	if err != nil {
		fsError(w, err)
		return
	}
	f.Close()
	a.idx.Refresh(a.relOf(abs))
	fi, _ := os.Stat(abs)
	writeJSON(w, a.itemFromInfo(abs, fi))
}

// writeAtomic streams body into a temp file next to dst and renames it.
func writeAtomic(dst string, body io.Reader, mode fs.FileMode) error {
	tmp, err := os.CreateTemp(filepath.Dir(dst), uploadTmpPrefix+"*")
	if err != nil {
		return err
	}
	ok := false
	defer func() {
		if !ok {
			tmp.Close()
			os.Remove(tmp.Name())
		}
	}()
	if _, err := io.Copy(tmp, body); err != nil {
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	_ = os.Chmod(tmp.Name(), mode)
	if err := os.Rename(tmp.Name(), dst); err != nil {
		return err
	}
	ok = true
	return nil
}

func (a *App) handleSave(w http.ResponseWriter, r *http.Request) {
	abs, _, err := a.resolve(r.URL.Query().Get("path"))
	if err != nil {
		fsError(w, err)
		return
	}
	mode := fs.FileMode(0o644)
	if st, err := os.Stat(abs); err == nil {
		if st.IsDir() {
			jsonError(w, http.StatusBadRequest, "this is a folder")
			return
		}
		mode = st.Mode().Perm()
	}
	defer r.Body.Close()
	if err := writeAtomic(abs, r.Body, mode); err != nil {
		fsError(w, err)
		return
	}
	a.idx.Refresh(a.relOf(abs))
	fi, _ := os.Stat(abs)
	writeJSON(w, a.itemFromInfo(abs, fi))
}

func (a *App) handleUpload(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	name := strings.Trim(strings.ReplaceAll(q.Get("name"), "\\", "/"), "/")
	if name == "" {
		fsError(w, errBadName)
		return
	}
	for _, seg := range strings.Split(name, "/") {
		if !validName(seg) {
			fsError(w, errBadName)
			return
		}
	}
	abs, _, err := a.resolve(path.Join(cleanRel(q.Get("dir")), name))
	if err != nil {
		fsError(w, err)
		return
	}
	if err := os.MkdirAll(filepath.Dir(abs), 0o755); err != nil {
		fsError(w, err)
		return
	}
	if q.Get("overwrite") != "1" {
		abs = uniquePath(abs)
	} else if st, err := os.Stat(abs); err == nil && st.IsDir() {
		jsonError(w, http.StatusConflict, "a folder with this name already exists")
		return
	}
	defer r.Body.Close()
	if err := writeAtomic(abs, r.Body, 0o644); err != nil {
		fsError(w, err)
		return
	}
	if ms, err := strconv.ParseInt(q.Get("mtime"), 10, 64); err == nil && ms > 0 {
		t := time.UnixMilli(ms)
		_ = os.Chtimes(abs, t, t)
	}
	a.idx.Refresh(a.relOf(abs))
	fi, _ := os.Stat(abs)
	writeJSON(w, a.itemFromInfo(abs, fi))
}

func (a *App) handleRename(w http.ResponseWriter, r *http.Request) {
	var req struct{ Path, Name string }
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if !validName(req.Name) {
		fsError(w, errBadName)
		return
	}
	abs, rel, err := a.resolve(req.Path)
	if err != nil || rel == "/" {
		fsError(w, errForbidden)
		return
	}
	newAbs, newRel, err := a.resolve(path.Join(path.Dir(rel), req.Name))
	if err != nil {
		fsError(w, err)
		return
	}
	if _, err := os.Lstat(newAbs); err == nil && !strings.EqualFold(newAbs, abs) {
		fsError(w, fs.ErrExist)
		return
	}
	if err := os.Rename(abs, newAbs); err != nil {
		fsError(w, err)
		return
	}
	a.movePins(rel, newRel)
	a.moveSticky(rel, newRel)
	a.moveShares(rel, newRel)
	a.idx.Move(rel, newRel)
	fi, _ := os.Lstat(newAbs)
	writeJSON(w, a.itemFromInfo(newAbs, fi))
}

func (a *App) handleMove(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Paths []string `json:"paths"`
		Dest  string   `json:"dest"`
		Copy  bool     `json:"copy"`
	}
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	destAbs, destRel, err := a.resolve(req.Dest)
	if err != nil {
		fsError(w, err)
		return
	}
	if st, err := os.Stat(destAbs); err != nil || !st.IsDir() {
		jsonError(w, http.StatusBadRequest, "destination folder not found")
		return
	}
	var done []Item
	var errs []string
	for _, p := range req.Paths {
		abs, rel, err := a.resolve(p)
		if err != nil || rel == "/" {
			errs = append(errs, p+": not accessible")
			continue
		}
		if destRel == rel || strings.HasPrefix(destRel+"/", rel+"/") {
			errs = append(errs, path.Base(rel)+": can't move a folder into itself")
			continue
		}
		target := filepath.Join(destAbs, filepath.Base(abs))
		if !req.Copy && target == abs {
			continue
		}
		target = uniquePath(target)
		if req.Copy {
			err = copyTree(abs, target)
			a.idx.Refresh(a.relOf(target))
		} else {
			err = moveTree(abs, target)
			if err == nil {
				a.movePins(rel, a.relOf(target))
				a.moveSticky(rel, a.relOf(target))
				a.moveShares(rel, a.relOf(target))
				a.idx.Move(rel, a.relOf(target))
			} else {
				a.idx.Refresh(rel)
				a.idx.Refresh(a.relOf(target))
			}
		}
		if err != nil {
			errs = append(errs, path.Base(rel)+": "+err.Error())
			continue
		}
		if fi, err := os.Lstat(target); err == nil {
			done = append(done, a.itemFromInfo(target, fi))
		}
	}
	writeJSON(w, map[string]any{"items": done, "errors": errs})
}

func moveTree(src, dst string) error {
	err := os.Rename(src, dst)
	if err == nil {
		return nil
	}
	var le *os.LinkError
	if errors.As(err, &le) && errors.Is(le.Err, syscall.EXDEV) {
		if err := copyTree(src, dst); err != nil {
			os.RemoveAll(dst)
			return err
		}
		return os.RemoveAll(src)
	}
	return err
}

func copyTree(src, dst string) error {
	return filepath.WalkDir(src, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(src, p)
		target := filepath.Join(dst, rel)
		info, err := d.Info()
		if err != nil {
			return err
		}
		switch {
		case d.IsDir():
			return os.MkdirAll(target, info.Mode().Perm()|0o700)
		case info.Mode()&fs.ModeSymlink != 0:
			link, err := os.Readlink(p)
			if err != nil {
				return err
			}
			return os.Symlink(link, target)
		case info.Mode().IsRegular():
			in, err := os.Open(p)
			if err != nil {
				return err
			}
			defer in.Close()
			out, err := os.OpenFile(target, os.O_CREATE|os.O_EXCL|os.O_WRONLY, info.Mode().Perm())
			if err != nil {
				return err
			}
			if _, err := io.Copy(out, in); err != nil {
				out.Close()
				return err
			}
			if err := out.Close(); err != nil {
				return err
			}
			return os.Chtimes(target, info.ModTime(), info.ModTime())
		}
		return nil
	})
}

func (a *App) handleDelete(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Paths     []string `json:"paths"`
		Permanent bool     `json:"permanent"`
	}
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	ids := []string{}
	var errs []string
	for _, p := range req.Paths {
		abs, rel, err := a.resolve(p)
		if err != nil || rel == "/" {
			errs = append(errs, p+": not accessible")
			continue
		}
		if req.Permanent {
			err = os.RemoveAll(abs)
		} else {
			var id string
			id, err = a.trashItem(abs, rel)
			if err == nil {
				ids = append(ids, id)
			}
		}
		if err != nil {
			errs = append(errs, path.Base(rel)+": "+err.Error())
			continue
		}
		a.dropPins(rel)
		a.dropSticky(rel)
		a.dropShares(rel)
		a.idx.Refresh(rel)
	}
	writeJSON(w, map[string]any{"trashIds": ids, "errors": errs})
}
