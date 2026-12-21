package app

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestFrontendStaticServing(t *testing.T) {
	root := t.TempDir()

	writeFile := func(rel, content string) {
		t.Helper()
		full := filepath.Join(root, rel)
		if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
			t.Fatalf("mkdir %s: %v", full, err)
		}
		if err := os.WriteFile(full, []byte(content), 0o644); err != nil {
			t.Fatalf("write %s: %v", full, err)
		}
	}

	writeFile("index.html", "<!doctype html><title>dashwise</title>")
	writeFile("app.wasm", "\x00asm\x01\x00\x00\x00")
	writeFile("worker.mjs", "export const ok = true;")
	writeFile("assets/app-abc123.js", "console.log('ok');")
	writeFile("assets/app-abc123.wasm", "\x00asm\x01\x00\x00\x00")

	handler := frontend(root)

	t.Run("wasm content type", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/app.wasm", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
		}
		if got := rec.Header().Get("Content-Type"); got != "application/wasm" {
			t.Fatalf("Content-Type = %q, want %q", got, "application/wasm")
		}
		if got := rec.Header().Get("Cache-Control"); got != "" {
			t.Fatalf("unversioned wasm Cache-Control = %q, want empty", got)
		}
	})

	t.Run("versioned wasm immutable cache", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/app.wasm?v=123", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
		}
		if got := rec.Header().Get("Content-Type"); got != "application/wasm" {
			t.Fatalf("Content-Type = %q, want %q", got, "application/wasm")
		}
		if got := rec.Header().Get("Cache-Control"); got != "public, max-age=31536000, immutable" {
			t.Fatalf("Cache-Control = %q, want immutable", got)
		}
	})

	t.Run("mjs content type", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/worker.mjs", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
		}
		if got := rec.Header().Get("Content-Type"); !strings.HasPrefix(got, "text/javascript") {
			t.Fatalf("Content-Type = %q, want prefix %q", got, "text/javascript")
		}
	})

	t.Run("hashed assets immutable cache", func(t *testing.T) {
		for _, p := range []string{"/assets/app-abc123.js", "/assets/app-abc123.wasm"} {
			req := httptest.NewRequest(http.MethodGet, p, nil)
			rec := httptest.NewRecorder()
			handler.ServeHTTP(rec, req)

			if rec.Code != http.StatusOK {
				t.Fatalf("%s status = %d, want %d", p, rec.Code, http.StatusOK)
			}
			if got := rec.Header().Get("Cache-Control"); got != "public, max-age=31536000, immutable" {
				t.Fatalf("%s Cache-Control = %q, want immutable", p, got)
			}
		}
	})

	t.Run("root index no-cache", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
		}
		if got := rec.Header().Get("Cache-Control"); got != "no-cache" {
			t.Fatalf("Cache-Control = %q, want %q", got, "no-cache")
		}
	})

	t.Run("index.html no-cache", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/index.html", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if got := rec.Header().Get("Cache-Control"); got != "no-cache" {
			t.Fatalf("Cache-Control = %q, want %q", got, "no-cache")
		}
	})

	t.Run("spa fallback for unknown non-api path", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/settings/appearance", nil)
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
		}
		if got := rec.Header().Get("Cache-Control"); got != "no-cache" {
			t.Fatalf("Cache-Control = %q, want %q", got, "no-cache")
		}
		if !strings.Contains(rec.Body.String(), "<title>dashwise</title>") {
			t.Fatalf("expected index.html body, got %q", rec.Body.String())
		}
	})

	t.Run("reserved prefixes not intercepted", func(t *testing.T) {
		for _, p := range []string{"/api/v1/missing", "/icons/missing.png", "/health"} {
			req := httptest.NewRequest(http.MethodGet, p, nil)
			rec := httptest.NewRecorder()
			handler.ServeHTTP(rec, req)

			if rec.Code != http.StatusNotFound {
				t.Fatalf("%s status = %d, want %d", p, rec.Code, http.StatusNotFound)
			}
		}
	})
}
