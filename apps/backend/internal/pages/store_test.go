package pages

import (
	"context"
	"path/filepath"
	"testing"

	"github.com/andreasmolnardev/dashwise/packages/foundation"
)

func TestEnsureHomeCreatesDefaultAndPreservesExistingConfig(t *testing.T) {
	ctx := context.Background()
	db, err := foundation.OpenSQLite(ctx, foundation.SQLiteOptions{Path: filepath.Join(t.TempDir(), "pages.sqlite")})
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	store, err := New(db)
	if err != nil {
		t.Fatal(err)
	}
	if err := store.Initialize(ctx); err != nil {
		t.Fatal(err)
	}

	created, err := store.EnsureHome(ctx, "dev-user")
	if err != nil {
		t.Fatal(err)
	}
	if created.Config["template"] != "main" {
		t.Fatalf("default template = %v, want main", created.Config["template"])
	}
	columns, ok := created.Config["columns"].(map[string]any)
	if !ok || columns["middle"] == nil {
		t.Fatalf("default dashboard is missing its middle column: %#v", created.Config["columns"])
	}

	custom := map[string]any{"template": "custom"}
	if _, err := store.Put(ctx, "dev-user", "home", custom); err != nil {
		t.Fatal(err)
	}
	preserved, err := store.EnsureHome(ctx, "dev-user")
	if err != nil {
		t.Fatal(err)
	}
	if preserved.Config["template"] != "custom" {
		t.Fatalf("existing home config was overwritten: %#v", preserved.Config)
	}
}
