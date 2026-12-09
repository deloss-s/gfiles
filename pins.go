package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
)

// Pinned folders are shown in the sidebar ("Starred folders") in a
// user-defined order. Stored as an ordered JSON list in .gfiles/pins.json.

func (a *App) pinsFile() string { return filepath.Join(a.metaDir, "pins.json") }

func (a *App) loadPins() {
	a.pins = nil
	b, err := os.ReadFile(a.pinsFile())
	if err != nil {
		return
	}
	_ = json.Unmarshal(b, &a.pins)
}

// savePins must be called with pinsMu held.
func (a *App) savePins() {
	if a.cfg.ReadOnly {
		return
	}
	if a.pins == nil {
		a.pins = []string{}
	}
	b, _ := json.MarshalIndent(a.pins, "", "  ")
	if err := os.WriteFile(a.pinsFile(), b, 0o644); err != nil {
		log.Printf("save pins: %v", err)
	}
}

func (a *App) isPinned(rel string) bool {
	a.pinsMu.Lock()
	defer a.pinsMu.Unlock()
	for _, p := range a.pins {
		if p == rel {
			return true
		}
	}
	return false
}

// movePins rewrites pins after a rename/move of oldRel.
func (a *App) movePins(oldRel, newRel string) {
	a.pinsMu.Lock()
	defer a.pinsMu.Unlock()
	changed := false
	for i, p := range a.pins {
		if p == oldRel || strings.HasPrefix(p, oldRel+"/") {
			a.pins[i] = newRel + strings.TrimPrefix(p, oldRel)
			changed = true
		}
	}
	if changed {
		a.savePins()
	}
}

// dropPins removes pins at or below rel (after delete).
func (a *App) dropPins(rel string) {
	a.pinsMu.Lock()
	defer a.pinsMu.Unlock()
	out := a.pins[:0]
	for _, p := range a.pins {
		if p != rel && !strings.HasPrefix(p, rel+"/") {
			out = append(out, p)
		}
	}
	if len(out) != len(a.pins) {
		a.pins = out
		a.savePins()
	}
}

type Pin struct {
	Path   string `json:"path"`
	Name   string `json:"name"`
	Exists bool   `json:"exists"`
}

func (a *App) handlePins(w http.ResponseWriter, r *http.Request) {
	a.pinsMu.Lock()
	list := append([]string(nil), a.pins...)
	a.pinsMu.Unlock()
	out := make([]Pin, 0, len(list))
	items := []Item{}
	for _, p := range list {
		pin := Pin{Path: p, Name: path.Base(p)}
		if abs, _, err := a.resolve(p); err == nil {
			if st, err := os.Stat(abs); err == nil && st.IsDir() {
				pin.Exists = true
			}
		}
		out = append(out, pin)
		if pin.Exists {
			if abs, _, err := a.resolve(p); err == nil {
				if fi, err := os.Stat(abs); err == nil {
					items = append(items, a.itemFromInfo(abs, fi))
				}
			}
		}
	}
	writeJSON(w, map[string]any{"pins": out, "items": items})
}

func (a *App) handlePin(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Paths  []string `json:"paths"`
		Pinned bool     `json:"pinned"`
	}
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	a.pinsMu.Lock()
	defer a.pinsMu.Unlock()
	for _, p := range req.Paths {
		rel := cleanRel(p)
		if rel == "/" || isMetaPath(rel) {
			continue
		}
		idx := -1
		for i, q := range a.pins {
			if q == rel {
				idx = i
			}
		}
		if req.Pinned && idx < 0 {
			abs, _, err := a.resolve(rel)
			if err != nil {
				continue
			}
			if st, err := os.Stat(abs); err != nil || !st.IsDir() {
				continue
			}
			a.pins = append(a.pins, rel)
		} else if !req.Pinned && idx >= 0 {
			a.pins = append(a.pins[:idx], a.pins[idx+1:]...)
		}
	}
	a.savePins()
	writeJSON(w, map[string]any{"ok": true})
}

// handlePinsOrder sets a new order; paths not in the list keep their relative
// order at the end, unknown paths are ignored.
func (a *App) handlePinsOrder(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Paths []string `json:"paths"`
	}
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	a.pinsMu.Lock()
	defer a.pinsMu.Unlock()
	have := map[string]bool{}
	for _, p := range a.pins {
		have[p] = true
	}
	used := map[string]bool{}
	var out []string
	for _, p := range req.Paths {
		p = cleanRel(p)
		if have[p] && !used[p] {
			out = append(out, p)
			used[p] = true
		}
	}
	for _, p := range a.pins {
		if !used[p] {
			out = append(out, p)
		}
	}
	a.pins = out
	a.savePins()
	writeJSON(w, map[string]any{"ok": true})
}
