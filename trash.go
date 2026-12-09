package main

import (
	"encoding/hex"
	"encoding/json"
	"errors"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
	"syscall"
	"time"
)

type TrashEntry struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	OrigPath  string    `json:"origPath"`
	IsDir     bool      `json:"isDir"`
	Size      int64     `json:"size"`
	ModTime   time.Time `json:"modTime"`
	DeletedAt time.Time `json:"deletedAt"`
}

func (a *App) trashItem(abs, rel string) (string, error) {
	fi, err := os.Lstat(abs)
	if err != nil {
		return "", err
	}
	id := time.Now().UTC().Format("20060102T150405") + "-" + hex.EncodeToString(randomBytes(4))
	box := filepath.Join(a.trashDir, id)
	if err := os.MkdirAll(box, 0o755); err != nil {
		return "", err
	}
	if err := os.Rename(abs, filepath.Join(box, fi.Name())); err != nil {
		os.Remove(box)
		var le *os.LinkError
		if errors.As(err, &le) && errors.Is(le.Err, syscall.EXDEV) {
			return "", errors.New("item is on another filesystem; delete it permanently instead")
		}
		return "", err
	}
	e := TrashEntry{ID: id, Name: fi.Name(), OrigPath: rel, IsDir: fi.IsDir(), Size: fi.Size(), ModTime: fi.ModTime(), DeletedAt: time.Now()}
	if e.IsDir {
		e.Size = 0
	}
	b, _ := json.Marshal(e)
	if err := os.WriteFile(box+".json", b, 0o644); err != nil {
		return "", err
	}
	return id, nil
}

func (a *App) trashEntries() []TrashEntry {
	list := []TrashEntry{}
	files, _ := os.ReadDir(a.trashDir)
	for _, f := range files {
		if !strings.HasSuffix(f.Name(), ".json") {
			continue
		}
		b, err := os.ReadFile(filepath.Join(a.trashDir, f.Name()))
		if err != nil {
			continue
		}
		var e TrashEntry
		if json.Unmarshal(b, &e) == nil && validTrashID(e.ID) {
			list = append(list, e)
		}
	}
	sort.Slice(list, func(i, j int) bool { return list[i].DeletedAt.After(list[j].DeletedAt) })
	return list
}

func validTrashID(id string) bool {
	if id == "" || len(id) > 64 {
		return false
	}
	for _, c := range id {
		if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c == '-') {
			return false
		}
	}
	return true
}

func (a *App) purgeTrash(id string) error {
	if !validTrashID(id) {
		return errBadName
	}
	if err := os.RemoveAll(filepath.Join(a.trashDir, id)); err != nil {
		return err
	}
	return os.Remove(filepath.Join(a.trashDir, id+".json"))
}

func (a *App) trashJanitor() {
	if a.cfg.ReadOnly || a.cfg.TrashTTL <= 0 {
		return
	}
	for {
		cutoff := time.Now().Add(-a.cfg.TrashTTL)
		for _, e := range a.trashEntries() {
			if e.DeletedAt.Before(cutoff) {
				if err := a.purgeTrash(e.ID); err != nil {
					log.Printf("trash purge %s: %v", e.ID, err)
				}
			}
		}
		time.Sleep(6 * time.Hour)
	}
}

func (a *App) handleTrashList(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, map[string]any{"items": a.trashEntries(), "ttlDays": int(a.cfg.TrashTTL.Hours() / 24)})
}

func readIDs(r *http.Request) ([]string, error) {
	var req struct {
		IDs []string `json:"ids"`
	}
	err := readJSON(r, &req)
	return req.IDs, err
}

func (a *App) handleTrashRestore(w http.ResponseWriter, r *http.Request) {
	ids, err := readIDs(r)
	if err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	restored := []string{}
	var errs []string
	for _, id := range ids {
		if !validTrashID(id) {
			continue
		}
		b, err := os.ReadFile(filepath.Join(a.trashDir, id+".json"))
		if err != nil {
			errs = append(errs, id+": not found")
			continue
		}
		var e TrashEntry
		if err := json.Unmarshal(b, &e); err != nil {
			errs = append(errs, id+": corrupted trash entry")
			continue
		}
		dstAbs, _, err := a.resolve(e.OrigPath)
		if err != nil {
			errs = append(errs, e.Name+": "+err.Error())
			continue
		}
		if err := os.MkdirAll(filepath.Dir(dstAbs), 0o755); err != nil {
			errs = append(errs, e.Name+": "+err.Error())
			continue
		}
		dstAbs = uniquePath(dstAbs)
		if err := os.Rename(filepath.Join(a.trashDir, id, e.Name), dstAbs); err != nil {
			errs = append(errs, e.Name+": "+err.Error())
			continue
		}
		os.Remove(filepath.Join(a.trashDir, id))
		os.Remove(filepath.Join(a.trashDir, id+".json"))
		restored = append(restored, a.relOf(dstAbs))
	}
	writeJSON(w, map[string]any{"restored": restored, "errors": errs})
}

