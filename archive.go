package main

import (
	"archive/tar"
	"archive/zip"
	"compress/bzip2"
	"compress/gzip"
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"runtime"
	"strings"
	"time"
	"unicode/utf8"
)

// Archives are made and unpacked by bsdtar (libarchive), which knows zip, 7z,
// rar, tar with any compression and iso. Without it the feature is off.

func (a *App) archives() bool {
	_, err := exec.LookPath("bsdtar")
	return err == nil
}

func isTempName(name string) bool { return strings.HasPrefix(name, uploadTmpPrefix) }

func (a *App) bsdtar(ctx context.Context, args ...string) *exec.Cmd {
	cmd := exec.CommandContext(ctx, "bsdtar", args...)
	// File names are converted to and from the locale, so it has to be UTF-8.
	// 7z is assembled in a temporary file as big as the archive: keep it on the
	// storage, not in the container's /tmp.
	loc := "C.UTF-8"
	if runtime.GOOS == "darwin" {
		loc = "en_US.UTF-8"
	}
	cmd.Env = append(os.Environ(), "LC_ALL="+loc, "TMPDIR="+a.metaDir)
	return cmd
}

// tail keeps the end of what a command prints.
type tail struct{ b []byte }

func (t *tail) Write(p []byte) (int, error) {
	t.b = append(t.b, p...)
	if len(t.b) > 4096 {
		t.b = append([]byte(nil), t.b[len(t.b)-4096:]...)
	}
	return len(p), nil
}

// message is the last meaningful line of bsdtar's errors.
func (t *tail) message(def error) error {
	lines := strings.Split(strings.ToValidUTF8(string(t.b), "?"), "\n")
	for i := len(lines) - 1; i >= 0; i-- {
		l := strings.TrimSpace(strings.TrimPrefix(lines[i], "bsdtar: "))
		if l != "" && !strings.HasPrefix(l, "Error exit delayed") {
			l = strings.TrimSuffix(l, ": Unknown error: -1")
			return errors.New(strings.TrimSuffix(l, ": Undefined error: 0"))
		}
	}
	return def
}

// ---------- compress ----------

type archiveFormat struct {
	ext    string
	format string
	module string            // prefix of the level option, "" = no compression
	levels map[string]string // store, fast, normal, best
}

var archiveFormats = map[string]archiveFormat{
	"zip": {".zip", "zip", "zip", map[string]string{"store": "compression=store", "fast": "compression-level=1", "normal": "compression-level=6", "best": "compression-level=9"}},
	// Higher LZMA presets need up to 700 MB of memory for little gain.
	"7z":     {".7z", "7zip", "7zip", map[string]string{"store": "compression=store", "fast": "compression-level=1", "normal": "compression-level=5", "best": "compression-level=7"}},
	"tar.gz": {".tar.gz", "pax", "gzip", map[string]string{"fast": "compression-level=1", "normal": "compression-level=6", "best": "compression-level=9"}},
	"tar":    {".tar", "pax", "", nil},
}

func (a *App) handleCompress(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Paths  []string `json:"paths"`
		Name   string   `json:"name"` // without extension
		Format string   `json:"format"`
		Level  string   `json:"level"`
	}
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	f, ok := archiveFormats[req.Format]
	if !ok || len(req.Paths) == 0 {
		jsonError(w, http.StatusBadRequest, "unknown format or nothing to compress")
		return
	}
	name := strings.TrimSpace(req.Name) + f.ext
	if strings.TrimSpace(req.Name) == "" || !validName(name) || isTempName(name) {
		fsError(w, errBadName)
		return
	}
	args := []string{"-c", "--format", f.format}
	if f.module == "gzip" {
		args = append(args, "-z")
	}
	if f.module != "" {
		opt, ok := f.levels[req.Level]
		if !ok {
			opt = f.levels["normal"]
		}
		args = append(args, "--options", f.module+":"+opt)
	}
	var srcs []string
	dir := ""
	for _, p := range req.Paths {
		abs, rel, err := a.resolve(p)
		if err == nil {
			_, err = os.Lstat(abs)
		}
		if err == nil && rel == "/" {
			err = errForbidden
		}
		if err != nil {
			fsError(w, err)
			return
		}
		if dir == "" {
			dir = path.Dir(rel)
		}
		srcs = append(srcs, abs)
	}
	dirAbs, _, err := a.resolve(dir)
	if err != nil {
		fsError(w, err)
		return
	}
	j := &Job{Kind: "compress", Name: name, Dir: dir, Unit: "bytes"}
	a.startJob(j, func(ctx context.Context) error { return a.compress(ctx, j, srcs, dirAbs, name, args) })
	writeJSON(w, j.view())
}

