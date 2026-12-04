// Package iconsapi exposes icon discovery and cached icon serving.
package iconsapi

import (
	"encoding/json"
	"github.com/andreasmolnardev/dashwise/apps/backend/internal/icons"
	"net/http"
)

type Handler struct {
	service *icons.Service
	mux     *http.ServeMux
}

// NewHandler creates a handler for the two icon routes. Authentication can be applied by the caller.
func NewHandler(service *icons.Service) *Handler {
	h := &Handler{service: service, mux: http.NewServeMux()}
	h.mux.HandleFunc("GET /api/v1/icons/discover", h.discover)
	h.mux.HandleFunc("GET /api/v1/icons/cache/{key}", h.cache)
	return h
}
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) { h.mux.ServeHTTP(w, r) }
func (h *Handler) discover(w http.ResponseWriter, r *http.Request) {
	raw := r.URL.Query().Get("url")
	if raw == "" {
		http.Error(w, "url is required", http.StatusBadRequest)
		return
	}
	result, err := h.service.Discover(r.Context(), raw)
	if err != nil {
		http.Error(w, "unable to discover icon", http.StatusBadRequest)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	_ = json.NewEncoder(w).Encode(result)
}
func (h *Handler) cache(w http.ResponseWriter, r *http.Request) {
	data, typ, err := h.service.Read(r.PathValue("key"))
	if err != nil {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", typ)
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox")
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	_, _ = w.Write(data)
}
