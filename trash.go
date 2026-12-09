package main

import (
	"encoding/hex"
	"encoding/json"
	"errors"
	"io/fs"
	"log"
	"net/http"
	"os"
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
		a.idx.Refresh(a.relOf(dstAbs))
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
