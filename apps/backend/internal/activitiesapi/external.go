package activitiesapi

import (
	"errors"
	"net/http"
	"strings"

	"github.com/andreasmolnardev/dashwise/apps/backend/internal/activities"
	"github.com/andreasmolnardev/dashwise/apps/backend/internal/auth"
)

// TokenAuthenticator authenticates a bearer token and checks the requested scope.
type TokenAuthenticator func(*http.Request, string) (auth.APICredentialPrincipal, error)

// NewExternal creates a handler for the external activity routes. Mount it at
// /api/v1/activities/external/ ahead of the general activities handler.
func NewExternal(store *activities.Store, authenticate TokenAuthenticator) (http.Handler, error) {
	if store == nil || authenticate == nil {
		return nil, errors.New("external activities API requires a store and token authenticator")
	}
	mux := http.NewServeMux()
	owner := func(w http.ResponseWriter, r *http.Request) (string, bool) {
		principal, err := authenticate(r, auth.APICredentialActivitiesWriteScope)
		if errors.Is(err, auth.ErrInsufficientTokenScope) {
			writeError(w, http.StatusForbidden, "activities:write scope required")
			return "", false
		}
		if err != nil || strings.TrimSpace(principal.OwnerID) == "" {
			writeError(w, http.StatusUnauthorized, "authentication required")
			return "", false
		}
		return principal.OwnerID, true
	}
	upsert := func(w http.ResponseWriter, r *http.Request) {
		id, ok := owner(w, r)
		if !ok {
			return
		}
		var body activities.ExternalActivity
		if !decode(w, r, &body) {
			return
		}
		record, duplicate, err := store.UpsertExternal(r.Context(), id, r.PathValue("externalId"), body)
		if errors.Is(err, activities.ErrInvalid) {
			writeError(w, 400, "invalid activity payload")
			return
		}
		if err != nil {
			writeError(w, 500, "could not upsert activity")
			return
		}
		status := http.StatusCreated
		if duplicate {
			status = http.StatusOK
		}
		writeJSON(w, status, map[string]any{"activity": record, "duplicate": duplicate})
	}
	mux.HandleFunc("POST /api/v1/activities/external/{externalId}", upsert)
	mux.HandleFunc("PUT /api/v1/activities/external/{externalId}", upsert)
	mux.HandleFunc("DELETE /api/v1/activities/external/{externalId}", func(w http.ResponseWriter, r *http.Request) {
		id, ok := owner(w, r)
		if !ok {
			return
		}
		cleared, err := store.ClearExternal(r.Context(), id, r.PathValue("externalId"))
		if errors.Is(err, activities.ErrInvalid) {
			writeError(w, 400, "invalid external id")
			return
		}
		if err != nil {
			writeError(w, 500, "could not clear activity")
			return
		}
		writeJSON(w, 200, map[string]any{"cleared": cleared})
	})
	return mux, nil
}
