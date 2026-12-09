package main

// ONLYOFFICE Docs integration: documents, spreadsheets, presentations and PDFs
// open in the ONLYOFFICE editor inside GFiles.
//
//  1. The browser asks GET /api/office/config?path=… and gets an editor config
//     signed with the ONLYOFFICE JWT secret (GFILES_ONLYOFFICE_SECRET).
//  2. ONLYOFFICE downloads the file from GET /office/file?t=… : the token,
//     signed with our own secret, names the file and expires.
//  3. When editing is done ONLYOFFICE calls POST /office/callback?t=… with a
//     link to the new version, which GFiles downloads and writes in place.

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

var officeTypes = map[string]string{}

// Formats ONLYOFFICE edits in place; the others open read-only (editing them
// would mean converting to another format).
var officeEditable = map[string]bool{}

func init() {
	for t, exts := range map[string]string{
		"word":  "docx docm dotx dotm doc dot odt ott rtf",
		"cell":  "xlsx xlsm xltx xltm xls xlt ods ots",
		"slide": "pptx pptm ppsx ppsm potx potm ppt pps pot odp otp",
		"pdf":   "pdf",
	} {
		for _, e := range strings.Fields(exts) {
			officeTypes[e] = t
		}
	}
	for _, e := range strings.Fields("docx docm odt xlsx xlsm ods pptx pptm odp pdf") {
		officeEditable[e] = true
	}
}

func officeExt(name string) string {
	return strings.TrimPrefix(strings.ToLower(filepath.Ext(name)), ".")
}

func (a *App) officeOn() bool { return a.cfg.OfficeURL != "" }

// ---------- JWT (HS256), as ONLYOFFICE expects ----------

func jwtSign(secret string, claims any) (string, error) {
	body, err := json.Marshal(claims)
	if err != nil {
		return "", err
	}
	enc := base64.RawURLEncoding
	s := enc.EncodeToString([]byte(`{"alg":"HS256","typ":"JWT"}`)) + "." + enc.EncodeToString(body)
	m := hmac.New(sha256.New, []byte(secret))
	m.Write([]byte(s))
	return s + "." + enc.EncodeToString(m.Sum(nil)), nil
}

func jwtVerify(secret, tok string) (map[string]any, error) {
	parts := strings.Split(tok, ".")
	if len(parts) != 3 {
		return nil, errors.New("malformed token")
	}
	enc := base64.RawURLEncoding
	m := hmac.New(sha256.New, []byte(secret))
	m.Write([]byte(parts[0] + "." + parts[1]))
	sig, err := enc.DecodeString(parts[2])
	if err != nil || !hmac.Equal(sig, m.Sum(nil)) {
		return nil, errors.New("bad token signature")
	}
	body, err := enc.DecodeString(parts[1])
	if err != nil {
		return nil, err
	}
	var claims map[string]any
	if err := json.Unmarshal(body, &claims); err != nil {
		return nil, err
	}
	if exp, ok := claims["exp"].(float64); ok && time.Now().Unix() > int64(exp) {
		return nil, errors.New("token expired")
	}
	return claims, nil
}

// ---------- our own tokens for the file and callback URLs ----------

type officeTok struct {
	Path  string `json:"p"`
	Share string `json:"s,omitempty"` // share link the editor was opened through
	Exp   int64  `json:"e,omitempty"`
}

// officeToken signs t with GFILES_SECRET (domain-separated from session cookies).
func (a *App) officeToken(t officeTok) string {
	b, _ := json.Marshal(t)
	p := base64.RawURLEncoding.EncodeToString(b)
	return p + "." + a.sign("office|"+p)
}

func (a *App) parseOfficeToken(s string) (officeTok, bool) {
	var t officeTok
	p, sig, ok := strings.Cut(s, ".")
	if !ok || !hmac.Equal([]byte(sig), []byte(a.sign("office|"+p))) {
		return t, false
	}
	b, err := base64.RawURLEncoding.DecodeString(p)
	if err != nil || json.Unmarshal(b, &t) != nil {
		return t, false
	}
	if t.Exp > 0 && time.Now().Unix() > t.Exp {
		return t, false
	}
	return t, true
}

// baseURL is the address ONLYOFFICE uses to reach GFiles.
func (a *App) officeBaseURL(r *http.Request) string {
	if a.cfg.OfficeGFilesURL != "" {
		return a.cfg.OfficeGFilesURL
	}
	if a.cfg.PublicURL != "" {
		return a.cfg.PublicURL
	}
	scheme := "http"
	if r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https" {
		scheme = "https"
	}
	return scheme + "://" + r.Host
}