func (a *App) compress(ctx context.Context, j *Job, srcs []string, dir, name string, args []string) error {
	// Sum the sizes first: the progress is the share of bytes read.
	var total int64
	for _, s := range srcs {
		_ = filepath.WalkDir(s, func(p string, d fs.DirEntry, err error) error {
			if ctx.Err() != nil {
				return ctx.Err()
			}
			if err == nil && d.Type().IsRegular() {
				if fi, err := d.Info(); err == nil {
					total += fi.Size()
				}
			}
			return nil
		})
	}
	j.total.Store(total)

	tmpFile, err := os.CreateTemp(dir, uploadTmpPrefix+"*")
	if err != nil {
		return err
	}
	tmp := tmpFile.Name()
	tmpFile.Close()
	defer os.Remove(tmp)
	forget, err := a.noteTemp(tmp)
	if err != nil {
		return err
	}
	defer forget()

	// The tree goes to bsdtar as a tar stream ("@-"): that gives an exact progress
	// and the same rules for what is included in every format.
	cmd := a.bsdtar(ctx, append(args, "-f", tmp, "@-")...)
	var stderr tail
	cmd.Stderr = &stderr
	in, err := cmd.StdinPipe()
	if err != nil {
		return err
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	werr := a.writeTar(ctx, j, in, srcs)
	if werr != nil {
		// Never let bsdtar finish a truncated stream as if it was complete.
		_ = cmd.Process.Kill()
	}
	in.Close()
	err = cmd.Wait()
	if ctx.Err() != nil {
		return ctx.Err()
	}
	if werr != nil {
		return stderr.message(werr)
	}
	if err != nil {
		return stderr.message(err)
	}
	_ = os.Chmod(tmp, 0o644)
	dst := uniquePath(filepath.Join(dir, name))
	if err := os.Rename(tmp, dst); err != nil {
		return err
	}
	j.set(func() { j.result = a.relOf(dst) })
	a.idx.Refresh(a.relOf(dst))
	return nil
}

type zeros struct{}

func (zeros) Read(p []byte) (int, error) { clear(p); return len(p), nil }

// writeTar writes files, folders and symlinks; anything that can't be read is
// skipped and counted.
func (a *App) writeTar(ctx context.Context, j *Job, w io.Writer, srcs []string) error {
	tw := tar.NewWriter(w)
	skip := func() { j.set(func() { j.skipped++ }) }
	used := map[string]bool{}
	for _, s := range srcs {
		base := filepath.Base(s)
		if used[base] { // same name from two folders (search results)
			base = path.Base(path.Dir(a.relOf(s))) + " - " + base
		}
		used[base] = true
		err := filepath.WalkDir(s, func(p string, d fs.DirEntry, err error) error {
			if ctx.Err() != nil {
				return ctx.Err()
			}
			if err != nil {
				skip()
				return nil
			}
			if p == a.metaDir {
				return filepath.SkipDir
			}
			if isTempName(d.Name()) {
				if d.IsDir() {
					return filepath.SkipDir
				}
				return nil
			}
			fi, err := d.Info()
			if err != nil {
				skip()
				return nil
			}
			link := ""
			switch {
			case fi.Mode()&fs.ModeSymlink != 0:
				if link, err = os.Readlink(p); err != nil {
					skip()
					return nil
				}
			case !fi.IsDir() && !fi.Mode().IsRegular():
				return nil // sockets, pipes, devices
			}
			var f *os.File
			if fi.Mode().IsRegular() {
				if f, err = os.Open(p); err != nil {
					skip()
					return nil
				}
				defer f.Close()
			}
			h, err := tar.FileInfoHeader(fi, link)
			if err != nil {
				skip()
				return nil
			}
			rel, _ := filepath.Rel(s, p)
			h.Name = path.Join(base, filepath.ToSlash(rel))
			if fi.IsDir() {
				h.Name += "/"
			}
			h.Format = tar.FormatPAX
			if err := tw.WriteHeader(h); err != nil {
				return err
			}
			if f == nil {
				return nil
			}
			// The file may change while it is read: the entry must still be exactly
			// as long as announced.
			n, err := io.Copy(tw, &countReader{r: io.LimitReader(f, h.Size), n: &j.done})
			if err == nil && n < h.Size {
				_, err = io.CopyN(tw, zeros{}, h.Size-n)
			}
			return err
		})
		if err != nil {
			return err
		}
	}
	return tw.Close()
}

type countReader struct {
	r io.Reader
	n interface{ Add(int64) int64 }
}

func (c *countReader) Read(p []byte) (int, error) {
	n, err := c.r.Read(p)
	c.n.Add(int64(n))
	return n, err
}

// ---------- extract ----------

// Longest first: "x.tar.gz" must lose the whole suffix. Same list as
// ARCHIVE_RE in app.js.
var archiveExts = []string{
	".tar.bz2", ".tar.zst", ".tar.gz", ".tar.xz", ".tbz2", ".tzst", ".tgz", ".tbz", ".txz", ".tar",
	".zip", ".7z", ".rar", ".iso", ".jar", ".apk", ".gz", ".bz2",
}

func splitArchiveName(name string) (stem, ext string) {
	l := strings.ToLower(name)
	for _, e := range archiveExts {
		if strings.HasSuffix(l, e) && len(name) > len(e) {
			return name[:len(name)-len(e)], e
		}
	}
	return name, ""
}

func (a *App) handleExtract(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Path     string `json:"path"`
		Here     bool   `json:"here"` // next to the archive instead of a new folder
		Password string `json:"password"`
	}
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	abs, rel, err := a.resolve(req.Path)
	if err != nil {
		fsError(w, err)
		return
	}
	st, err := os.Stat(abs)
	if err != nil {
		fsError(w, err)
		return
	}
	if _, ext := splitArchiveName(path.Base(rel)); ext == "" || !st.Mode().IsRegular() {
		jsonError(w, http.StatusBadRequest, "not a supported archive")
		return
	}
	j := &Job{Kind: "extract", Name: path.Base(rel), Dir: path.Dir(rel), Unit: "bytes", path: rel, here: req.Here}
	j.total.Store(st.Size())
	a.startJob(j, func(ctx context.Context) error { return a.extract(ctx, j, abs, req.Here, req.Password) })
	writeJSON(w, j.view())
}

