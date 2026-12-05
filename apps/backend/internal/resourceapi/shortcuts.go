package resourceapi

import (
	"errors"
	"net/http"
	"strings"

	"github.com/andreasmolnardev/dashwise/apps/backend/internal/resources"
)

func (h *Handler) registerShortcutRoutes() {
	h.mux.HandleFunc("GET /api/v1/resource-shortcuts", h.listResourceShortcuts)
	h.mux.HandleFunc("GET /api/v1/resources/{id}/shortcut", h.getResourceShortcut)
	h.mux.HandleFunc("PATCH /api/v1/resources/{id}/shortcut", h.patchResourceShortcut)
	h.mux.HandleFunc("POST /api/v1/resources/{id}/shortcut/usage", h.recordResourceShortcutUsage)
}

func (h *Handler) listResourceShortcuts(w http.ResponseWriter, r *http.Request) {
	ownerID, ok := h.owner(w, r)
	if !ok || !h.requireScope(w, r, "resources:read") {
		return
	}
	items, err := h.store.ListShortcutProjections(r.Context(), ownerID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not list resource shortcuts")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (h *Handler) getResourceShortcut(w http.ResponseWriter, r *http.Request) {
	ownerID, ok := h.owner(w, r)
	if !ok || !h.requireScope(w, r, "resources:read") {
		return
	}
	state, err := h.store.GetResourceShortcut(r.Context(), ownerID, r.PathValue("id"))
	if errors.Is(err, resources.ErrNotFound) {
		writeError(w, http.StatusNotFound, "resource not found")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not load resource shortcut state")
		return
	}
	writeJSON(w, http.StatusOK, state)
}

func (h *Handler) patchResourceShortcut(w http.ResponseWriter, r *http.Request) {
	ownerID, ok := h.owner(w, r)
	if !ok || !h.requireScope(w, r, "resources:write") {
		return
	}
	var patch resources.ResourceShortcutPatch
	if err := decodeJSON(w, r, &patch); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	state, err := h.store.SetResourceShortcut(r.Context(), ownerID, r.PathValue("id"), patch)
	if errors.Is(err, resources.ErrNotFound) {
		writeError(w, http.StatusNotFound, "resource not found")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not update resource shortcut state")
		return
	}
	writeJSON(w, http.StatusOK, state)
}

func (h *Handler) recordResourceShortcutUsage(w http.ResponseWriter, r *http.Request) {
	ownerID, ok := h.owner(w, r)
	if !ok || !h.requireScope(w, r, "resources:write") {
		return
	}
	var body struct {
		Timestamp string `json:"timestamp"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if strings.TrimSpace(body.Timestamp) == "" {
		writeError(w, http.StatusBadRequest, "timestamp is required")
		return
	}
	err := h.store.RecordResourceShortcutUsage(r.Context(), ownerID, r.PathValue("id"), body.Timestamp)
	if errors.Is(err, resources.ErrNotFound) {
		writeError(w, http.StatusNotFound, "resource not found")
		return
	}
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"success": true})
}