// ---------- handlers ----------

// handleOfficeConfig returns the editor config for a file. Mounted for the owner
// and, through shareOp, for share links (then r.PathValue("token") is set).
func (a *App) handleOfficeConfig(w http.ResponseWriter, r *http.Request) {
	if !a.officeOn() {
		jsonError(w, http.StatusNotFound, "ONLYOFFICE is not configured")
		return
	}
	q := r.URL.Query()
	abs, rel, err := a.resolve(q.Get("path"))
	if err != nil {
		fsError(w, err)
		return
	}
	st, err := os.Stat(abs)
	if err != nil {
		fsError(w, err)
		return
	}
	ext := officeExt(st.Name())
	docType, ok := officeTypes[ext]
	if st.IsDir() || !ok {
		jsonError(w, http.StatusBadRequest, "ONLYOFFICE can't open this file")
		return
	}

	userID, userName, canWrite, shareID := a.cfg.User, a.cfg.User, !a.cfg.ReadOnly, ""
	if tok := r.PathValue("token"); tok != "" {
		sh := a.findShare(tok)
		if sh == nil {
			jsonError(w, http.StatusNotFound, "This link does not exist or was removed")
			return
		}
		shareID, userID, userName = sh.ID, "guest-"+sh.ID[:6], "Guest"
		canWrite = canWrite && sh.Perm == "edit"
	}
	edit := canWrite && officeEditable[ext]

	// The key names one version of the file: it changes whenever the file does,
	// and is shared by everyone editing the same version (co-editing).
	ks := sha256.Sum256([]byte(fmt.Sprintf("%s|%d|%d", rel, st.Size(), st.ModTime().UnixNano())))
	key := base64.RawURLEncoding.EncodeToString(ks[:15])

	base := a.officeBaseURL(r)
	fileURL := base + "/office/file?t=" + a.officeToken(officeTok{Path: rel, Exp: time.Now().Add(24 * time.Hour).Unix()})
	mode := "view"
	if edit {
		mode = "edit"
	}
	theme := "default-light"
	if q.Get("theme") == "dark" {
		theme = "default-dark"
	}
	editorType := "desktop"
	if q.Get("type") == "mobile" {
		editorType = "mobile"
	}
	cfg := map[string]any{
		"type":         editorType,
		"documentType": docType,
		"document": map[string]any{
			"fileType": ext,
			"key":      key,
			"title":    st.Name(),
			"url":      fileURL,
			"permissions": map[string]any{
				"edit": edit, "download": true, "print": true,
				"comment": edit, "review": edit, "fillForms": edit,
			},
		},
		"editorConfig": map[string]any{
			"mode": mode,
			"lang": "en",
			"user": map[string]any{"id": userID, "name": userName},
			"customization": map[string]any{
				"autosave":      true,
				"compactHeader": true,
				"uiTheme":       theme,
				"hideRightMenu": true,
			},
		},
	}
	if edit {
		cfg["editorConfig"].(map[string]any)["callbackUrl"] =
			base + "/office/callback?t=" + a.officeToken(officeTok{Path: rel, Share: shareID})
	}
	tok, err := jwtSign(a.cfg.OfficeSecret, cfg)
	if err != nil {
		jsonError(w, http.StatusInternalServerError, err.Error())
		return
	}
	cfg["token"] = tok
	writeJSON(w, map[string]any{
		"api":    a.cfg.OfficeURL + "/web-apps/apps/api/documents/api.js",
		"config": cfg,
		"edit":   edit,
	})
}

