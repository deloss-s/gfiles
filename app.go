package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const metaDirName = ".gfiles"

var (
	errForbidden = errors.New("path is not accessible")
	errBadName   = errors.New("invalid name")
)

type App struct {
	cfg      *Config
	metaDir  string
	trashDir string
	thumbDir string

	idx *Index

	pinsMu sync.Mutex
	pins   []string

	stickyMu sync.Mutex
	sticky   map[string]bool

	jobs jobList

	sharesMu sync.Mutex
	shares   []*Share
}

type Item struct {
	Name    string    `json:"name"`
	Path    string    `json:"path"`
	IsDir   bool      `json:"isDir"`
	Size    int64     `json:"size"`
	ModTime time.Time `json:"modTime"`
	Pinned  bool      `json:"pinned,omitempty"` // starred (sidebar)
	Sticky  bool      `json:"sticky,omitempty"` // pinned to the top of its folder
	Shared  bool      `json:"shared,omitempty"`
}

func NewApp(cfg *Config) (*App, error) {
	a := &App{cfg: cfg, metaDir: filepath.Join(cfg.Root, metaDirName)}
	a.trashDir = filepath.Join(a.metaDir, "trash")
	a.thumbDir = filepath.Join(a.metaDir, "thumbs")
	if !cfg.ReadOnly {
		for _, d := range []string{a.trashDir, a.thumbDir} {
			if err := os.MkdirAll(d, 0o755); err != nil {
				return nil, fmt.Errorf("create %s: %w", d, err)
			}
		}
	}
	a.loadPins()
	a.loadSticky()
	a.jobs.slot = make(chan struct{}, maxJobs)
	a.cleanJobTemps()
	a.loadShares()
	a.idx = NewIndex(cfg.Root, cfg.IndexInterval)
	return a, nil
}

func (a *App) routes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/login", a.handleLogin)
	mux.HandleFunc("POST /api/logout", a.handleLogout)
	mux.HandleFunc("GET /api/me", a.handleMe)

	mux.HandleFunc("GET /api/usage", a.requireAuth(a.handleUsage))
	mux.HandleFunc("GET /api/list", a.requireAuth(a.handleList))
	mux.HandleFunc("GET /api/info", a.requireAuth(a.handleInfo))
	mux.HandleFunc("GET /api/raw", a.requireAuth(a.handleRaw))
	mux.HandleFunc("GET /api/thumb", a.requireAuth(a.handleThumb))
	mux.HandleFunc("GET /api/zip", a.requireAuth(a.handleZip))
	mux.HandleFunc("GET /api/search", a.requireAuth(a.handleSearch))
	mux.HandleFunc("GET /api/recent", a.requireAuth(a.handleRecent))
	mux.HandleFunc("GET /api/pins", a.requireAuth(a.handlePins))
	mux.HandleFunc("GET /api/jobs", a.requireAuth(a.handleJobs))
	mux.HandleFunc("GET /api/perms", a.requireAuth(a.handlePerms))
	mux.HandleFunc("GET /api/trash", a.requireAuth(a.handleTrashList))

	mux.HandleFunc("POST /api/mkdir", a.requireWrite(a.handleMkdir))
	mux.HandleFunc("POST /api/newfile", a.requireWrite(a.handleNewFile))
	mux.HandleFunc("PUT /api/save", a.requireWrite(a.handleSave))
	mux.HandleFunc("POST /api/upload", a.requireWrite(a.handleUpload))
	mux.HandleFunc("POST /api/rename", a.requireWrite(a.handleRename))
	mux.HandleFunc("POST /api/move", a.requireWrite(a.handleMove))
	mux.HandleFunc("POST /api/delete", a.requireWrite(a.handleDelete))
	mux.HandleFunc("POST /api/pin", a.requireWrite(a.handlePin))
	mux.HandleFunc("POST /api/sticky", a.requireWrite(a.handleSticky))
	mux.HandleFunc("POST /api/pins/order", a.requireWrite(a.handlePinsOrder))
	mux.HandleFunc("POST /api/archive/create", a.requireWrite(a.handleCompress))
	mux.HandleFunc("POST /api/archive/extract", a.requireWrite(a.handleExtract))
	mux.HandleFunc("POST /api/jobs/cancel", a.requireWrite(a.handleJobCancel))
	mux.HandleFunc("POST /api/perms", a.requireWrite(a.handlePermsSet))
	mux.HandleFunc("POST /api/trash/restore", a.requireWrite(a.handleTrashRestore))
	mux.HandleFunc("POST /api/trash/delete", a.requireWrite(a.handleTrashDelete))
	mux.HandleFunc("POST /api/trash/empty", a.requireWrite(a.handleTrashEmpty))

	mux.HandleFunc("GET /api/shares", a.requireAuth(a.handleShares))
	mux.HandleFunc("POST /api/shares", a.requireWrite(a.handleShareCreate))
	mux.HandleFunc("POST /api/shares/update", a.requireWrite(a.handleShareUpdate))
	mux.HandleFunc("POST /api/shares/delete", a.requireWrite(a.handleShareDelete))
	a.shareRoutes(mux)
	a.officeRoutes(mux)
}

