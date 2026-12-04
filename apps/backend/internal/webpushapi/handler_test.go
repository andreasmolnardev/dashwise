package webpushapi

import (
	"context"
	"github.com/andreasmolnardev/dashwise/apps/backend/internal/webpush"
	"github.com/andreasmolnardev/dashwise/packages/foundation"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
)

func TestAuthenticationAndRoutes(t *testing.T) {
	db, err := foundation.OpenSQLite(context.Background(), foundation.SQLiteOptions{Path: filepath.Join(t.TempDir(), "db")})
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	store, err := webpush.New(context.Background(), db.SQL())
	if err != nil {
		t.Fatal(err)
	}
	h, err := New(store, func(r *http.Request) (string, error) { return r.Header.Get("Owner"), nil })
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		method, path, owner string
		status              int
	}{{"GET", "/api/v1/push/vapid-public-key", "", 401}, {"GET", "/api/v1/push/vapid-public-key", "alice", 200}, {"GET", "/api/v1/push/subscriptions", "alice", 200}, {"POST", "/api/v1/push/subscriptions", "alice", 400}, {"DELETE", "/api/v1/push/subscriptions/missing", "alice", 404}} {
		r := httptest.NewRequest(tc.method, tc.path, nil)
		r.Header.Set("Owner", tc.owner)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != tc.status {
			t.Errorf("%s %s: got %d want %d", tc.method, tc.path, w.Code, tc.status)
		}
	}
}
