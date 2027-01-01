package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"net/http"
	"strconv"
	"strings"
	"time"
)

const (
	sessionCookie = "gfiles_session"
	sessionTTL    = 30 * 24 * time.Hour
)

func (a *App) sign(payload string) string {
	m := hmac.New(sha256.New, a.cfg.Secret)
	m.Write([]byte(payload))
	return base64.RawURLEncoding.EncodeToString(m.Sum(nil))
}

func (a *App) newSession(user string) string {
	payload := base64.RawURLEncoding.EncodeToString([]byte(user)) + "." +
		strconv.FormatInt(time.Now().Add(sessionTTL).Unix(), 10)
	return payload + "." + a.sign(payload)
}

// sessionUser returns the user name of a valid session, or "".
func (a *App) sessionUser(r *http.Request) string {
	if a.cfg.NoAuth {
		return a.cfg.User
	}
	c, err := r.Cookie(sessionCookie)
	if err != nil {
		return ""
	}
	parts := strings.Split(c.Value, ".")
	if len(parts) != 3 {
		return ""
	}
	payload := parts[0] + "." + parts[1]
	if !hmac.Equal([]byte(a.sign(payload)), []byte(parts[2])) {
		return ""
	}
	exp, err := strconv.ParseInt(parts[1], 10, 64)
	if err != nil || time.Now().Unix() > exp {
		return ""
	}
	u, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil || string(u) != a.cfg.User {
		return ""
	}
	return string(u)
}

func (a *App) requireAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if a.sessionUser(r) == "" {
			jsonError(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		// Basic CSRF guard: state-changing requests must come from our own JS.
		if r.Method != http.MethodGet && r.Method != http.MethodHead && r.Header.Get("X-Requested-With") != "gfiles" {
			jsonError(w, http.StatusForbidden, "missing X-Requested-With header")
			return
		}
		next(w, r)
	}
}

func (a *App) requireWrite(next http.HandlerFunc) http.HandlerFunc {
	return a.requireAuth(func(w http.ResponseWriter, r *http.Request) {
		if a.cfg.ReadOnly {
			jsonError(w, http.StatusForbidden, "server is in read-only mode")
			return
		}
		next(w, r)
	})
}

func (a *App) handleLogin(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := readJSON(r, &req); err != nil {
		jsonError(w, http.StatusBadRequest, err.Error())
		return
	}
	userOK := subtle.ConstantTimeCompare([]byte(req.Username), []byte(a.cfg.User)) == 1
	passOK := subtle.ConstantTimeCompare([]byte(req.Password), []byte(a.cfg.Password)) == 1
	if !userOK || !passOK {
		time.Sleep(700 * time.Millisecond)
		jsonError(w, http.StatusUnauthorized, "Wrong username or password")
		return
	}
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookie,
		Value:    a.newSession(req.Username),
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteStrictMode,
		Secure:   r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https",
		Expires:  time.Now().Add(sessionTTL),
	})
	writeJSON(w, map[string]any{"user": req.Username})
}

func (a *App) handleLogout(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{Name: sessionCookie, Value: "", Path: "/", MaxAge: -1, HttpOnly: true})
	writeJSON(w, map[string]any{"ok": true})
}

func (a *App) handleMe(w http.ResponseWriter, r *http.Request) {
	u := a.sessionUser(r)
	if u == "" {
		jsonError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	writeJSON(w, map[string]any{"user": u, "readOnly": a.cfg.ReadOnly, "noAuth": a.cfg.NoAuth, "publicUrl": a.cfg.PublicURL, "office": a.officeInfo(), "videoThumbs": a.videoThumbs(), "version": appVersion(), "archives": a.archives()})
}