func (a *App) extract(ctx context.Context, j *Job, src string, here bool, password string) error {
	dir := filepath.Dir(src)
	stem, ext := splitArchiveName(filepath.Base(src))
	f, err := os.Open(src)
	if err != nil {
		return err
	}
	defer f.Close()
	// Everything is unpacked into a hidden folder first, so a failed or cancelled
	// job leaves nothing behind and existing files are never overwritten.
	tmp, err := os.MkdirTemp(dir, uploadTmpPrefix+"*")
	if err != nil {
		return err
	}
	defer os.RemoveAll(tmp)
	_ = os.Chmod(tmp, 0o755)
	forget, err := a.noteTemp(tmp)
	if err != nil {
		return err
	}
	defer forget()

	single := ext == ".gz" || ext == ".bz2" // one compressed file, no archive inside
	if single {
		err = gunzip(ctx, j, f, filepath.Join(tmp, stem), ext)
	} else {
		err = a.untar(ctx, j, f, tmp, ext, password)
	}
	if ctx.Err() != nil {
		return ctx.Err()
	}
	if err != nil {
		return err
	}
	entries, err := os.ReadDir(tmp)
	if err != nil {
		return err
	}
	if len(entries) == 0 {
		return errors.New("the archive is empty")
	}
	// "site.zip" with a single "site" folder inside: no folder in a folder.
	if here || single || (len(entries) == 1 && entries[0].IsDir() && entries[0].Name() == stem) {
		for _, e := range entries {
			if filepath.Join(dir, e.Name()) == a.metaDir {
				continue // never write into our own service folder
			}
			dst := uniquePath(filepath.Join(dir, e.Name()))
			if err := os.Rename(filepath.Join(tmp, e.Name()), dst); err != nil {
				return err
			}
			a.idx.Refresh(a.relOf(dst))
			if len(entries) == 1 {
				j.set(func() { j.result = a.relOf(dst) })
			}
		}
		return nil
	}
	dst := uniquePath(filepath.Join(dir, stem))
	if err := os.Rename(tmp, dst); err != nil {
		return err
	}
	j.set(func() { j.result = a.relOf(dst) })
	a.idx.Refresh(a.relOf(dst))
	return nil
}

