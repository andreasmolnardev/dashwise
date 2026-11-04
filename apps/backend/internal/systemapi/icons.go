package systemapi

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const (
	iconCacheMarker = ".lazy-cache-v1"
	iconManifestURL = "https://raw.githubusercontent.com/selfhst/icons/main/index.json"
	iconFilesURL    = "https://raw.githubusercontent.com/selfhst/icons/main/"
	maxIconBytes    = 10 << 20
	maxManifestSize = 4 << 20
)

func prepareIconCache(root string) error {
	if _, err := os.Stat(filepath.Join(root, iconCacheMarker)); err == nil {
		return nil
	}
	if err := os.MkdirAll(root, 0o755); err != nil {
		return err
	}
	entries, err := os.ReadDir(root)
	if err != nil {
		return err
	}
	for _, entry := range entries {
		if entry.Name() == "index.json" || entry.Name() == iconCacheMarker {
			continue
		}
		if err := os.RemoveAll(filepath.Join(root, entry.Name())); err != nil {
			return err
		}
	}
	return os.WriteFile(filepath.Join(root, iconCacheMarker), []byte("lazy icon cache\n"), 0o644)
}

func (h *Handler) serveIcon(w http.ResponseWriter, r *http.Request) {
	name := filepath.ToSlash(filepath.Clean(r.URL.Path))
	if name == "index.json" {
		h.iconManifestMu.RLock()
		manifest := append([]byte(nil), h.iconManifest...)
		h.iconManifestMu.RUnlock()
		if len(manifest) > 0 {
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("Cache-Control", "public, max-age=300")
			_, _ = w.Write(manifest)
			return
		}
		staticManifest := filepath.Join(h.webIconsDir, "index.json")
		if info, err := os.Stat(staticManifest); err == nil && !info.IsDir() {
			http.ServeFile(w, r, staticManifest)
			return
		}
		http.Error(w, "icon manifest is not available", http.StatusServiceUnavailable)
		return
	}

	parts := strings.SplitN(name, "/", 2)
	if len(parts) != 2 || (parts[0] != "svg" && parts[0] != "png" && parts[0] != "webp") {
		http.NotFound(w, r)
		return
	}
	filename := parts[1]
	if filename == "" || strings.Contains(filename, "/") || strings.Contains(filename, "\\") || strings.Contains(filename, "..") {
		http.NotFound(w, r)
		return
	}
	for _, char := range filename {
		if (char < 'a' || char > 'z') && (char < 'A' || char > 'Z') && (char < '0' || char > '9') && char != '-' && char != '_' && char != '.' {
			http.NotFound(w, r)
			return
		}
	}
	if !strings.HasSuffix(strings.ToLower(filename), "."+parts[0]) {
		http.NotFound(w, r)
		return
	}

	cachedPath := filepath.Join(h.iconsDir, filepath.FromSlash(name))
	if info, err := os.Stat(cachedPath); err == nil && !info.IsDir() {
		w.Header().Set("Cache-Control", "public, max-age=604800, immutable")
		http.ServeFile(w, r, cachedPath)
		return
	}

	asset, err := h.fetchIcon(r.Context(), name)
	if err != nil {
		webPath := filepath.Join(h.webIconsDir, filepath.FromSlash(name))
		if info, statErr := os.Stat(webPath); statErr == nil && !info.IsDir() {
			http.ServeFile(w, r, webPath)
			return
		}
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Cache-Control", "public, max-age=604800, immutable")
	http.ServeContent(w, r, filename, time.Now(), bytes.NewReader(asset))
}

func (h *Handler) fetchIcon(parent context.Context, name string) ([]byte, error) {
	ctx, cancel := context.WithTimeout(parent, 15*time.Second)
	defer cancel()
	endpoint := h.iconFilesURL + name
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Dashwise/2 icon cache")
	client := h.iconClient
	if client == nil {
		client = &http.Client{Timeout: 15 * time.Second}
	}
	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("fetch icon: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("fetch icon returned HTTP %d", resp.StatusCode)
	}
	if resp.ContentLength > maxIconBytes {
		return nil, fmt.Errorf("icon exceeds size limit")
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, maxIconBytes+1))
	if err != nil {
		return nil, fmt.Errorf("read icon: %w", err)
	}
	if len(data) > maxIconBytes {
		return nil, fmt.Errorf("icon exceeds size limit")
	}
	if err := h.cacheIcon(name, data); err != nil {
		return nil, err
	}
	return data, nil
}

func (h *Handler) cacheIcon(name string, data []byte) error {
	path := filepath.Join(h.iconsDir, filepath.FromSlash(name))
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return fmt.Errorf("create icon cache directory: %w", err)
	}
	file, err := os.CreateTemp(filepath.Dir(path), ".icon-*")
	if err != nil {
		return fmt.Errorf("create cached icon: %w", err)
	}
	tempPath := file.Name()
	defer os.Remove(tempPath)
	if _, err := file.Write(data); err != nil {
		_ = file.Close()
		return fmt.Errorf("write cached icon: %w", err)
	}
	if err := file.Close(); err != nil {
		return fmt.Errorf("close cached icon: %w", err)
	}
	if err := os.Rename(tempPath, path); err != nil {
		return fmt.Errorf("install cached icon: %w", err)
	}
	return nil
}

func (h *Handler) pullIcons(w http.ResponseWriter, r *http.Request) {
	if !h.owner(w, r) {
		return
	}
	if !h.iconsMu.TryLock() {
		writeJSON(w, http.StatusConflict, map[string]string{"status": "busy", "message": "icon manifest refresh is already running"})
		return
	}
	defer h.iconsMu.Unlock()
	if err := h.refreshIcons(r.Context()); err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"status": "error", "message": "could not refresh icon manifest"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "success"})
}

func (h *Handler) refreshIcons(parent context.Context) error {
	ctx, cancel := context.WithTimeout(parent, 30*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, h.iconManifestURL, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", "Dashwise/2 icon manifest cache")
	client := h.iconClient
	if client == nil {
		client = &http.Client{Timeout: 30 * time.Second}
	}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("download icon manifest: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("download icon manifest returned HTTP %d", resp.StatusCode)
	}
	if resp.ContentLength > maxManifestSize {
		return fmt.Errorf("icon manifest exceeds size limit")
	}
	manifest, err := io.ReadAll(io.LimitReader(resp.Body, maxManifestSize+1))
	if err != nil {
		return fmt.Errorf("read icon manifest: %w", err)
	}
	if len(manifest) > maxManifestSize {
		return fmt.Errorf("icon manifest exceeds size limit")
	}
	if !json.Valid(manifest) {
		return fmt.Errorf("icon manifest is invalid JSON")
	}
	if err := os.MkdirAll(h.iconsDir, 0o755); err != nil {
		return fmt.Errorf("create icon cache directory: %w", err)
	}
	if err := os.WriteFile(filepath.Join(h.iconsDir, "index.json"), manifest, 0o644); err != nil {
		return fmt.Errorf("cache icon manifest: %w", err)
	}
	h.iconManifestMu.Lock()
	h.iconManifest = manifest
	h.iconManifestMu.Unlock()
	return nil
}
