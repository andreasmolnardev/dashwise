package systemapi

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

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
