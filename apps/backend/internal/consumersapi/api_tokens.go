package consumersapi

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/andreasmolnardev/dashwise/apps/backend/internal/auth"
)

// APITokensHandler manages credentials using a browser session. Mount it on
// /api/v1/auth/api-credentials and /api/v1/auth/api-credentials/{id}.
func APITokensHandler(store *auth.Store) http.Handler {
	mux := http.NewServeMux()
	handle := func(w http.ResponseWriter, r *http.Request) {
		value := strings.TrimSpace(r.Header.Get("Authorization"))
		if len(value) < 7 || !strings.EqualFold(value[:7], "Bearer ") {
			tokenError(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		user, session, err := store.Validate(r.Context(), strings.TrimSpace(value[7:]))
		if err != nil || (r.Header.Get("X-Session-Id") != "" && strings.TrimSpace(r.Header.Get("X-Session-Id")) != session.ID) {
			tokenError(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		switch r.Method {
		case http.MethodGet:
			credentials, err := store.ListAPICredentials(r.Context(), user.ID)
			if err != nil {
				tokenError(w, 500, "could not list API credentials")
				return
			}
			tokenJSON(w, 200, map[string]any{"credentials": credentials})
		case http.MethodPost:
			var input struct {
				Name          string    `json:"name"`
				ExpiresInDays int       `json:"expiresInDays"`
				Scopes        *[]string `json:"scopes"`
			}
			dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20))
			dec.DisallowUnknownFields()
			if err := dec.Decode(&input); err != nil {
				tokenError(w, 400, "invalid request")
				return
			}
			scopes := []string{auth.APICredentialResourceReadScope}
			if input.Scopes != nil {
				scopes = *input.Scopes
			}
			created, err := store.CreateScopedAPICredential(r.Context(), user.ID, input.Name, input.ExpiresInDays, scopes)
			if errors.Is(err, auth.ErrInvalidInput) {
				tokenError(w, 400, "invalid name, expiry, or scopes")
				return
			}
			if err != nil {
				tokenError(w, 500, "could not create API credential")
				return
			}
			tokenJSON(w, http.StatusCreated, created)
		case http.MethodDelete:
			err := store.RevokeAPICredential(r.Context(), user.ID, r.PathValue("id"))
			if errors.Is(err, auth.ErrAPICredentialNotFound) {
				tokenError(w, 404, "API credential not found")
				return
			}
			if err != nil {
				tokenError(w, 500, "could not revoke API credential")
				return
			}
			w.WriteHeader(http.StatusNoContent)
		}
	}
	mux.HandleFunc("GET /api/v1/auth/api-credentials", handle)
	mux.HandleFunc("POST /api/v1/auth/api-credentials", handle)
	mux.HandleFunc("DELETE /api/v1/auth/api-credentials/{id}", handle)
	return mux
}
func tokenJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
func tokenError(w http.ResponseWriter, status int, message string) {
	tokenJSON(w, status, map[string]string{"error": message})
}