// ---------- path helpers ----------

// cleanRel normalises an API path to "/a/b" form.
func cleanRel(p string) string {
	return path.Clean("/" + strings.ReplaceAll(p, "\\", "/"))
}

func isMetaPath(rel string) bool {
	return rel == "/"+metaDirName || strings.HasPrefix(rel, "/"+metaDirName+"/")
}

func within(root, p string) bool {
	return p == root || strings.HasPrefix(p, root+string(os.PathSeparator))
}

// resolve maps an API path to an absolute filesystem path inside the root.
// Symlinks that would escape the root are rejected.
func (a *App) resolve(p string) (abs, rel string, err error) {
	rel = cleanRel(p)
	if isMetaPath(rel) {
		return "", "", errForbidden
	}
	abs = filepath.Join(a.cfg.Root, filepath.FromSlash(rel))
	if !within(a.cfg.Root, abs) {
		return "", "", errForbidden
	}
	// Walk up to the deepest existing ancestor and make sure that after
	// resolving symlinks it still lives inside the root.
	probe := abs
	for {
		real, e := filepath.EvalSymlinks(probe)
		if e == nil {
			if !within(a.cfg.Root, real) {
				return "", "", errForbidden
			}
			break
		}
		parent := filepath.Dir(probe)
		if parent == probe {
			break
		}
		probe = parent
	}
	return abs, rel, nil
}

func (a *App) relOf(abs string) string {
	r, err := filepath.Rel(a.cfg.Root, abs)
	if err != nil || r == "." {
		return "/"
	}
	return "/" + filepath.ToSlash(r)
}

func validName(name string) bool {
	if name == "" || name == "." || name == ".." || len(name) > 255 {
		return false
	}
	if strings.ContainsAny(name, "/\\\x00") {
		return false
	}
	return true
}

// uniquePath returns abs if free, otherwise "name (1).ext", "name (2).ext", ...
func uniquePath(abs string) string {
	if _, err := os.Lstat(abs); errors.Is(err, fs.ErrNotExist) {
		return abs
	}
	dir, base := filepath.Split(abs)
	ext := filepath.Ext(base)
	stem := strings.TrimSuffix(base, ext)
	if ext == base { // dotfile like ".env"
		stem, ext = base, ""
	}
	for i := 1; ; i++ {
		cand := filepath.Join(dir, fmt.Sprintf("%s (%d)%s", stem, i, ext))
		if _, err := os.Lstat(cand); errors.Is(err, fs.ErrNotExist) {
			return cand
		}
	}
}

func (a *App) itemFromInfo(abs string, fi fs.FileInfo) Item {
	rel := a.relOf(abs)
	it := Item{Name: fi.Name(), Path: rel, IsDir: fi.IsDir(), Size: fi.Size(), ModTime: fi.ModTime()}
	// Follow symlinks for type/size information.
	if fi.Mode()&fs.ModeSymlink != 0 {
		if st, err := os.Stat(abs); err == nil {
			it.IsDir, it.Size, it.ModTime = st.IsDir(), st.Size(), st.ModTime()
		}
	}
	if it.IsDir {
		it.Size = -1 // unknown until the index is ready
		if size, _, _, ok := a.idx.DirStats(rel); ok {
			it.Size = size
		}
		it.Pinned = a.isPinned(rel)
	}
	it.Sticky = a.isSticky(rel)
	it.Shared = a.isShared(rel)
	return it
}

// ---------- json helpers ----------

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	_ = json.NewEncoder(w).Encode(v)
}

func jsonError(w http.ResponseWriter, code int, msg string) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": msg})
}

func fsError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, errForbidden):
		jsonError(w, http.StatusForbidden, err.Error())
	case errors.Is(err, errBadName):
		jsonError(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, fs.ErrNotExist):
		jsonError(w, http.StatusNotFound, "not found")
	case errors.Is(err, fs.ErrExist):
		jsonError(w, http.StatusConflict, "an item with this name already exists")
	case errors.Is(err, fs.ErrPermission):
		jsonError(w, http.StatusForbidden, "permission denied")
	default:
		jsonError(w, http.StatusInternalServerError, err.Error())
	}
}

func readJSON(r *http.Request, v any) error {
	defer r.Body.Close()
	return json.NewDecoder(io.LimitReader(r.Body, 4<<20)).Decode(v)
}
