package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
	"time"
)

// Share links give people without an account access to one file or folder.
// The link id is a random token; the list lives in .gfiles/shares.json.

type Share struct {
	ID      string    `json:"id"`
	Path    string    `json:"path"`
	Perm    string    `json:"perm"`    // "view" or "edit"
	Expires int64     `json:"expires"` // unix seconds, 0 = never
	Created time.Time `json:"created"`
}

func (s *Share) expired() bool { return s.Expires > 0 && time.Now().Unix() > s.Expires }

func (a *App) sharesFile() string { return filepath.Join(a.metaDir, "shares.json") }

func (a *App) loadShares() {
	a.shares = nil
	b, err := os.ReadFile(a.sharesFile())
	if err != nil {
		return
	}
	_ = json.Unmarshal(b, &a.shares)
}

// saveShares must be called with sharesMu held.
func (a *App) saveShares() {
	if a.cfg.ReadOnly {
		return
	}
	if a.shares == nil {
		a.shares = []*Share{}
	}
	b, _ := json.MarshalIndent(a.shares, "", "  ")
	if err := os.WriteFile(a.sharesFile(), b, 0o600); err != nil {
		log.Printf("save shares: %v", err)
	}
}

func (a *App) findShare(id string) *Share {
	a.sharesMu.Lock()
	defer a.sharesMu.Unlock()
	for _, s := range a.shares {
		if s.ID == id {
			c := *s
			return &c
		}
	}
	return nil
}

// isShared reports whether rel has an active (not expired) link.
func (a *App) isShared(rel string) bool {
	a.sharesMu.Lock()
	defer a.sharesMu.Unlock()
	for _, s := range a.shares {
		if s.Path == rel && !s.expired() {
			return true
		}
	}
	return false
}

func (a *App) moveShares(oldRel, newRel string) {
	a.sharesMu.Lock()
	defer a.sharesMu.Unlock()
	changed := false
	for _, s := range a.shares {
		if s.Path == oldRel || strings.HasPrefix(s.Path, oldRel+"/") {
			s.Path = newRel + strings.TrimPrefix(s.Path, oldRel)
			changed = true
		}
	}
	if changed {
		a.saveShares()
	}
}

// dropShares removes links at or below rel (after delete).
func (a *App) dropShares(rel string) {
	a.sharesMu.Lock()
	defer a.sharesMu.Unlock()
	out := a.shares[:0]
	for _, s := range a.shares {
		if s.Path != rel && !strings.HasPrefix(s.Path, rel+"/") {
			out = append(out, s)
		}
	}
	if len(out) != len(a.shares) {
		a.shares = out
		a.saveShares()
	}
}

// ---------- owner API ----------

type ShareView struct {
	Share
	Name    string `json:"name"`
	IsDir   bool   `json:"isDir"`
	Size    int64  `json:"size"`
	Exists  bool   `json:"exists"`
	Expired bool   `json:"expired"`
}

func (a *App) shareView(s Share) ShareView {
	v := ShareView{Share: s, Name: path.Base(s.Path), Expired: s.expired(), Size: -1}
	if s.Path == "/" {
		v.Name = a.cfg.Name
	}
	if abs, _, err := a.resolve(s.Path); err == nil {
		if fi, err := os.Stat(abs); err == nil {
			it := a.itemFromInfo(abs, fi)
			v.Exists, v.IsDir, v.Size = true, it.IsDir, it.Size
		}
	}
	return v
}

func (a *App) handleShares(w http.ResponseWriter, r *http.Request) {
	a.sharesMu.Lock()
	list := make([]Share, len(a.shares))
	for i, s := range a.shares {
		list[i] = *s
	}
	a.sharesMu.Unlock()
	out := make([]ShareView, 0, len(list))
	for i := len(list) - 1; i >= 0; i-- { // newest first
		out = append(out, a.shareView(list[i]))
	}
	writeJSON(w, map[string]any{"shares": out})
}

func validPerm(p string) bool { return p == "view" || p == "edit" }

// handleShareCreate creates a link for a path, or updates the existing one
// (there is at most one link per item).
func (a *App) handleShareCreate(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Path    string `json:"path"`
		Perm    string `json:"perm"`
		Expires int64  `json:"expires"`
	}
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	if !validPerm(req.Perm) {
		req.Perm = "view"
	}
	abs, rel, err := a.resolve(req.Path)
	if err != nil {
		fsError(w, err)
		return
	}
	if _, err := os.Stat(abs); err != nil {
		fsError(w, err)
		return
	}
	a.sharesMu.Lock()
	var sh *Share
	for _, s := range a.shares {
		if s.Path == rel {
			sh = s
		}
	}
	if sh == nil {
		sh = &Share{ID: base64.RawURLEncoding.EncodeToString(randomBytes(16)), Path: rel, Created: time.Now()}
		a.shares = append(a.shares, sh)
	}
	sh.Perm, sh.Expires = req.Perm, req.Expires
	a.saveShares()
	c := *sh
	a.sharesMu.Unlock()
	writeJSON(w, a.shareView(c))
}

