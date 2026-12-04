// Package aiapi exposes authenticated AI provider and summary endpoints.
package aiapi

import (
	"encoding/json"
	"errors"
	"github.com/andreasmolnardev/dashwise/apps/backend/internal/ai"
	"github.com/andreasmolnardev/dashwise/apps/backend/internal/resourceapi"
	"net/http"
	"strings"
)

type Handler struct {
	store *ai.Store
	auth  resourceapi.Authenticate
	mux   *http.ServeMux
}

func New(store *ai.Store, auth resourceapi.Authenticate) (http.Handler, error) {
	if store == nil || auth == nil {
		return nil, errors.New("AI API requires a store and authenticator")
	}
	h := &Handler{store: store, auth: auth, mux: http.NewServeMux()}
	h.mux.HandleFunc("GET /api/v1/ai/providers", h.list)
	h.mux.HandleFunc("POST /api/v1/ai/providers", h.save)
	h.mux.HandleFunc("PUT /api/v1/ai/providers/{id}", h.save)
	h.mux.HandleFunc("DELETE /api/v1/ai/providers/{id}", h.delete)
	h.mux.HandleFunc("POST /api/v1/ai/providers/{id}/test", h.test)
	h.mux.HandleFunc("GET /api/v1/ai/settings", h.settings)
	h.mux.HandleFunc("PUT /api/v1/ai/settings", h.setSettings)
	h.mux.HandleFunc("PUT /api/v1/ai/use-cases/{id}", h.setUseCase)
	h.mux.HandleFunc("POST /api/v1/ai/summarize/news", h.summary("news_summary"))
	h.mux.HandleFunc("POST /api/v1/ai/summarize/notifications", h.summary("notification_summary"))
	return h, nil
}
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) { h.mux.ServeHTTP(w, r) }
func (h *Handler) owner(w http.ResponseWriter, r *http.Request) (string, bool) {
	o, e := h.auth(r)
	if e != nil || strings.TrimSpace(o) == "" {
		write(w, 401, map[string]string{"error": "authentication required"})
		return "", false
	}
	return o, true
}
func write(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
func decode(w http.ResponseWriter, r *http.Request, v any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	if json.NewDecoder(r.Body).Decode(v) != nil {
		write(w, 400, map[string]string{"error": "invalid request body"})
		return false
	}
	return true
}
func fail(w http.ResponseWriter, e error) {
	status := 500
	message := "AI operation failed"
	if errors.Is(e, ai.ErrNotFound) {
		status = 404
		message = e.Error()
	} else if errors.Is(e, ai.ErrInvalid) || errors.Is(e, ai.ErrDisabled) {
		status = 400
		message = e.Error()
	}
	write(w, status, map[string]string{"error": message})
}
func (h *Handler) list(w http.ResponseWriter, r *http.Request) {
	o, ok := h.owner(w, r)
	if !ok {
		return
	}
	v, e := h.store.ListProviders(r.Context(), o)
	if e != nil {
		fail(w, e)
		return
	}
	write(w, 200, v)
}
func (h *Handler) save(w http.ResponseWriter, r *http.Request) {
	o, ok := h.owner(w, r)
	if !ok {
		return
	}
	var v ai.ProviderInput
	if !decode(w, r, &v) {
		return
	}
	p, e := h.store.SaveProvider(r.Context(), o, r.PathValue("id"), v)
	if e != nil {
		fail(w, e)
		return
	}
	write(w, 200, p)
}
func (h *Handler) delete(w http.ResponseWriter, r *http.Request) {
	o, ok := h.owner(w, r)
	if !ok {
		return
	}
	if e := h.store.DeleteProvider(r.Context(), o, r.PathValue("id")); e != nil {
		fail(w, e)
		return
	}
	w.WriteHeader(204)
}
func (h *Handler) test(w http.ResponseWriter, r *http.Request) {
	o, ok := h.owner(w, r)
	if !ok {
		return
	}
	if e := h.store.TestProvider(r.Context(), o, r.PathValue("id")); e != nil {
		if errors.Is(e, ai.ErrNotFound) {
			fail(w, e)
		} else {
			write(w, 502, map[string]string{"error": e.Error()})
		}
		return
	}
	write(w, 200, map[string]bool{"success": true})
}
func (h *Handler) settings(w http.ResponseWriter, r *http.Request) {
	o, ok := h.owner(w, r)
	if !ok {
		return
	}
	v, e := h.store.Settings(r.Context(), o)
	if e != nil {
		fail(w, e)
		return
	}
	write(w, 200, v)
}
func (h *Handler) setSettings(w http.ResponseWriter, r *http.Request) {
	o, ok := h.owner(w, r)
	if !ok {
		return
	}
	var v struct {
		DefaultProviderID string `json:"defaultProviderId"`
	}
	if !decode(w, r, &v) {
		return
	}
	if e := h.store.SetDefaultProvider(r.Context(), o, v.DefaultProviderID); e != nil {
		fail(w, e)
		return
	}
	h.settings(w, r)
}
func (h *Handler) setUseCase(w http.ResponseWriter, r *http.Request) {
	o, ok := h.owner(w, r)
	if !ok {
		return
	}
	var v ai.UseCase
	if !decode(w, r, &v) {
		return
	}
	if e := h.store.SetUseCase(r.Context(), o, r.PathValue("id"), v); e != nil {
		fail(w, e)
		return
	}
	h.settings(w, r)
}
func (h *Handler) summary(id string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		o, ok := h.owner(w, r)
		if !ok {
			return
		}
		var v struct {
			Input string `json:"input"`
		}
		if !decode(w, r, &v) {
			return
		}
		result, e := h.store.Summarize(r.Context(), o, id, v.Input)
		if e != nil {
			if errors.Is(e, ai.ErrNotFound) || errors.Is(e, ai.ErrInvalid) || errors.Is(e, ai.ErrDisabled) {
				fail(w, e)
			} else {
				write(w, 502, map[string]string{"error": "AI summary failed"})
			}
			return
		}
		write(w, 200, map[string]string{"summary": result})
	}
}
