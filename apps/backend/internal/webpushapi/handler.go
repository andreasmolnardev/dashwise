// Package webpushapi exposes authenticated browser push subscription endpoints.
package webpushapi

import (
	"encoding/json"
	"errors"
	"github.com/andreasmolnardev/dashwise/apps/backend/internal/resourceapi"
	"github.com/andreasmolnardev/dashwise/apps/backend/internal/webpush"
	"net/http"
	"strings"
)

func New(store *webpush.Store, auth resourceapi.Authenticate) (http.Handler, error) {
	if store == nil || auth == nil {
		return nil, errors.New("webpush API requires a store and authenticator")
	}
	mux := http.NewServeMux()
	handler := func(fn func(http.ResponseWriter, *http.Request, string)) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			owner, err := auth(r)
			if err != nil || strings.TrimSpace(owner) == "" {
				write(w, 401, map[string]string{"error": "authentication required"})
				return
			}
			fn(w, r, owner)
		}
	}
	mux.HandleFunc("GET /api/v1/push/vapid-public-key", handler(func(w http.ResponseWriter, r *http.Request, owner string) {
		write(w, 200, map[string]string{"publicKey": store.PublicKey()})
	}))
	mux.HandleFunc("GET /api/v1/push/subscriptions", handler(func(w http.ResponseWriter, r *http.Request, owner string) {
		v, err := store.List(r.Context(), owner)
		if err != nil {
			fail(w, err)
			return
		}
		write(w, 200, v)
	}))
	mux.HandleFunc("POST /api/v1/push/subscriptions", handler(func(w http.ResponseWriter, r *http.Request, owner string) {
		var v webpush.Subscription
		r.Body = http.MaxBytesReader(w, r.Body, 16384)
		if json.NewDecoder(r.Body).Decode(&v) != nil {
			write(w, 400, map[string]string{"error": "invalid request body"})
			return
		}
		v, err := store.Save(r.Context(), owner, v)
		if err != nil {
			fail(w, err)
			return
		}
		write(w, 200, v)
	}))
	mux.HandleFunc("DELETE /api/v1/push/subscriptions/{id}", handler(func(w http.ResponseWriter, r *http.Request, owner string) {
		if err := store.Delete(r.Context(), owner, r.PathValue("id")); err != nil {
			fail(w, err)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}))
	return mux, nil
}
func write(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
func fail(w http.ResponseWriter, err error) {
	status := 500
	msg := "push operation failed"
	if errors.Is(err, webpush.ErrInvalid) {
		status = 400
		msg = err.Error()
	} else if errors.Is(err, webpush.ErrNotFound) {
		status = 404
		msg = err.Error()
	}
	write(w, status, map[string]string{"error": msg})
}