func (a *App) handleShareUpdate(w http.ResponseWriter, r *http.Request) {
	var req struct {
		ID      string `json:"id"`
		Perm    string `json:"perm"`
		Expires int64  `json:"expires"`
	}
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	a.sharesMu.Lock()
	var c *Share
	for _, s := range a.shares {
		if s.ID == req.ID {
			if validPerm(req.Perm) {
				s.Perm = req.Perm
			}
			s.Expires = req.Expires
			cp := *s
			c = &cp
		}
	}
	if c != nil {
		a.saveShares()
	}
	a.sharesMu.Unlock()
	if c == nil {
		jsonError(w, http.StatusNotFound, "link not found")
		return
	}
	writeJSON(w, a.shareView(*c))
}

func (a *App) handleShareDelete(w http.ResponseWriter, r *http.Request) {
	var req struct {
		IDs []string `json:"ids"`
	}
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	drop := map[string]bool{}
	for _, id := range req.IDs {
		drop[id] = true
	}
	a.sharesMu.Lock()
	out := a.shares[:0]
	for _, s := range a.shares {
		if !drop[s.ID] {
			out = append(out, s)
		}
	}
	a.shares = out
	a.saveShares()
	a.sharesMu.Unlock()
	writeJSON(w, map[string]any{"ok": true})
}

// ---------- public access ----------

// handleSharePage serves the SPA for /s/{token}; app.js switches to share mode.
func (a *App) handleSharePage(w http.ResponseWriter, r *http.Request) {
	b, err := webFS.ReadFile("web/index.html")
	if err != nil {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Referrer-Policy", "no-referrer")
	_, _ = w.Write(b)
}

// activeShare returns the share for the {token} path value, writing an error if
// it does not exist, has expired, or its item is gone.
func (a *App) activeShare(w http.ResponseWriter, r *http.Request) (*Share, bool) {
	sh := a.findShare(r.PathValue("token"))
	if sh == nil {
		jsonError(w, http.StatusNotFound, "This link does not exist or was removed")
		return nil, false
	}
	if sh.expired() {
		jsonError(w, http.StatusGone, "This link has expired")
		return nil, false
	}
	return sh, true
}

func (a *App) handleShareMeta(w http.ResponseWriter, r *http.Request) {
	sh, ok := a.activeShare(w, r)
	if !ok {
		return
	}
	v := a.shareView(*sh)
	if !v.Exists {
		jsonError(w, http.StatusNotFound, "The shared item no longer exists")
		return
	}
	writeJSON(w, map[string]any{
		"name": v.Name, "isDir": v.IsDir, "size": v.Size,
		"perm": sh.Perm, "readOnly": sh.Perm != "edit" || a.cfg.ReadOnly, "expires": sh.Expires,
		"office": a.officeInfo(), "videoThumbs": a.videoThumbs(),
	})
}

// realPath resolves symlinks of the deepest existing ancestor of abs and
// re-appends the missing tail, so new (not yet existing) paths can be checked.
func realPath(abs string) string {
	probe, tail := abs, ""
	for {
		if real, err := filepath.EvalSymlinks(probe); err == nil {
			return filepath.Join(real, tail)
		}
		parent := filepath.Dir(probe)
		if parent == probe {
			return abs
		}
		tail = filepath.Join(filepath.Base(probe), tail)
		probe = parent
	}
}

type shareScope struct {
	a      *App
	sh     *Share
	isDir  bool
	base   string // real path of the shared item
	prefix string // share path in root-relative form
}

// mapPath turns a share-relative path into a root-relative one, refusing
// anything outside the shared item. allowRoot=false refuses the shared item itself.
func (sc *shareScope) mapPath(v string, allowRoot bool) (string, bool) {
	sub := cleanRel(v)
	if sub == "/" && !allowRoot {
		return "", false
	}
	if !sc.isDir && sub != "/" {
		return "", false
	}
	full := path.Join(sc.prefix, sub)
	abs, _, err := sc.a.resolve(full)
	if err != nil || !within(sc.base, realPath(abs)) {
		return "", false
	}
	return full, true
}

// strip converts root-relative paths in a JSON response back to share-relative
// ones and removes owner-only flags.
func (sc *shareScope) strip(v any) any {
	switch t := v.(type) {
	case map[string]any:
		delete(t, "pinned")
		delete(t, "sticky")
		delete(t, "shared")
		for k, x := range t {
			if s, ok := x.(string); ok && (k == "path" || k == "origPath") {
				t[k] = sc.unmap(s)
			} else {
				t[k] = sc.strip(x)
			}
		}
	case []any:
		for i := range t {
			t[i] = sc.strip(t[i])
		}
	}
	return v
}

func (sc *shareScope) unmap(p string) string {
	if sc.prefix == "/" {
		return p
	}
	if p == sc.prefix {
		return "/"
	}
	if strings.HasPrefix(p, sc.prefix+"/") {
		return strings.TrimPrefix(p, sc.prefix)
	}
	return "/"
}

type bufWriter struct {
	h    http.Header
	code int
	buf  bytes.Buffer
}

func (b *bufWriter) Header() http.Header         { return b.h }
func (b *bufWriter) Write(p []byte) (int, error) { return b.buf.Write(p) }
func (b *bufWriter) WriteHeader(c int)           { b.code = c }

// shareOp exposes one owner handler under /api/s/{token}/... with paths
// re-rooted at the shared item. JSON bodies and responses are rewritten.
func (a *App) shareOp(write, jsonBody, jsonResp bool, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		sh, ok := a.activeShare(w, r)
		if !ok {
			return
		}
		if r.Method != http.MethodGet && r.Header.Get("X-Requested-With") != "gfiles" {
			jsonError(w, http.StatusForbidden, "missing X-Requested-With header")
			return
		}
		if write && (sh.Perm != "edit" || a.cfg.ReadOnly) {
			jsonError(w, http.StatusForbidden, "This link is view-only")
			return
		}
		abs, _, err := a.resolve(sh.Path)
		if err != nil {
			fsError(w, err)
			return
		}
		st, err := os.Stat(abs)
		if err != nil {
			jsonError(w, http.StatusNotFound, "The shared item no longer exists")
			return
		}
		sc := &shareScope{a: a, sh: sh, isDir: st.IsDir(), base: realPath(abs), prefix: sh.Path}
		deny := func() { jsonError(w, http.StatusForbidden, "outside of the shared item") }

		// Query parameters.
		q := r.URL.Query()
		for _, k := range []string{"path", "dir"} {
			vals := q[k]
			for i, v := range vals {
				m, ok := sc.mapPath(v, true)
				if !ok {
					deny()
					return
				}
				vals[i] = m
			}
		}
		r2 := r.Clone(r.Context())
		r2.URL.RawQuery = q.Encode()

		// JSON body.
		if jsonBody {
			var body map[string]any
			if err := json.NewDecoder(io.LimitReader(r.Body, 4<<20)).Decode(&body); err != nil {
				jsonError(w, http.StatusBadRequest, err.Error())
				return
			}
			r.Body.Close()
			mapField := func(k string, allowRoot bool) bool {
				s, ok := body[k].(string)
				if !ok {
					return true
				}
				m, ok := sc.mapPath(s, allowRoot)
				body[k] = m
				return ok
			}
			// The shared item itself can't be renamed, moved or deleted through the link.
			if !mapField("dir", true) || !mapField("dest", true) || !mapField("path", false) {
				deny()
				return
			}
			if list, ok := body["paths"].([]any); ok {
				for i, x := range list {
					s, _ := x.(string)
					m, ok := sc.mapPath(s, false)
					if !ok {
						deny()
						return
					}
					list[i] = m
				}
			}
			if _, ok := body["permanent"]; ok {
				body["permanent"] = false // deletes through a link always go to the trash
			}
			b, _ := json.Marshal(body)
			r2.Body = io.NopCloser(bytes.NewReader(b))
			r2.ContentLength = int64(len(b))
		}

		if !jsonResp {
			next(w, r2)
			return
		}
		bw := &bufWriter{h: w.Header(), code: http.StatusOK}
		next(bw, r2)
		var v any
		if bw.code < 300 && json.Unmarshal(bw.buf.Bytes(), &v) == nil {
			b, _ := json.Marshal(sc.strip(v))
			bw.buf.Reset()
			bw.buf.Write(b)
		}
		w.Header().Del("Content-Length")
		w.WriteHeader(bw.code)
		_, _ = w.Write(bw.buf.Bytes())
	}
}

