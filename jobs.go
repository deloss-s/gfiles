package main

import (
	"context"
	"encoding/hex"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"sync/atomic"
	"time"
)

// Jobs are operations too long for one request (compress, extract, recursive
// permissions). They run in the background, at most maxJobs at a time, and are
// kept in memory only: the UI polls GET /api/jobs while something is running.

const (
	maxJobs     = 2
	jobsHistory = time.Hour // how long finished jobs stay listed
)

type Job struct {
	ID    string
	Kind  string // compress, extract, perms
	Name  string // what is being processed
	Dir   string // folder the result appears in
	Unit  string // what Done and Total count: bytes or items
	done  atomic.Int64
	total atomic.Int64

	mu           sync.Mutex // guards the fields below
	state        string     // queued, running, done, error, cancelled
	err          string
	needPassword bool
	skipped      int
	result       string
	path         string // source archive, to retry with a password
	here         bool
	finished     time.Time

	cancel context.CancelFunc
}

type JobView struct {
	ID           string `json:"id"`
	Kind         string `json:"kind"`
	Name         string `json:"name"`
	Dir          string `json:"dir"`
	Unit         string `json:"unit"`
	State        string `json:"state"`
	Done         int64  `json:"done"`
	Total        int64  `json:"total"`
	Error        string `json:"error,omitempty"`
	NeedPassword bool   `json:"needPassword,omitempty"`
	Skipped      int    `json:"skipped,omitempty"`
	Result       string `json:"result,omitempty"`
	Path         string `json:"path,omitempty"`
	Here         bool   `json:"here,omitempty"`
}

func (j *Job) view() JobView {
	j.mu.Lock()
	defer j.mu.Unlock()
	return JobView{ID: j.ID, Kind: j.Kind, Name: j.Name, Dir: j.Dir, Unit: j.Unit, State: j.state,
		Done: j.done.Load(), Total: j.total.Load(), Error: j.err, NeedPassword: j.needPassword,
		Skipped: j.skipped, Result: j.result, Path: j.path, Here: j.here}
}

func (j *Job) set(f func()) {
	j.mu.Lock()
	defer j.mu.Unlock()
	f()
}

type jobList struct {
	mu   sync.Mutex
	list []*Job
	slot chan struct{}
}

// startJob queues run and returns at once. A cancelled context means that the
// user pressed Cancel; run must then remove whatever it has half written.
func (a *App) startJob(j *Job, run func(context.Context) error) {
	ctx, cancel := context.WithCancel(context.Background())
	j.ID, j.cancel, j.state = hex.EncodeToString(randomBytes(8)), cancel, "queued"
	a.jobs.mu.Lock()
	kept := a.jobs.list[:0]
	for _, o := range a.jobs.list {
		o.mu.Lock()
		old := !o.finished.IsZero() && time.Since(o.finished) > jobsHistory
		o.mu.Unlock()
		if !old {
			kept = append(kept, o)
		}
	}
	a.jobs.list = append(kept, j)
	a.jobs.mu.Unlock()

	go func() {
		defer cancel()
		err := ctx.Err()
		select {
		case a.jobs.slot <- struct{}{}:
			j.set(func() { j.state = "running" })
			err = run(ctx)
			<-a.jobs.slot
		case <-ctx.Done():
			err = ctx.Err()
		}
		j.set(func() {
			j.finished = time.Now()
			switch {
			case err == nil: // finished, even if Cancel came a moment too late
				j.state = "done"
			case ctx.Err() != nil:
				j.state = "cancelled"
			default:
				j.state, j.err = "error", err.Error()
			}
		})
	}()
}

func (a *App) handleJobs(w http.ResponseWriter, r *http.Request) {
	a.jobs.mu.Lock()
	list := append([]*Job(nil), a.jobs.list...)
	a.jobs.mu.Unlock()
	out := make([]JobView, 0, len(list))
	for _, j := range list {
		out = append(out, j.view())
	}
	writeJSON(w, map[string]any{"jobs": out})
}

func (a *App) handleJobCancel(w http.ResponseWriter, r *http.Request) {
	var req struct {
		ID string `json:"id"`
	}
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	a.jobs.mu.Lock()
	defer a.jobs.mu.Unlock()
	for _, j := range a.jobs.list {
		if j.ID == req.ID {
			j.cancel()
		}
	}
	writeJSON(w, map[string]any{"ok": true})
}

// ---------- leftovers ----------

// Half-made results live next to the target (same file system, so the final
// rename is instant) under a name hidden in the UI. Each one is noted in
// .gfiles/jobs so that it is removed on the next start if the server died.

func (a *App) jobsDir() string { return filepath.Join(a.metaDir, "jobs") }

func (a *App) noteTemp(tmp string) (forget func(), err error) {
	if err := os.MkdirAll(a.jobsDir(), 0o755); err != nil {
		return nil, err
	}
	note := filepath.Join(a.jobsDir(), hex.EncodeToString(randomBytes(8)))
	if err := os.WriteFile(note, []byte(a.relOf(tmp)), 0o600); err != nil {
		return nil, err
	}
	return func() { os.Remove(note) }, nil
}

func (a *App) cleanJobTemps() {
	if a.cfg.ReadOnly {
		return
	}
	notes, _ := os.ReadDir(a.jobsDir())
	for _, n := range notes {
		note := filepath.Join(a.jobsDir(), n.Name())
		b, err := os.ReadFile(note)
		if err != nil {
			continue
		}
		// Only ever delete our own temporary names, inside the root.
		if abs, _, err := a.resolve(string(b)); err == nil && isTempName(filepath.Base(abs)) {
			os.RemoveAll(abs)
		}
		os.Remove(note)
	}
}