// handleOfficeFile lets ONLYOFFICE download a file (no session: the token is the key).
func (a *App) handleOfficeFile(w http.ResponseWriter, r *http.Request) {
	t, ok := a.parseOfficeToken(r.URL.Query().Get("t"))
	if !ok || t.Exp == 0 {
		jsonError(w, http.StatusForbidden, "bad or expired link")
		return
	}
	abs, _, err := a.resolve(t.Path)
	if err != nil {
		fsError(w, err)
		return
	}
	f, err := os.Open(abs)
	if err != nil {
		fsError(w, err)
		return
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil || st.IsDir() {
		jsonError(w, http.StatusBadRequest, "not a file")
		return
	}
	w.Header().Set("Content-Type", "application/octet-stream")
	w.Header().Set("Cache-Control", "no-store")
	http.ServeContent(w, r, st.Name(), st.ModTime(), f)
}

// officeReply answers a callback; ONLYOFFICE retries while error != 0.
func officeReply(w http.ResponseWriter, code int) {
	w.Header().Set("Content-Type", "application/json")
	fmt.Fprintf(w, `{"error":%d}`, code)
}

var officeHTTP = &http.Client{Timeout: 5 * time.Minute}

// handleOfficeCallback receives editing status from ONLYOFFICE and saves new versions.
func (a *App) handleOfficeCallback(w http.ResponseWriter, r *http.Request) {
	t, ok := a.parseOfficeToken(r.URL.Query().Get("t"))
	if !ok {
		jsonError(w, http.StatusForbidden, "bad link")
		return
	}
	raw, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	if err != nil {
		officeReply(w, 1)
		return
	}
	var body map[string]any
	if err := json.Unmarshal(raw, &body); err != nil {
		officeReply(w, 1)
		return
	}
	// The callback is signed with the ONLYOFFICE secret: in the body ("token")
	// or in the Authorization header (claims under "payload").
	var cb map[string]any
	if tok, _ := body["token"].(string); tok != "" {
		cb, err = jwtVerify(a.cfg.OfficeSecret, tok)
	} else if h := r.Header.Get("Authorization"); strings.HasPrefix(h, "Bearer ") {
		var claims map[string]any
		if claims, err = jwtVerify(a.cfg.OfficeSecret, strings.TrimPrefix(h, "Bearer ")); err == nil {
			cb, _ = claims["payload"].(map[string]any)
			if cb == nil {
				cb = claims
			}
		}
	} else {
		err = errors.New("unsigned callback")
	}
	if err != nil {
		log.Printf("office: callback for %s rejected: %v", t.Path, err)
		jsonError(w, http.StatusForbidden, "bad signature")
		return
	}

	status, _ := cb["status"].(float64)
	// 2: document closed with changes, 6: force-save. Others need nothing.
	if status != 2 && status != 6 {
		officeReply(w, 0)
		return
	}
	if a.cfg.ReadOnly {
		officeReply(w, 1)
		return
	}
	if t.Share != "" {
		if sh := a.findShare(t.Share); sh == nil || sh.expired() || sh.Perm != "edit" {
			log.Printf("office: not saving %s: share link %s is gone or view-only", t.Path, t.Share)
			officeReply(w, 1)
			return
		}
	}
	dl, _ := cb["url"].(string)
	if dl == "" {
		officeReply(w, 1)
		return
	}
	abs, _, err := a.resolve(t.Path)
	if err != nil {
		officeReply(w, 1)
		return
	}
	// If ONLYOFFICE hands back another format, keep the original and save the
	// new version next to it.
	if ft, _ := cb["filetype"].(string); ft != "" && ft != officeExt(abs) {
		abs = uniquePath(strings.TrimSuffix(abs, filepath.Ext(abs)) + "." + ft)
	}
	if err := a.officeDownload(dl, abs); err != nil {
		log.Printf("office: saving %s: %v", t.Path, err)
		officeReply(w, 1)
		return
	}
	a.idx.Refresh(a.relOf(abs))
	log.Printf("office: saved %s", a.relOf(abs))
	officeReply(w, 0)
}

func (a *App) officeDownload(url, abs string) error {
	resp, err := officeHTTP.Get(url)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return errors.New("download: " + resp.Status)
	}
	mode := os.FileMode(0o644)
	if st, err := os.Stat(abs); err == nil {
		mode = st.Mode().Perm()
	}
	return writeAtomic(abs, resp.Body, mode)
}

func (a *App) officeRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/office/config", a.requireAuth(a.handleOfficeConfig))
	mux.HandleFunc("GET /office/file", a.handleOfficeFile)
	mux.HandleFunc("POST /office/callback", a.handleOfficeCallback)
	mux.HandleFunc("GET /api/s/{token}/office/config", a.shareOp(false, false, true, a.handleOfficeConfig))
}

// officeInfo is what the browser needs to know up front.
func (a *App) officeInfo() map[string]any {
	if !a.officeOn() {
		return nil
	}
	exts := make([]string, 0, len(officeTypes))
	for e := range officeTypes {
		exts = append(exts, e)
	}
	return map[string]any{"exts": exts}
}
