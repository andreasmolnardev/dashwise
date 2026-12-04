package auth

import (
	"context"
	"errors"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"github.com/andreasmolnardev/dashwise/packages/foundation"
)

type testProtector struct{}

func (testProtector) Protect(b []byte) ([]byte, error) { return b, nil }
func (testProtector) Reveal(b []byte) ([]byte, error)  { return b, nil }

func TestScopedCredentialLifecycle(t *testing.T) {
	ctx := context.Background()
	db, err := foundation.OpenSQLite(ctx, foundation.SQLiteOptions{Path: filepath.Join(t.TempDir(), "test.db")})
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	store, err := NewStore(db, Options{TOTPProtector: testProtector{}})
	if err != nil {
		t.Fatal(err)
	}
	if err = store.Initialize(ctx); err != nil {
		t.Fatal(err)
	}
	user, err := store.LoginExternal(ctx, "issuer", "subject", "test@example.com", "Test")
	if err != nil {
		t.Fatal(err)
	}
	for _, scopes := range [][]string{nil, {}, {"unknown"}, {APICredentialMCPScope, APICredentialMCPScope}} {
		if _, err := store.CreateScopedAPICredential(ctx, user.ID, "test", 30, scopes); !errors.Is(err, ErrInvalidInput) {
			t.Fatalf("scopes %v: got %v", scopes, err)
		}
	}
	created, err := store.CreateScopedAPICredential(ctx, user.ID, "test", 30, []string{APICredentialMCPScope, APICredentialRSSReadScope})
	if err != nil {
		t.Fatal(err)
	}
	r := httptest.NewRequest("GET", "/", nil)
	r.Header.Set("Authorization", "Bearer "+created.Token)
	principal, err := store.RequireTokenScope(r, APICredentialMCPScope)
	if err != nil || principal.OwnerID != user.ID {
		t.Fatalf("scope check: %+v %v", principal, err)
	}
	if _, err := store.RequireTokenScope(r, APICredentialActivitiesWriteScope); !errors.Is(err, ErrInsufficientTokenScope) {
		t.Fatalf("missing scope: %v", err)
	}
	listed, err := store.ListAPICredentials(ctx, user.ID)
	if err != nil || len(listed) != 1 || len(listed[0].Scopes) != 2 {
		t.Fatalf("list: %+v %v", listed, err)
	}
	if err := store.RevokeAPICredential(ctx, user.ID, created.Credential.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := store.RequireTokenScope(r, APICredentialMCPScope); !errors.Is(err, ErrInvalidAPICredential) {
		t.Fatalf("revoked token: %v", err)
	}
	legacy, err := store.CreateAPICredential(ctx, user.ID, "legacy", 30)
	if err != nil {
		t.Fatal(err)
	}
	if len(legacy.Credential.Scopes) != 1 || legacy.Credential.Scopes[0] != APICredentialResourceReadScope {
		t.Fatalf("legacy scopes: %v", legacy.Credential.Scopes)
	}
}