func (a *App) shareRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /s/{token}", a.handleSharePage)
	mux.HandleFunc("GET /api/s/{token}/meta", a.handleShareMeta)
	const p = "/api/s/{token}/"
	mux.HandleFunc("GET "+p+"list", a.shareOp(false, false, true, a.handleList))
	mux.HandleFunc("GET "+p+"info", a.shareOp(false, false, true, a.handleInfo))
	mux.HandleFunc("GET "+p+"raw", a.shareOp(false, false, false, a.handleRaw))
	mux.HandleFunc("GET "+p+"thumb", a.shareOp(false, false, false, a.handleThumb))
	mux.HandleFunc("GET "+p+"zip", a.shareOp(false, false, false, a.handleZip))
	mux.HandleFunc("POST "+p+"mkdir", a.shareOp(true, true, true, a.handleMkdir))
	mux.HandleFunc("POST "+p+"newfile", a.shareOp(true, true, true, a.handleNewFile))
	mux.HandleFunc("PUT "+p+"save", a.shareOp(true, false, true, a.handleSave))
	mux.HandleFunc("POST "+p+"upload", a.shareOp(true, false, true, a.handleUpload))
	mux.HandleFunc("POST "+p+"rename", a.shareOp(true, true, true, a.handleRename))
	mux.HandleFunc("POST "+p+"move", a.shareOp(true, true, true, a.handleMove))
	mux.HandleFunc("POST "+p+"delete", a.shareOp(true, true, true, a.handleDelete))
}
