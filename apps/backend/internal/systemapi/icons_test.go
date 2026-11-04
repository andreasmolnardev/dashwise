package systemapi

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPrepareIconCacheRemovesPreviouslyBundledAssets(t *testing.T) {
	root := t.TempDir()
	oldIcon := filepath.Join(root, "svg", "old.svg")
	if err := os.MkdirAll(filepath.Dir(oldIcon), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(oldIcon, []byte("old icon"), 0o644); err != nil {
		t.Fatal(err)
	}
	manifest := filepath.Join(root, "index.json")
	if err := os.WriteFile(manifest, []byte("[]"), 0o644); err != nil {
		t.Fatal(err)
	}

	if err := prepareIconCache(root); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(oldIcon); !os.IsNotExist(err) {
		t.Fatalf("old full icon cache should be removed, stat err = %v", err)
	}
	if _, err := os.Stat(manifest); err != nil {
		t.Fatalf("cached manifest should be preserved: %v", err)
	}
	if err := prepareIconCache(root); err != nil {
		t.Fatal(err)
	}
}

func TestServeIconUsesCachedManifestAndAssets(t *testing.T) {
	cacheDir := t.TempDir()
	webDir := t.TempDir()
	if err := os.MkdirAll(filepath.Join(cacheDir, "svg"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(cacheDir, "index.json"), []byte(`[{"Reference":"cached"}]`), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(cacheDir, "svg", "cached.svg"), []byte("cached asset"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(webDir, "png"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(webDir, "png", "bundled.png"), []byte("bundled asset"), 0o644); err != nil {
		t.Fatal(err)
	}
	h := &Handler{iconsDir: cacheDir, webIconsDir: webDir, iconManifest: []byte(`[{"Reference":"cached"}]`), mux: http.NewServeMux()}
	h.mux.Handle("/icons/", http.StripPrefix("/icons/", http.HandlerFunc(h.serveIcon)))

	for _, test := range []struct {
		path string
		want string
	}{
		{path: "/icons/index.json", want: `[{"Reference":"cached"}]`},
		{path: "/icons/svg/cached.svg", want: "cached asset"},
		{path: "/icons/png/bundled.png", want: "bundled asset"},
	} {
		recorder := httptest.NewRecorder()
		h.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, test.path, nil))
		if recorder.Code != http.StatusOK || strings.TrimSpace(recorder.Body.String()) != test.want {
			t.Errorf("GET %s = (%d, %q), want (200, %q)", test.path, recorder.Code, recorder.Body.String(), test.want)
		}
	}
}

func TestServeIconFetchesAndCachesRequestedAssets(t *testing.T) {
	requests := 0
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests++
		if r.URL.Path != "/svg/requested.svg" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "image/svg+xml")
		_, _ = w.Write([]byte("<svg>remote icon</svg>"))
	}))
	defer upstream.Close()

	h := &Handler{iconsDir: t.TempDir(), iconFilesURL: upstream.URL + "/", iconClient: upstream.Client(), mux: http.NewServeMux()}
	h.mux.Handle("/icons/", http.StripPrefix("/icons/", http.HandlerFunc(h.serveIcon)))
	for i := 0; i < 2; i++ {
		recorder := httptest.NewRecorder()
		h.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/icons/svg/requested.svg", nil))
		if recorder.Code != http.StatusOK || !strings.Contains(recorder.Body.String(), "remote icon") {
			t.Fatalf("GET requested icon = (%d, %q), want cached remote icon", recorder.Code, recorder.Body.String())
		}
	}
	if requests != 1 {
		t.Fatalf("upstream requests = %d, want 1 after cache fill", requests)
	}
}

func TestServeIconRejectsInvalidPathsAndMissingAssets(t *testing.T) {
	h := &Handler{iconsDir: t.TempDir(), webIconsDir: t.TempDir(), mux: http.NewServeMux()}
	h.mux.Handle("/icons/", http.StripPrefix("/icons/", http.HandlerFunc(h.serveIcon)))
	for _, path := range []string{"../secret", "svg/../../secret.svg", "fonts/icon.svg", "svg/missing.svg"} {
		recorder := httptest.NewRecorder()
		h.serveIcon(recorder, httptest.NewRequest(http.MethodGet, "/"+path, nil))
		if recorder.Code != http.StatusNotFound {
			t.Errorf("GET %s returned %d, want 404", path, recorder.Code)
		}
	}
}
