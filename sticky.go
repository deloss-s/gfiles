package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

// Sticky items ("Pin" in the UI) stay above everything else inside their own
// folder whatever the sorting is. Files and folders alike; stored as a JSON list
// of paths in .gfiles/sticky.json. Not to be confused with pins.go, which keeps
// the starred folders of the sidebar.

func (a *App) stickyFile() string { return filepath.Join(a.metaDir, "sticky.json") }

func (a *App) loadSticky() {
	a.sticky = map[string]bool{}
	b, err := os.ReadFile(a.stickyFile())
	if err != nil {
		return
	}
	var list []string
	if err := json.Unmarshal(b, &list); err != nil {
		log.Printf("read sticky: %v", err)
		return
	}
	for _, p := range list {
		a.sticky[p] = true
	}
}

// saveSticky must be called with stickyMu held.
func (a *App) saveSticky() {
	if a.cfg.ReadOnly {
		return
	}
	list := make([]string, 0, len(a.sticky))
	for p := range a.sticky {
		list = append(list, p)
	}
	sort.Strings(list)
	b, _ := json.MarshalIndent(list, "", "  ")
	if err := os.WriteFile(a.stickyFile(), b, 0o644); err != nil {
		log.Printf("save sticky: %v", err)
	}
}

func (a *App) isSticky(rel string) bool {
	a.stickyMu.Lock()
	defer a.stickyMu.Unlock()
	return a.sticky[rel]
}

// moveSticky rewrites paths after a rename/move of oldRel.
func (a *App) moveSticky(oldRel, newRel string) {
	a.stickyMu.Lock()
	defer a.stickyMu.Unlock()
	var moved []string
	for p := range a.sticky {
		if p == oldRel || strings.HasPrefix(p, oldRel+"/") {
			moved = append(moved, p)
		}
	}
	if len(moved) == 0 {
		return
	}
	for _, p := range moved {
		delete(a.sticky, p)
	}
	for _, p := range moved {
		a.sticky[newRel+strings.TrimPrefix(p, oldRel)] = true
	}
	a.saveSticky()
}

// dropSticky forgets paths at or below rel (after delete).
func (a *App) dropSticky(rel string) {
	a.stickyMu.Lock()
	defer a.stickyMu.Unlock()
	n := len(a.sticky)
	for p := range a.sticky {
		if p == rel || strings.HasPrefix(p, rel+"/") {
			delete(a.sticky, p)
		}
	}
	if len(a.sticky) != n {
		a.saveSticky()
	}
}

func (a *App) handleSticky(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Paths  []string `json:"paths"`
		Sticky bool     `json:"sticky"`
	}
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	a.stickyMu.Lock()
	defer a.stickyMu.Unlock()
	for _, p := range req.Paths {
		abs, rel, err := a.resolve(p)
		if err != nil || rel == "/" {
			continue
		}
		if !req.Sticky {
			delete(a.sticky, rel)
		} else if _, err := os.Stat(abs); err == nil {
			a.sticky[rel] = true
		}
	}
	a.saveSticky()
	writeJSON(w, map[string]any{"ok": true})
}
