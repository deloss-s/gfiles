package main

import (
	"container/heap"
	"fmt"
	"log"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

// The index is an in-memory tree of everything under the root. It gives exact
// recursive folder sizes, instant search and the "Recent" view. It is built
// by a full scan at startup (and periodically), and kept up to date by the
// write handlers through Refresh/Move.
//
// Folder sizes count a hard-linked file once, like `du --apparent-size`: a file
// with several names inside one folder tree adds its size to that tree once.
// Every folder keeps the set of such files below it (only files with more than
// one link, so plain trees cost nothing extra).

type node struct {
	name   string
	lower  string
	parent *node
	kids   map[string]*node // nil for files
	size   int64            // file size, or recursive total for folders
	mod    int64            // unix seconds
	nFiles int64            // folders: recursive number of files
	nDirs  int64            // folders: recursive number of sub-folders
	link   linkKey          // files with more than one hard link; zero otherwise
	links  map[linkKey]linkRef // folders: hard-linked files below, nil if none
}

// linkKey identifies a file on disk (device + inode).
type linkKey struct{ dev, ino uint64 }

// linkRef counts how many names of one hard-linked file a folder tree holds.
type linkRef struct {
	n    int64
	size int64
}

// eachLink calls fn for the hard-linked files a node brings to its parent.
func (n *node) eachLink(fn func(linkKey, linkRef)) {
	if n == nil {
		return
	}
	if n.isDir() {
		for k, r := range n.links {
			fn(k, r)
		}
	} else if n.link != (linkKey{}) {
		fn(n.link, linkRef{1, n.size})
	}
}

// account adds (sign=+1) or removes (sign=-1) child c's totals to folder a only,
// counting each hard-linked file once.
func account(a, c *node, sign int64) {
	size, files, dirs := c.contribution()
	c.eachLink(func(k linkKey, r linkRef) {
		cur := a.links[k]
		others := cur.n // names of this file in a outside c
		if sign < 0 {
			others -= r.n
		}
		if others > 0 {
			size -= r.size // a counts it already through another name
		}
		cur.n += sign * r.n
		cur.size = r.size
		if cur.n > 0 {
			if a.links == nil {
				a.links = map[linkKey]linkRef{}
			}
			a.links[k] = cur
		} else {
			delete(a.links, k)
		}
	})
	a.size += sign * size
	a.nFiles += sign * files
	a.nDirs += sign * dirs
}

// accountUp applies account to p and every ancestor of p. mu must be held.
func accountUp(p, c *node, sign int64) {
	for ; p != nil; p = p.parent {
		account(p, c, sign)
	}
}

func (n *node) isDir() bool { return n.kids != nil }

// contribution is what a node adds to its parent's totals.
func (n *node) contribution() (size, files, dirs int64) {
	if n == nil {
		return 0, 0, 0
	}
	if n.isDir() {
		return n.size, n.nFiles, n.nDirs + 1
	}
	return n.size, 1, 0
}

func (n *node) rel() string {
	if n.parent == nil {
		return "/"
	}
	var parts []string
	for p := n; p.parent != nil; p = p.parent {
		parts = append(parts, p.name)
	}
	for i, j := 0, len(parts)-1; i < j; i, j = i+1, j-1 {
		parts[i], parts[j] = parts[j], parts[i]
	}
	return "/" + strings.Join(parts, "/")
}

// IndexEntry is a snapshot of a node, safe to use after the lock is released.
type IndexEntry struct {
	Rel  string
	Name string
	Dir  bool
	Size int64
	Mod  int64
}

func (n *node) entry() IndexEntry {
	return IndexEntry{Rel: n.rel(), Name: n.name, Dir: n.isDir(), Size: n.size, Mod: n.mod}
}

func lowerName(s string) string {
	return strings.ReplaceAll(strings.ToLower(s), "ё", "е")
}

type Index struct {
	root     string
	interval time.Duration

	mu       sync.RWMutex
	tree     *node
	lastScan time.Time
	lastDur  time.Duration

	scanning atomic.Bool
	progress atomic.Int64
	sem      chan struct{}
}

func NewIndex(root string, interval time.Duration) *Index {
	return &Index{root: root, interval: interval, sem: make(chan struct{}, 16)}
}

// Run performs the initial scan and then rescans every interval.
func (ix *Index) Run() {
	for {
		ix.FullScan()
		if ix.interval <= 0 {
			return
		}
		time.Sleep(ix.interval)
	}
}

func (ix *Index) FullScan() {
	if !ix.scanning.CompareAndSwap(false, true) {
		return
	}
	defer ix.scanning.Store(false)
	ix.progress.Store(0)
	start := time.Now()
	fi, err := os.Stat(ix.root)
	if err != nil {
		log.Printf("index: %v", err)
		return
	}
	tree := ix.scanDir(ix.root, "", fi, true)
	ix.mu.Lock()
	ix.tree = tree
	ix.lastScan = time.Now()
	ix.lastDur = time.Since(start)
	ix.mu.Unlock()
	log.Printf("index: %d files, %d folders, %s in %s", tree.nFiles, tree.nDirs, fmtBytes(tree.size), ix.lastDur.Round(time.Millisecond))
}

func (ix *Index) Ready() bool {
	ix.mu.RLock()
	defer ix.mu.RUnlock()
	return ix.tree != nil
}

func newDirNode(name string, fi os.FileInfo) *node {
	return &node{name: name, lower: lowerName(name), kids: map[string]*node{}, mod: fi.ModTime().Unix()}
}

// scanDir reads a folder tree from disk. Sub-folders are scanned in parallel
// (bounded by ix.sem) which matters a lot on network storage.
func (ix *Index) scanDir(abs, name string, fi os.FileInfo, isRoot bool) *node {
	n := newDirNode(name, fi)
	entries, err := os.ReadDir(abs)
	if err != nil {
		return n
	}
	type sub struct {
		abs, name string
		fi        os.FileInfo
		res       *node
	}
	var subs []*sub
	for _, e := range entries {
		nm := e.Name()
		if (isRoot && nm == metaDirName) || strings.HasPrefix(nm, uploadTmpPrefix) {
			continue
		}
		info, err := e.Info()
		if err != nil {
			continue
		}
		ix.progress.Add(1)
		if e.IsDir() {
			subs = append(subs, &sub{abs: filepath.Join(abs, nm), name: nm, fi: info})
			continue
		}
		n.kids[nm] = &node{name: nm, lower: lowerName(nm), parent: n, size: info.Size(), mod: info.ModTime().Unix(), link: hardLink(info)}
	}
	var wg sync.WaitGroup
	for _, s := range subs {
		select {
		case ix.sem <- struct{}{}:
			wg.Add(1)
			go func(s *sub) {
				defer wg.Done()
				s.res = ix.scanDir(s.abs, s.name, s.fi, false)
				<-ix.sem
			}(s)
		default:
			s.res = ix.scanDir(s.abs, s.name, s.fi, false)
		}
	}
	wg.Wait()
	for _, s := range subs {
		s.res.parent = n
		n.kids[s.name] = s.res
	}
	for _, k := range n.kids {
		account(n, k, 1)
	}
	return n
}

// lookup must be called with mu held.
func (ix *Index) lookup(rel string) *node {
	n := ix.tree
	if n == nil {
		return nil
	}
	rel = strings.Trim(cleanRel(rel), "/")
	if rel == "" {
		return n
	}
	for _, seg := range strings.Split(rel, "/") {
		if n.kids == nil {
			return nil
		}
		n = n.kids[seg]
		if n == nil {
			return nil
		}
	}
	return n
}

// replace swaps parent's child `name` for nn (nil removes it). mu must be held.
func replace(parent *node, name string, nn *node) {
	if old := parent.kids[name]; old != nil {
		accountUp(parent, old, -1)
	}
	if nn == nil {
		delete(parent.kids, name)
		return
	}
	nn.parent = parent
	parent.kids[name] = nn
	accountUp(parent, nn, 1)
}

// Refresh re-reads one path (file or whole folder) from disk.
func (ix *Index) Refresh(rel string) {
	rel = cleanRel(rel)
	if rel == "/" || isMetaPath(rel) || !ix.Ready() {
		return
	}
	parentRel, name := path.Dir(rel), path.Base(rel)
	ix.mu.RLock()
	parent := ix.lookup(parentRel)
	ix.mu.RUnlock()
	if parent == nil || !parent.isDir() {
		// The parent folder itself is new (e.g. a folder upload): index it whole.
		ix.Refresh(parentRel)
		return
	}
	abs := filepath.Join(ix.root, filepath.FromSlash(rel))
	var nn *node
	if fi, err := os.Lstat(abs); err == nil {
		if fi.IsDir() {
			nn = ix.scanDir(abs, name, fi, false)
		} else {
			nn = &node{name: name, lower: lowerName(name), size: fi.Size(), mod: fi.ModTime().Unix(), link: hardLink(fi)}
		}
	}
	ix.mu.Lock()
	defer ix.mu.Unlock()
	parent = ix.lookup(parentRel)
	if parent == nil || !parent.isDir() {
		return
	}
	replace(parent, name, nn)
}

// Move re-attaches an indexed subtree after a rename/move without rescanning it.
func (ix *Index) Move(oldRel, newRel string) {
	oldRel, newRel = cleanRel(oldRel), cleanRel(newRel)
	ix.mu.Lock()
	n := ix.lookup(oldRel)
	np := ix.lookup(path.Dir(newRel))
	if n == nil || n.parent == nil || np == nil || !np.isDir() {
		ix.mu.Unlock()
		ix.Refresh(oldRel)
		ix.Refresh(newRel)
		return
	}
	replace(n.parent, n.name, nil)
	n.name = path.Base(newRel)
	n.lower = lowerName(n.name)
	replace(np, n.name, n)
	ix.mu.Unlock()
}

// SyncChildren fixes the direct children of a folder after it has been listed
// (catches changes made outside gfiles, e.g. over SMB). Runs in the background.
func (ix *Index) SyncChildren(rel string, entries []os.DirEntry) {
	ix.mu.RLock()
	n := ix.lookup(rel)
	if n == nil || !n.isDir() || ix.scanning.Load() {
		ix.mu.RUnlock()
		return
	}
	seen := make(map[string]bool, len(entries))
	var stale []string
	for _, e := range entries {
		nm := e.Name()
		if (rel == "/" && nm == metaDirName) || strings.HasPrefix(nm, uploadTmpPrefix) {
			continue
		}
		seen[nm] = true
		k := n.kids[nm]
		if k == nil || k.isDir() != e.IsDir() {
			stale = append(stale, nm)
			continue
		}
		if !k.isDir() {
			if info, err := e.Info(); err == nil && (info.Size() != k.size || info.ModTime().Unix() != k.mod) {
				stale = append(stale, nm)
			}
		}
	}
	for nm := range n.kids {
		if !seen[nm] {
			stale = append(stale, nm)
		}
	}
	ix.mu.RUnlock()
	if len(stale) == 0 {
		return
	}
	go func() {
		for _, nm := range stale {
			ix.Refresh(path.Join(cleanRel(rel), nm))
		}
	}()
}

// DirStats returns recursive totals for a folder, ok=false if unknown.
func (ix *Index) DirStats(rel string) (size, files, dirs int64, ok bool) {
	ix.mu.RLock()
	defer ix.mu.RUnlock()
	n := ix.lookup(rel)
	if n == nil || !n.isDir() {
		return 0, 0, 0, false
	}
	return n.size, n.nFiles, n.nDirs, true
}

type IndexStatus struct {
	Ready    bool      `json:"ready"`
	Scanning bool      `json:"scanning"`
	Progress int64     `json:"progress"`
	Size     int64     `json:"size"`
	Files    int64     `json:"files"`
	Dirs     int64     `json:"dirs"`
	LastScan time.Time `json:"lastScan"`
	Duration float64   `json:"duration"`
}

func (ix *Index) Status() IndexStatus {
	ix.mu.RLock()
	defer ix.mu.RUnlock()
	st := IndexStatus{Scanning: ix.scanning.Load(), Progress: ix.progress.Load(), LastScan: ix.lastScan, Duration: ix.lastDur.Seconds()}
	if ix.tree != nil {
		st.Ready, st.Size, st.Files, st.Dirs = true, ix.tree.size, ix.tree.nFiles, ix.tree.nDirs
	}
	return st
}

// ---------- search ----------

type SearchQuery struct {
	Terms   []string
	Types   map[string]bool // fileType() values, plus "folder"
	Ext     string
	In      string
	After   int64 // unix seconds; 0 = any
	MinSize int64
	MaxSize int64 // 0 = no limit
	Limit   int
}

type hit struct {
	n     *node
	score int
}

func (ix *Index) Search(q SearchQuery) (items []IndexEntry, total int) {
	ix.mu.RLock()
	defer ix.mu.RUnlock()
	start := ix.lookup(q.In)
	if start == nil || !start.isDir() {
		return nil, 0
	}
	joined := strings.Join(q.Terms, " ")
	var hits []hit
	var walk func(n *node)
	walk = func(n *node) {
		for _, k := range n.kids {
			if matches(k, &q) {
				total++
				if len(hits) < 20000 {
					hits = append(hits, hit{k, score(k.lower, joined)})
				}
			}
			if k.isDir() {
				walk(k)
			}
		}
	}
	walk(start)
	sort.Slice(hits, func(i, j int) bool {
		a, b := hits[i], hits[j]
		if a.score != b.score {
			return a.score < b.score
		}
		if a.n.isDir() != b.n.isDir() {
			return a.n.isDir()
		}
		if len(a.n.name) != len(b.n.name) {
			return len(a.n.name) < len(b.n.name)
		}
		return a.n.lower < b.n.lower
	})
	if len(hits) > q.Limit {
		hits = hits[:q.Limit]
	}
	items = make([]IndexEntry, len(hits))
	for i, h := range hits {
		items[i] = h.n.entry()
	}
	return items, total
}

func matches(n *node, q *SearchQuery) bool {
	for _, t := range q.Terms {
		if !strings.Contains(n.lower, t) {
			return false
		}
	}
	if len(q.Types) > 0 {
		t := "folder"
		if !n.isDir() {
			t = fileType(n.name)
		}
		if !q.Types[t] {
			return false
		}
	}
	if q.Ext != "" && (n.isDir() || strings.TrimPrefix(strings.ToLower(filepath.Ext(n.name)), ".") != q.Ext) {
		return false
	}
	if q.After > 0 && n.mod < q.After {
		return false
	}
	if q.MinSize > 0 && n.size < q.MinSize {
		return false
	}
	if q.MaxSize > 0 && n.size > q.MaxSize {
		return false
	}
	return true
}

// score ranks a name against the query: exact < prefix < word start < anywhere.
func score(name, q string) int {
	if q == "" {
		return 3
	}
	stem := strings.TrimSuffix(name, filepath.Ext(name))
	switch {
	case name == q || stem == q:
		return 0
	case strings.HasPrefix(name, q):
		return 1
	}
	i := strings.Index(name, q)
	if i > 0 && strings.ContainsRune(" _-.()[]", rune(name[i-1])) {
		return 2
	}
	return 3
}

// ---------- recent ----------

type modHeap []*node

func (h modHeap) Len() int           { return len(h) }
func (h modHeap) Less(i, j int) bool { return h[i].mod < h[j].mod }
func (h modHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }
func (h *modHeap) Push(x any)        { *h = append(*h, x.(*node)) }
func (h *modHeap) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

func (ix *Index) Recent(limit int) []IndexEntry {
	ix.mu.RLock()
	defer ix.mu.RUnlock()
	if ix.tree == nil {
		return nil
	}
	h := &modHeap{}
	var walk func(n *node)
	walk = func(n *node) {
		for _, k := range n.kids {
			if k.isDir() {
				walk(k)
				continue
			}
			if h.Len() < limit {
				heap.Push(h, k)
			} else if k.mod > (*h)[0].mod {
				(*h)[0] = k
				heap.Fix(h, 0)
			}
		}
	}
	walk(ix.tree)
	out := make([]IndexEntry, h.Len())
	for i := len(out) - 1; i >= 0; i-- {
		out[i] = heap.Pop(h).(*node).entry()
	}
	return out
}

// ---------- helpers ----------

var typeByExt = map[string]string{}

func init() {
	groups := map[string]string{
		"image":   "jpg jpeg png gif webp bmp svg ico avif heic heif tif tiff jfif raw cr2 nef arw dng",
		"video":   "mp4 webm mkv mov avi m4v ogv 3gp wmv flv mpg mpeg ts m2ts",
		"audio":   "mp3 wav ogg oga flac m4a aac opus wma aiff",
		"pdf":     "pdf",
		"doc":     "doc docx odt rtf pages epub fb2 djvu txt md markdown log rst tex adoc org srt vtt nfo",
		"sheet":   "xls xlsx ods csv tsv numbers",
		"slides":  "ppt pptx odp key",
		"archive": "zip rar 7z tar gz tgz bz2 xz zst iso dmg jar apk deb rpm",
		"code":    "js mjs cjs tsx jsx vue svelte go rs py rb php java kt kts swift c h cc cpp hpp cs m mm sh bash zsh fish ps1 bat cmd sql graphql gql proto lua pl r dart scala clj ex exs erl hs elm nim zig tf hcl gradle mk cmake json jsonc json5 yaml yml toml ini cfg conf env properties xml html htm css scss sass less lock dockerfile service nginx",
	}
	for t, exts := range groups {
		for _, e := range strings.Fields(exts) {
			typeByExt[e] = t
		}
	}
}

func fileType(name string) string {
	if t, ok := typeByExt[strings.TrimPrefix(strings.ToLower(filepath.Ext(name)), ".")]; ok {
		return t
	}
	return "other"
}

func fmtBytes(n int64) string {
	units := []string{"B", "KB", "MB", "GB", "TB", "PB"}
	f := float64(n)
	i := 0
	for f >= 1024 && i < len(units)-1 {
		f /= 1024
		i++
	}
	return fmt.Sprintf("%.1f %s", f, units[i])
}
