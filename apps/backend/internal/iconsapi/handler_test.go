package iconsapi

import (
	"github.com/andreasmolnardev/dashwise/apps/backend/internal/icons"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRoutes(t *testing.T) {
	h := NewHandler(icons.NewService(t.TempDir(), icons.Options{}))
	for _, tc := range []struct {
		path   string
		status int
	}{{"/api/v1/icons/discover", 400}, {"/api/v1/icons/discover?url=http://169.254.169.254", 400}, {"/api/v1/icons/cache/invalid", 404}} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest(http.MethodGet, tc.path, nil))
		if w.Code != tc.status {
			t.Fatalf("%s: %d", tc.path, w.Code)
		}
	}
}
