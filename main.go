package main

import (
	"crypto/rand"
	"embed"
	"encoding/hex"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

//go:embed web
var webFS embed.FS

// The app version lives only in the VERSION file; the commit is set by the
// image build (-X main.commit=...) and is empty in local builds.
//
//go:embed VERSION
var versionFile string
var commit string

func appVersion() string {
	v := strings.TrimSpace(versionFile)
	if commit != "" {
		v += " (" + commit + ")"
	}
	return v
}

type Config struct {
	Root     string
	Addr     string
	User     string
	Password string
	Secret   []byte
	NoAuth   bool
	ReadOnly bool
	TrashTTL time.Duration
	// Name shown for the storage in the sidebar.
	Name string
	// How often to fully rescan the tree (0 = only at startup).
	IndexInterval time.Duration
	// Base URL used in share links, e.g. https://files.example.com
	// (empty = the address the browser is using).
	PublicURL string
	// ONLYOFFICE Docs: its public address and JWT secret (empty URL = off), and
	// optionally the address ONLYOFFICE uses to reach GFiles (default PublicURL).
	OfficeURL       string
	OfficeSecret    string
	OfficeGFilesURL string
}

func env(key, def string) string {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		return v
	}
	return def
}

func envBool(key string) bool {
	switch strings.ToLower(os.Getenv(key)) {
	case "1", "true", "yes", "on":
		return true
	}
	return false
}

func loadConfig() *Config {
	c := &Config{
		Root:     env("GFILES_ROOT", "/data"),
		Addr:     env("GFILES_ADDR", ":13000"),
		User:     env("GFILES_USER", "admin"),
		Password: os.Getenv("GFILES_PASSWORD"),
		NoAuth:   envBool("GFILES_NOAUTH"),
		ReadOnly: envBool("GFILES_READONLY"),
		TrashTTL: 30 * 24 * time.Hour,
		Name:     os.Getenv("GFILES_NAME"),
		PublicURL: strings.TrimRight(strings.TrimSpace(os.Getenv("GFILES_PUBLIC_URL")), "/"),

		OfficeURL:       strings.TrimRight(strings.TrimSpace(os.Getenv("GFILES_ONLYOFFICE_URL")), "/"),
		OfficeSecret:    os.Getenv("GFILES_ONLYOFFICE_SECRET"),
		OfficeGFilesURL: strings.TrimRight(strings.TrimSpace(os.Getenv("GFILES_ONLYOFFICE_GFILES_URL")), "/"),

		IndexInterval: 24 * time.Hour,
	}
	if c.OfficeURL != "" && c.OfficeSecret == "" {
		log.Printf("ONLYOFFICE is off: GFILES_ONLYOFFICE_URL is set but GFILES_ONLYOFFICE_SECRET is empty")
		c.OfficeURL = ""
	}
	if d, err := time.ParseDuration(os.Getenv("GFILES_INDEX_INTERVAL")); err == nil {
		c.IndexInterval = d
	}
	if d, err := time.ParseDuration(os.Getenv("GFILES_TRASH_TTL")); err == nil {
		c.TrashTTL = d
	}
	abs, err := filepath.Abs(c.Root)
	if err != nil {
		log.Fatalf("bad GFILES_ROOT: %v", err)
	}
	if real, err := filepath.EvalSymlinks(abs); err == nil {
		abs = real
	}
	c.Root = abs
	if c.Name == "" {
		c.Name = filepath.Base(c.Root)
	}
	if st, err := os.Stat(c.Root); err != nil || !st.IsDir() {
		log.Fatalf("GFILES_ROOT %q is not a directory", c.Root)
	}
	if s := os.Getenv("GFILES_SECRET"); s != "" {
		c.Secret = []byte(s)
	} else {
		c.Secret = randomBytes(32)
	}
	if !c.NoAuth && c.Password == "" {
		c.Password = hex.EncodeToString(randomBytes(8))
		log.Printf("GFILES_PASSWORD is not set, generated one-time password for %q: %s", c.User, c.Password)
	}
	return c
}

func randomBytes(n int) []byte {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return b
}

func main() {
	cfg := loadConfig()
	app, err := NewApp(cfg)
	if err != nil {
		log.Fatal(err)
	}
	go app.trashJanitor()
	go app.idx.Run()

	static, _ := fs.Sub(webFS, "web")
	mux := http.NewServeMux()
	app.routes(mux)
	fileServer := http.FileServer(http.FS(static))
	mux.Handle("GET /", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Assets are tiny and embedded without mtimes: always revalidate so a
		// redeploy is picked up immediately.
		w.Header().Set("Cache-Control", "no-cache")
		fileServer.ServeHTTP(w, r)
	}))

	srv := &http.Server{
		Addr:              cfg.Addr,
		Handler:           logRequests(securityHeaders(mux)),
		ReadHeaderTimeout: 20 * time.Second,
	}
	log.Printf("gfiles: serving %s on %s (auth=%v, readonly=%v)", cfg.Root, cfg.Addr, !cfg.NoAuth, cfg.ReadOnly)
	log.Fatal(srv.ListenAndServe())
}

func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "same-origin")
		h.Set("X-Frame-Options", "SAMEORIGIN")
		next.ServeHTTP(w, r)
	})
}

type statusWriter struct {
	http.ResponseWriter
	status int
}

func (s *statusWriter) WriteHeader(code int) {
	s.status = code
	s.ResponseWriter.WriteHeader(code)
}

func (s *statusWriter) Flush() {
	if f, ok := s.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}

func logRequests(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		sw := &statusWriter{ResponseWriter: w, status: 200}
		next.ServeHTTP(sw, r)
		if strings.HasPrefix(r.URL.Path, "/api/") && r.URL.Path != "/api/thumb" {
			log.Printf("%s %s %d %s", r.Method, r.URL.Path, sw.status, time.Since(start).Round(time.Millisecond))
		}
	})
}