func gunzip(ctx context.Context, j *Job, f *os.File, dst, ext string) error {
	in := io.Reader(&countReader{r: f, n: &j.done})
	if ext == ".gz" {
		zr, err := gzip.NewReader(in)
		if err != nil {
			return err
		}
		in = zr
	} else {
		in = bzip2.NewReader(in)
	}
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o644)
	if err != nil {
		return err
	}
	buf := make([]byte, 1<<20)
	for err == nil && ctx.Err() == nil {
		var n int
		n, err = in.Read(buf)
		if _, werr := out.Write(buf[:n]); werr != nil {
			err = werr
		}
	}
	if cerr := out.Close(); err == io.EOF {
		err = cerr
	}
	return err
}

// untar runs bsdtar with the archive as its stdin. The file offset is shared
// with the child process, so our side of it shows how far bsdtar has read.
// bsdtar itself refuses "..", absolute paths and writing through symlinks.
func (a *App) untar(ctx context.Context, j *Job, f *os.File, dst, ext, password string) error {
	if password == "" {
		password = "-" // without any bsdtar would ask on a terminal; a wrong one just fails
	}
	args := []string{"-x", "-f", "-", "-C", dst, "--no-same-owner", "--no-same-permissions", "--passphrase", password}
	if ext == ".zip" && oldZipNames(f) {
		args = append(args, "--options", "zip:hdrcharset=CP866")
	}
	cmd := a.bsdtar(ctx, args...)
	var stderr tail
	cmd.Stdin, cmd.Stderr = f, &stderr
	if err := cmd.Start(); err != nil {
		return err
	}
	stop := make(chan struct{})
	polled := make(chan struct{})
	go func() {
		defer close(polled)
		t := time.NewTicker(300 * time.Millisecond)
		defer t.Stop()
		for {
			select {
			case <-stop:
				return
			case <-t.C:
				if pos, err := f.Seek(0, io.SeekCurrent); err == nil && pos > j.done.Load() {
					j.done.Store(pos)
				}
			}
		}
	}()
	err := cmd.Wait()
	close(stop)
	<-polled
	if ctx.Err() != nil {
		return ctx.Err()
	}
	if err != nil {
		err = stderr.message(err)
		l := strings.ToLower(err.Error())
		if strings.Contains(l, "passphrase") {
			j.set(func() { j.needPassword = true })
			return errors.New("the archive needs a password")
		}
		if strings.Contains(l, "encrypt") {
			return fmt.Errorf("encrypted %s archives are not supported", strings.TrimPrefix(ext, "."))
		}
		return err
	}
	j.done.Store(j.total.Load())
	// Device nodes from a system image have no place in a file storage.
	return filepath.WalkDir(dst, func(p string, d fs.DirEntry, err error) error {
		if err == nil && d.Type()&(fs.ModeDevice|fs.ModeNamedPipe) != 0 {
			return os.Remove(p)
		}
		return nil
	})
}

// oldZipNames reports names in a pre-Unicode encoding. Such archives come from
// Windows; the DOS code page of Russian Windows is 866.
func oldZipNames(f *os.File) bool {
	st, err := f.Stat()
	if err != nil {
		return false
	}
	zr, err := zip.NewReader(f, st.Size()) // reads at offsets, the position stays at 0
	if err != nil {
		return false
	}
	for _, e := range zr.File {
		if e.NonUTF8 && !utf8.ValidString(e.Name) {
			return true
		}
	}
	return false
}
