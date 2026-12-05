package resourceapi

import (
	"errors"
	"net/http"
	"strings"

	"github.com/andreasmolnardev/dashwise/apps/backend/internal/resources"
)

func (h *Handler) registerCollectionRoutes() {
	h.mux.HandleFunc("GET /api/v1/resource-collections", h.listCollections)
	h.mux.HandleFunc("POST /api/v1/resource-collections", h.createCollection)
	h.mux.HandleFunc("GET /api/v1/resource-collections/{id}", h.getCollection)
	h.mux.HandleFunc("PATCH /api/v1/resource-collections/{id}", h.updateCollection)
	h.mux.HandleFunc("DELETE /api/v1/resource-collections/{id}", h.deleteCollection)
	h.mux.HandleFunc("GET /api/v1/resource-collections/{id}/items", h.listCollectionItems)
	h.mux.HandleFunc("PUT /api/v1/resource-collections/{id}/items", h.setCollectionItems)
	h.mux.HandleFunc("POST /api/v1/resource-collections/{id}/items", h.addCollectionItem)
	h.mux.HandleFunc("DELETE /api/v1/resource-collections/{id}/items/{resourceId}", h.removeCollectionItem)
}

func (h *Handler) listCollections(w http.ResponseWriter, r *http.Request) {
	ownerID, ok := h.owner(w, r)
	if !ok || !h.requireScope(w, r, "resources:read") {
		return
	}
	query := resources.CollectionQuery{
		OwnerID: ownerID,
		Type:    strings.TrimSpace(r.URL.Query().Get("type")),
	}
	if r.URL.Query().Has("parentId") {
		p := strings.TrimSpace(r.URL.Query().Get("parentId"))
		query.ParentID = &p
	}
	items, err := h.store.ListCollections(r.Context(), query)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not list resource collections")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (h *Handler) createCollection(w http.ResponseWriter, r *http.Request) {
	ownerID, ok := h.owner(w, r)
	if !ok || !h.requireScope(w, r, "resources:write") {
		return
	}
	var input resources.CollectionInput
	if err := decodeJSON(w, r, &input); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	col, err := h.store.CreateCollection(r.Context(), ownerID, input)
	if err != nil {
		writeCollectionError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, col)
}

func (h *Handler) getCollection(w http.ResponseWriter, r *http.Request) {
	ownerID, ok := h.owner(w, r)
	if !ok || !h.requireScope(w, r, "resources:read") {
		return
	}
	col, err := h.store.GetCollection(r.Context(), ownerID, r.PathValue("id"))
	if err != nil {
		writeCollectionError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, col)
}

func (h *Handler) updateCollection(w http.ResponseWriter, r *http.Request) {
	ownerID, ok := h.owner(w, r)
	if !ok || !h.requireScope(w, r, "resources:write") {
		return
	}
	var patch resources.CollectionPatch
	if err := decodeJSON(w, r, &patch); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	col, err := h.store.UpdateCollection(r.Context(), ownerID, r.PathValue("id"), patch)
	if err != nil {
		writeCollectionError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, col)
}

func (h *Handler) deleteCollection(w http.ResponseWriter, r *http.Request) {
	ownerID, ok := h.owner(w, r)
	if !ok || !h.requireScope(w, r, "resources:write") {
		return
	}
	if err := h.store.DeleteCollection(r.Context(), ownerID, r.PathValue("id")); err != nil {
		writeCollectionError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) listCollectionItems(w http.ResponseWriter, r *http.Request) {
	ownerID, ok := h.owner(w, r)
	if !ok || !h.requireScope(w, r, "resources:read") {
		return
	}
	items, err := h.store.ListCollectionItems(r.Context(), ownerID, r.PathValue("id"))
	if err != nil {
		writeCollectionError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (h *Handler) setCollectionItems(w http.ResponseWriter, r *http.Request) {
	ownerID, ok := h.owner(w, r)
	if !ok || !h.requireScope(w, r, "resources:write") {
		return
	}
	var body struct {
		ResourceIDs []string `json:"resourceIds"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	items, err := h.store.SetCollectionItems(r.Context(), ownerID, r.PathValue("id"), body.ResourceIDs)
	if err != nil {
		writeCollectionError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (h *Handler) addCollectionItem(w http.ResponseWriter, r *http.Request) {
	ownerID, ok := h.owner(w, r)
	if !ok || !h.requireScope(w, r, "resources:write") {
		return
	}
	var body struct {
		ResourceID string `json:"resourceId"`
		Position   *int   `json:"position,omitempty"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	item, err := h.store.AddCollectionItem(r.Context(), ownerID, r.PathValue("id"), body.ResourceID, body.Position)
	if err != nil {
		writeCollectionError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) removeCollectionItem(w http.ResponseWriter, r *http.Request) {
	ownerID, ok := h.owner(w, r)
	if !ok || !h.requireScope(w, r, "resources:write") {
		return
	}
	if err := h.store.RemoveCollectionItem(r.Context(), ownerID, r.PathValue("id"), r.PathValue("resourceId")); err != nil {
		writeCollectionError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func writeCollectionError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, resources.ErrCollectionNotFound), errors.Is(err, resources.ErrNotFound):
		writeError(w, http.StatusNotFound, err.Error())
	case errors.Is(err, resources.ErrCollectionCycle), errors.Is(err, resources.ErrCollectionInvalid):
		writeError(w, http.StatusBadRequest, err.Error())
	default:
		writeError(w, http.StatusInternalServerError, "resource collection operation failed")
	}
}