func (a *App) handleTrashDelete(w http.ResponseWriter, r *http.Request) {
	ids, err := readIDs(r)
	if err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	var errs []string
	for _, id := range ids {
		if err := a.purgeTrash(id); err != nil && !errors.Is(err, fs.ErrNotExist) {
			errs = append(errs, id+": "+err.Error())
		}
	}
	writeJSON(w, map[string]any{"errors": errs})
}

func (a *App) handleTrashEmpty(w http.ResponseWriter, r *http.Request) {
	var errs []string
	for _, e := range a.trashEntries() {
		if err := a.purgeTrash(e.ID); err != nil {
			errs = append(errs, e.Name+": "+err.Error())
		}
	}
	writeJSON(w, map[string]any{"errors": errs})
}

// ---------- stars ----------

func (a *App) starsFile() string { return filepath.Join(a.metaDir, "stars.json") }

func (a *App) loadStars() {
	a.stars = map[string]bool{}
	b, err := os.ReadFile(a.starsFile())
	if err != nil {
		return
	}
	var list []string
	if json.Unmarshal(b, &list) == nil {
		for _, p := range list {
			a.stars[p] = true
		}
	}
}

// saveStars must be called with starsMu held.
func (a *App) saveStars() {
	if a.cfg.ReadOnly {
		return
	}
	list := make([]string, 0, len(a.stars))
	for p := range a.stars {
		list = append(list, p)
	}
	sort.Strings(list)
	b, _ := json.MarshalIndent(list, "", "  ")
	if err := os.WriteFile(a.starsFile(), b, 0o644); err != nil {
		log.Printf("save stars: %v", err)
	}
}

func (a *App) isStarred(rel string) bool {
	a.starsMu.Lock()
	defer a.starsMu.Unlock()
	return a.stars[rel]
}

func (a *App) moveStars(oldRel, newRel string) {
	a.starsMu.Lock()
	defer a.starsMu.Unlock()
	changed := false
	for p := range a.stars {
		if p == oldRel || strings.HasPrefix(p, oldRel+"/") {
			delete(a.stars, p)
			a.stars[newRel+strings.TrimPrefix(p, oldRel)] = true
			changed = true
		}
	}
	if changed {
		a.saveStars()
	}
}

func (a *App) dropStars(rel string) {
	a.starsMu.Lock()
	defer a.starsMu.Unlock()
	changed := false
	for p := range a.stars {
		if p == rel || strings.HasPrefix(p, rel+"/") {
			delete(a.stars, p)
			changed = true
		}
	}
	if changed {
		a.saveStars()
	}
}

func (a *App) handleStar(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Paths   []string `json:"paths"`
		Starred bool     `json:"starred"`
	}
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	a.starsMu.Lock()
	for _, p := range req.Paths {
		rel := cleanRel(p)
		if rel == "/" || isMetaPath(rel) {
			continue
		}
		if req.Starred {
			a.stars[rel] = true
		} else {
			delete(a.stars, rel)
		}
	}
	a.saveStars()
	a.starsMu.Unlock()
	writeJSON(w, map[string]any{"ok": true})
}

func (a *App) handleStarred(w http.ResponseWriter, r *http.Request) {
	a.starsMu.Lock()
	paths := make([]string, 0, len(a.stars))
	for p := range a.stars {
		paths = append(paths, p)
	}
	a.starsMu.Unlock()
	items := []Item{}
	var stale []string
	for _, p := range paths {
		abs, _, err := a.resolve(p)
		if err != nil {
			continue
		}
		fi, err := os.Lstat(abs)
		if err != nil {
			stale = append(stale, p)
			continue
		}
		items = append(items, a.itemFromInfo(abs, fi))
	}
	if len(stale) > 0 && !a.cfg.ReadOnly {
		a.starsMu.Lock()
		for _, p := range stale {
			delete(a.stars, p)
		}
		a.saveStars()
		a.starsMu.Unlock()
	}
	sort.Slice(items, func(i, j int) bool {
		if items[i].IsDir != items[j].IsDir {
			return items[i].IsDir
		}
		return strings.ToLower(path.Base(items[i].Name)) < strings.ToLower(path.Base(items[j].Name))
	})
	writeJSON(w, map[string]any{"items": items})
}
