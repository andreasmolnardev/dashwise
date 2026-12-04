// Package systemapi implements retained small application-wide endpoints.
package systemapi

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/andreasmolnardev/dashwise/apps/backend/internal/buildinfo"
	"github.com/andreasmolnardev/dashwise/apps/backend/internal/resourceapi"
	"github.com/andreasmolnardev/dashwise/apps/backend/internal/retention"
)

type Handler struct {
	retention       *retention.Store
	auth            resourceapi.Authenticate
	client          *http.Client
	mux             *http.ServeMux
	iconsDir        string
	webIconsDir     string
	iconManifest    []byte
	iconManifestMu  sync.RWMutex
	iconFilesURL    string
	iconManifestURL string
	iconClient      *http.Client
	iconsMu         sync.Mutex
	versions        *VersionChecker
	disableSignup   bool
}

type Options struct {
	Retention     *retention.Store
	Version       string
	GitHubRepo    string
	DisableSignup bool
	IconCacheDir  string
}

func New(auth resourceapi.Authenticate) (http.Handler, error) {
	handler, err := NewWithOptions(auth, Options{})
	if err != nil {
		return nil, err
	}
	return handler, nil
}

func NewWithOptions(auth resourceapi.Authenticate, options Options) (*Handler, error) {
	if auth == nil {
		return nil, errors.New("system API requires an authenticator")
	}
	webDist := strings.TrimSpace(os.Getenv("WEB_DIST"))
	if webDist == "" {
		webDist = "../../web/dist"
	}
	iconCacheDir := strings.TrimSpace(options.IconCacheDir)
	if iconCacheDir == "" {
		iconCacheDir = filepath.Join(webDist, "icons")
	} else if err := prepareIconCache(iconCacheDir); err != nil {
		return nil, fmt.Errorf("prepare lazy icon cache: %w", err)
	}
	h := &Handler{retention: options.Retention, auth: auth, client: &http.Client{Timeout: 8 * time.Second}, mux: http.NewServeMux(), iconsDir: iconCacheDir, webIconsDir: filepath.Join(webDist, "icons"), iconFilesURL: iconFilesURL, iconManifestURL: iconManifestURL, iconClient: &http.Client{Timeout: 30 * time.Second}, versions: NewVersionChecker(options.Version, options.GitHubRepo), disableSignup: options.DisableSignup}
	if manifest, err := os.ReadFile(filepath.Join(h.iconsDir, "index.json")); err == nil {
		h.iconManifest = manifest
	}
	h.mux.Handle("/icons/", http.StripPrefix("/icons/", http.HandlerFunc(h.serveIcon)))
	h.mux.HandleFunc("GET /api/v1/system/build-info", h.buildInfo)
	h.mux.HandleFunc("GET /api/v1/system/retention", h.retentionPolicy)
	h.mux.HandleFunc("PUT /api/v1/system/retention", h.retentionPolicy)
	h.mux.HandleFunc("GET /api/v1/appInfo", h.appInfo)
	h.mux.HandleFunc("GET /api/v1/locations", h.locations)
	h.mux.HandleFunc("GET /api/v1/jobs/pullIcons", h.pullIcons)
	go func() {
		if !h.iconsMu.TryLock() {
			return
		}
		defer h.iconsMu.Unlock()
		_ = h.refreshIcons(context.Background())
	}()
	return h, nil
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) { h.mux.ServeHTTP(w, r) }

func (h *Handler) RunVersionChecks(ctx context.Context) error { return h.versions.Run(ctx) }

func (h *Handler) owner(w http.ResponseWriter, r *http.Request) bool {
	if _, err := h.auth(r); err != nil {
		writeJSON(w, 401, map[string]string{"error": "authentication required"})
		return false
	}
	return true
}

func (h *Handler) locations(w http.ResponseWriter, r *http.Request) {
	if !h.owner(w, r) {
		return
	}
	query := strings.TrimSpace(r.URL.Query().Get("q"))
	if query == "" {
		writeJSON(w, 200, []any{})
		return
	}
	if len(query) > 200 {
		writeJSON(w, 400, map[string]string{"error": "location query is too long"})
		return
	}
	endpoint := "https://nominatim.openstreetmap.org/search?format=json&limit=6&q=" + url.QueryEscape(query)
	ctx, cancel := context.WithTimeout(r.Context(), 7*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		writeJSON(w, 500, map[string]string{"error": "could not create geocoding request"})
		return
	}
	req.Header.Set("User-Agent", "Dashwise/2 location search")
	req.Header.Set("Accept", "application/json")
	resp, err := h.client.Do(req)
	if err != nil {
		writeJSON(w, 502, map[string]string{"error": "location search unavailable"})
		return
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		writeJSON(w, 502, map[string]string{"error": fmt.Sprintf("location search returned HTTP %d", resp.StatusCode)})
		return
	}
	var result []map[string]any
	if err := json.NewDecoder(http.MaxBytesReader(w, resp.Body, 1<<20)).Decode(&result); err != nil {
		writeJSON(w, 502, map[string]string{"error": "invalid location search response"})
		return
	}
	writeJSON(w, 200, result)
}

func (h *Handler) appInfo(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"updateAvailable":    h.versions.UpdateAvailable(),
		"currentAppVersion":  h.versions.version,
		"userSignupDisabled": h.disableSignup,
	})
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func (h *Handler) buildInfo(w http.ResponseWriter, r *http.Request) {
	if !h.owner(w, r) {
		return
	}
	writeJSON(w, http.StatusOK, buildinfo.Current())
}
func (h *Handler) retentionPolicy(w http.ResponseWriter, r *http.Request) {
	if !h.owner(w, r) {
		return
	}
	if h.retention == nil {
		writeJSON(w, 503, map[string]string{"error": "retention is unavailable"})
		return
	}
	if r.Method == http.MethodPut {
		var p retention.Policy
		decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
		decoder.DisallowUnknownFields()
		if err := decoder.Decode(&p); err != nil {
			writeJSON(w, 400, map[string]string{"error": "invalid policy"})
			return
		}
		if err := p.Validate(retention.Caps()); err != nil {
			writeJSON(w, 400, map[string]string{"error": err.Error()})
			return
		}
		if err := h.retention.Put(r.Context(), p); err != nil {
			writeJSON(w, 500, map[string]string{"error": "could not save policy"})
			return
		}
	}
	p, err := h.retention.Get(r.Context())
	if err != nil {
		writeJSON(w, 500, map[string]string{"error": "could not load policy"})
		return
	}
	writeJSON(w, 200, map[string]any{"policy": p, "caps": retention.Caps()})
}
