package activitiesapi

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"github.com/andreasmolnardev/dashwise/apps/backend/internal/activities"
	"github.com/andreasmolnardev/dashwise/apps/backend/internal/auth"
	"github.com/andreasmolnardev/dashwise/packages/foundation"
)

func TestExternalTokenScope(t *testing.T) {
	ctx := context.Background()
	db, err := foundation.OpenSQLite(ctx, foundation.SQLiteOptions{Path: filepath.Join(t.TempDir(), "db")})
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	s, _ := activities.New(db)
	if err = s.Initialize(ctx); err != nil {
		t.Fatal(err)
	}
	h, err := NewExternal(s, func(r *http.Request, scope string) (auth.APICredentialPrincipal, error) {
		if scope != auth.APICredentialActivitiesWriteScope {
			t.Fatalf("scope %s", scope)
		}
		switch r.Header.Get("Authorization") {
		case "Bearer good":
			return auth.APICredentialPrincipal{OwnerID: "owner"}, nil
		case "Bearer narrow":
			return auth.APICredentialPrincipal{}, auth.ErrInsufficientTokenScope
		default:
			return auth.APICredentialPrincipal{}, errors.New("invalid")
		}
	})
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		token  string
		status int
	}{{"", 401}, {"Bearer narrow", 403}, {"Bearer good", 201}, {"Bearer good", 200}} {
		req := httptest.NewRequest("PUT", "/api/v1/activities/external/test", strings.NewReader(`{"archetype":"condition","type":"alert","title":"Alert"}`))
		req.Header.Set("Authorization", tc.token)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		if w.Code != tc.status {
			t.Fatalf("%s: %d %s", tc.token, w.Code, w.Body.String())
		}
	}
}
