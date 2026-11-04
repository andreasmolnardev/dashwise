package links

import (
	"context"
	"path/filepath"
	"testing"

	"github.com/andreasmolnardev/dashwise/packages/foundation"
)

func newTestLinksStore(t *testing.T) *Store {
	t.Helper()
	ctx := context.Background()
	db, err := foundation.OpenSQLite(ctx, foundation.SQLiteOptions{Path: filepath.Join(t.TempDir(), "links.sqlite")})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	store, err := New(db)
	if err != nil {
		t.Fatal(err)
	}
	if err := store.Initialize(ctx); err != nil {
		t.Fatal(err)
	}
	return store
}

func TestEnsureDevelopmentDefaultLinksSeedsHomeOnce(t *testing.T) {
	ctx := context.Background()
	store := newTestLinksStore(t)

	if err := store.EnsureDevelopmentDefaultLinks(ctx, "dev-user"); err != nil {
		t.Fatal(err)
	}
	var collectionID string
	if err := store.db.QueryRowContext(ctx, `SELECT id FROM links_collections WHERE owner_id=? AND type='home'`, "dev-user").Scan(&collectionID); err != nil {
		t.Fatal(err)
	}
	items, err := storedLinkTitles(ctx, store, "dev-user", collectionID)
	if err != nil {
		t.Fatal(err)
	}
	if len(items) != 4 {
		t.Fatalf("starter link count = %d, want 4", len(items))
	}
	if items[0] != "Google" || items[1] != "YouTube" || items[2] != "GitHub" || items[3] != "Wikipedia" {
		t.Fatalf("unexpected starter links: %#v", items)
	}

	if err := store.EnsureDevelopmentDefaultLinks(ctx, "dev-user"); err != nil {
		t.Fatal(err)
	}
	if _, err := store.db.ExecContext(ctx, `DELETE FROM link_items WHERE owner_id=? AND list_id=?`, "dev-user", collectionID); err != nil {
		t.Fatal(err)
	}
	if err := store.EnsureDevelopmentDefaultLinks(ctx, "dev-user"); err != nil {
		t.Fatal(err)
	}
	items, err = storedLinkTitles(ctx, store, "dev-user", collectionID)
	if err != nil {
		t.Fatal(err)
	}
	if len(items) != 0 {
		t.Fatalf("deleted starter links were unexpectedly re-seeded: %#v", items)
	}
}

func storedLinkTitles(ctx context.Context, store *Store, owner, collectionID string) ([]string, error) {
	rows, err := store.db.QueryContext(ctx, `SELECT title FROM link_items WHERE owner_id=? AND list_id=? ORDER BY position`, owner, collectionID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var titles []string
	for rows.Next() {
		var title string
		if err := rows.Scan(&title); err != nil {
			return nil, err
		}
		titles = append(titles, title)
	}
	return titles, rows.Err()
}

func TestEnsureDevelopmentDefaultLinksPreservesExistingHomeItems(t *testing.T) {
	ctx := context.Background()
	store := newTestLinksStore(t)
	collectionID, err := newID()
	if err != nil {
		t.Fatal(err)
	}
	now := timestamp()
	if _, err := store.db.ExecContext(ctx, `INSERT INTO links_collections(id,owner_id,name,type,created_at,updated_at) VALUES(?,?,'Home','home',?,?)`, collectionID, "existing-user", now, now); err != nil {
		t.Fatal(err)
	}
	if _, err := store.db.ExecContext(ctx, `INSERT INTO link_items(id,owner_id,list_id,url,title,created_at,updated_at) VALUES(?,?,?,'https://example.com','My existing link',?,?)`, "existing-item", "existing-user", collectionID, now, now); err != nil {
		t.Fatal(err)
	}

	if err := store.EnsureDevelopmentDefaultLinks(ctx, "existing-user"); err != nil {
		t.Fatal(err)
	}
	items, err := storedLinkTitles(ctx, store, "existing-user", collectionID)
	if err != nil {
		t.Fatal(err)
	}
	if len(items) != 1 || items[0] != "My existing link" {
		t.Fatalf("existing Home links were changed: %#v", items)
	}
}
