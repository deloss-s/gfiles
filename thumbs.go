package main

import (
	"crypto/sha1"
	"encoding/hex"
	"fmt"
	"image"
	_ "image/gif"
	"image/jpeg"
	_ "image/png"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
)

const thumbSize = 320

var thumbableExt = map[string]bool{".jpg": true, ".jpeg": true, ".png": true, ".gif": true}

// limit concurrent decodes; big photos are memory-hungry.
var thumbSem = make(chan struct{}, 3)
var thumbLocks sync.Map

func (a *App) handleThumb(w http.ResponseWriter, r *http.Request) {
	abs, _, err := a.resolve(r.URL.Query().Get("path"))
	if err != nil {
		fsError(w, err)
		return
	}
	st, err := os.Stat(abs)
	if err != nil {
		fsError(w, err)
		return
	}
	ext := strings.ToLower(filepath.Ext(abs))
	if !thumbableExt[ext] || st.Size() > 60<<20 || a.cfg.ReadOnly {
		// Browsers can render it themselves (webp, svg, avif...) or we can't cache.
		http.Redirect(w, r, "/api/raw?path="+url.QueryEscape(r.URL.Query().Get("path")), http.StatusFound)
		return
	}
	sum := sha1.Sum([]byte(abs + "|" + strconv.FormatInt(st.ModTime().UnixNano(), 10) + "|" + strconv.FormatInt(st.Size(), 10)))
	key := hex.EncodeToString(sum[:])
	cached := filepath.Join(a.thumbDir, key[:2], key+".jpg")

	w.Header().Set("Cache-Control", "private, max-age=86400")
	if _, err := os.Stat(cached); err == nil {
		http.ServeFile(w, r, cached)
		return
	}

	mu, _ := thumbLocks.LoadOrStore(key, &sync.Mutex{})
	mu.(*sync.Mutex).Lock()
	defer func() {
		mu.(*sync.Mutex).Unlock()
		thumbLocks.Delete(key)
	}()
	if _, err := os.Stat(cached); err != nil {
		thumbSem <- struct{}{}
		err = makeThumb(abs, cached)
		<-thumbSem
		if err != nil {
			http.Redirect(w, r, "/api/raw?path="+url.QueryEscape(r.URL.Query().Get("path")), http.StatusFound)
			return
		}
	}
	http.ServeFile(w, r, cached)
}

func makeThumb(src, dst string) error {
	f, err := os.Open(src)
	if err != nil {
		return err
	}
	defer f.Close()
	cfg, _, err := image.DecodeConfig(f)
	if err != nil {
		return err
	}
	if cfg.Width*cfg.Height > 80_000_000 {
		return fmt.Errorf("image too large")
	}
	if _, err := f.Seek(0, 0); err != nil {
		return err
	}
	img, _, err := image.Decode(f)
	if err != nil {
		return err
	}
	out := downscale(img, thumbSize)
	if err := os.MkdirAll(filepath.Dir(dst), 0o755); err != nil {
		return err
	}
	tmp := dst + ".tmp"
	o, err := os.Create(tmp)
	if err != nil {
		return err
	}
	if err := jpeg.Encode(o, out, &jpeg.Options{Quality: 82}); err != nil {
		o.Close()
		os.Remove(tmp)
		return err
	}
	o.Close()
	return os.Rename(tmp, dst)
}

// downscale resizes img so its longest side is at most max, using box averaging.
func downscale(img image.Image, max int) image.Image {
	b := img.Bounds()
	sw, sh := b.Dx(), b.Dy()
	if sw <= 0 || sh <= 0 {
		return img
	}
	dw, dh := sw, sh
	if sw > max || sh > max {
		if sw >= sh {
			dw, dh = max, sh*max/sw
		} else {
			dw, dh = sw*max/sh, max
		}
	}
	if dw < 1 {
		dw = 1
	}
	if dh < 1 {
		dh = 1
	}
	dst := image.NewRGBA(image.Rect(0, 0, dw, dh))
	for y := 0; y < dh; y++ {
		y0 := b.Min.Y + y*sh/dh
		y1 := b.Min.Y + (y+1)*sh/dh
		if y1 <= y0 {
			y1 = y0 + 1
		}
		for x := 0; x < dw; x++ {
			x0 := b.Min.X + x*sw/dw
			x1 := b.Min.X + (x+1)*sw/dw
			if x1 <= x0 {
				x1 = x0 + 1
			}
			// Sample at most 4x4 points per box to keep it fast on huge photos.
			stepX := (x1 - x0 + 3) / 4
			stepY := (y1 - y0 + 3) / 4
			var r, g, bl, al, n uint64
			for sy := y0; sy < y1; sy += stepY {
				for sx := x0; sx < x1; sx += stepX {
					cr, cg, cb, ca := img.At(sx, sy).RGBA()
					r += uint64(cr)
					g += uint64(cg)
					bl += uint64(cb)
					al += uint64(ca)
					n++
				}
			}
			i := dst.PixOffset(x, y)
			// Composite over white so transparent PNGs look right as JPEG.
			ar := al / n
			dst.Pix[i+0] = uint8((r/n + (0xffff - ar)) >> 8)
			dst.Pix[i+1] = uint8((g/n + (0xffff - ar)) >> 8)
			dst.Pix[i+2] = uint8((bl/n + (0xffff - ar)) >> 8)
			dst.Pix[i+3] = 0xff
		}
	}
	return dst
}
