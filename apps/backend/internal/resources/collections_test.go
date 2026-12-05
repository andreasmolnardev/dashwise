package resources

import (
	"context"
	"errors"
	"path/filepath"
	"testing"

	"github.com/andreasmolnardev/dashwise/packages/foundation"
)

func openTestResourceStore(t *testing.T) (*Store, *Registry) {
	t.Helper()
	ctx := context.Background()
	db, err := foundation.OpenSQLite(ctx, foundation.SQLiteOptions{
		Path: filepath.Join(t.TempDir(), "resources.sqlite"),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	t.Cleanup(func() { _ = db.Close() })
	for _, stmt := range []string{
		`CREATE TABLE resource_types (type TEXT PRIMARY KEY, version INTEGER NOT NULL, definition_json TEXT NOT NULL, updated_at TEXT NOT NULL)`,
		`CREATE TABLE resources (id TEXT PRIMARY KEY, type TEXT NOT NULL, provider TEXT NOT NULL, provider_instance_id TEXT NOT NULL DEFAULT '', provider_resource_id TEXT NOT NULL, owner_id TEXT NOT NULL DEFAULT '', data_json TEXT NOT NULL, capabilities_json TEXT NOT NULL DEFAULT '[]', state TEXT NOT NULL DEFAULT 'current', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(owner_id, type, provider_instance_id, provider_resource_id))`,
		`CREATE TABLE change_events (sequence INTEGER PRIMARY KEY AUTOINCREMENT, resource_id TEXT NOT NULL, operation TEXT NOT NULL, created_at TEXT NOT NULL)`,
	} {
		if _, err := db.SQL().ExecContext(ctx, stmt); err != nil {
			t.Fatalf("create core table: %v", err)
		}
	}

	registry, err := NewRegistry(db)
	if err != nil {
		t.Fatalf("new registry: %v", err)
	}
	if err := registry.RegisterBuiltins(ctx); err != nil {
		t.Fatalf("register builtins: %v", err)
	}
	store, err := NewStore(db, registry)
	if err != nil {
		t.Fatalf("new store: %v", err)
	}
	if err := store.Initialize(ctx); err != nil {
		t.Fatalf("initialize store: %v", err)
	}
	return store, registry
}

func TestResourceCollectionsLifecycleAndHierarchy(t *testing.T) {
	ctx := context.Background()
	store, _ := openTestResourceStore(t)

	root, err := store.CreateCollection(ctx, "user-1", CollectionInput{
		Type: "link_group",
		Name: "Homelab",
		Icon: "mdi:server",
	})
	if err != nil {
		t.Fatalf("create root collection: %v", err)
	}
	if root.Type != "link_group" || root.Name != "Homelab" {
		t.Fatalf("unexpected root collection: %+v", root)
	}

	child, err := store.CreateCollection(ctx, "user-1", CollectionInput{
		Type:     "folder",
		ParentID: root.ID,
		Name:     "Media",
	})
	if err != nil {
		t.Fatalf("create child collection: %v", err)
	}
	if child.ParentID != root.ID {
		t.Fatalf("expected parent %q, got %q", root.ID, child.ParentID)
	}

	// Self-parenting and descendant-parenting must be rejected as cycles.
	if _, err := store.UpdateCollection(ctx, "user-1", root.ID, CollectionPatch{ParentID: &root.ID}); !errors.Is(err, ErrCollectionCycle) {
		t.Fatalf("expected ErrCollectionCycle for self-parent, got %v", err)
	}
	if _, err := store.UpdateCollection(ctx, "user-1", root.ID, CollectionPatch{ParentID: &child.ID}); !errors.Is(err, ErrCollectionCycle) {
		t.Fatalf("expected ErrCollectionCycle for descendant-parent, got %v", err)
	}

	// Cross-owner isolation.
	if _, err := store.CreateCollection(ctx, "user-2", CollectionInput{
		Type:     "folder",
		ParentID: root.ID,
		Name:     "Hijack",
	}); !errors.Is(err, ErrCollectionNotFound) {
		t.Fatalf("expected ErrCollectionNotFound for cross-owner parent, got %v", err)
	}

	// List filtered by type and parent.
	folders, err := store.ListCollections(ctx, CollectionQuery{OwnerID: "user-1", Type: "folder", ParentID: &root.ID})
	if err != nil {
		t.Fatalf("list collections: %v", err)
	}
	if len(folders) != 1 || folders[0].ID != child.ID {
		t.Fatalf("expected 1 child folder, got %+v", folders)
	}
}

func TestResourceCollectionsManyToManyAndQuery(t *testing.T) {
	ctx := context.Background()
	store, _ := openTestResourceStore(t)

	group, err := store.CreateCollection(ctx, "user-1", CollectionInput{Type: "link_group", Name: "Work"})
	if err != nil {
		t.Fatalf("create group: %v", err)
	}
	folder, err := store.CreateCollection(ctx, "user-1", CollectionInput{Type: "folder", ParentID: group.ID, Name: "Docs"})
	if err != nil {
		t.Fatalf("create folder: %v", err)
	}
	app, err := store.CreateCollection(ctx, "user-1", CollectionInput{Type: "shortcut_app", Name: "Quick Actions"})
	if err != nil {
		t.Fatalf("create app: %v", err)
	}

	r1, err := store.Upsert(ctx, Resource{
		Type: "dashwise.link", Provider: "dashwise", ProviderInstanceID: "links", ProviderResourceID: "l1", OwnerID: "user-1",
		Data: map[string]any{"title": "Grafana", "url": "https://grafana.local"},
	})
	if err != nil {
		t.Fatalf("upsert r1: %v", err)
	}
	r2, err := store.Upsert(ctx, Resource{
		Type: "dashwise.link", Provider: "dashwise", ProviderInstanceID: "links", ProviderResourceID: "l2", OwnerID: "user-1",
		Data: map[string]any{"title": "Wiki", "url": "https://wiki.local"},
	})
	if err != nil {
		t.Fatalf("upsert r2: %v", err)
	}

	// r1 belongs to both group and app (many-to-many); r2 belongs to child folder.
	if _, err := store.SetCollectionItems(ctx, "user-1", group.ID, []string{r1.ID}); err != nil {
		t.Fatalf("set group items: %v", err)
	}
	if _, err := store.AddCollectionItem(ctx, "user-1", folder.ID, r2.ID, nil); err != nil {
		t.Fatalf("add folder item: %v", err)
	}
	if _, err := store.AddCollectionItem(ctx, "user-1", app.ID, r1.ID, nil); err != nil {
		t.Fatalf("add app item: %v", err)
	}

	// Query direct members of group -> only r1.
	direct, err := store.Query(ctx, Query{OwnerID: "user-1", CollectionID: group.ID})
	if err != nil {
		t.Fatalf("query direct collection: %v", err)
	}
	if direct.Total != 1 || direct.Items[0].ID != r1.ID {
		t.Fatalf("expected only r1 in direct group query, got %+v", direct.Items)
	}

	// Query with IncludeDescendants -> r1 and r2.
	withDesc, err := store.Query(ctx, Query{OwnerID: "user-1", CollectionID: group.ID, IncludeDescendants: true})
	if err != nil {
		t.Fatalf("query descendants collection: %v", err)
	}
	if withDesc.Total != 2 {
		t.Fatalf("expected 2 items with descendants, got %d", withDesc.Total)
	}

	// Remove r1 from app; group membership stays intact.
	if err := store.RemoveCollectionItem(ctx, "user-1", app.ID, r1.ID); err != nil {
		t.Fatalf("remove app item: %v", err)
	}
	appItems, err := store.ListCollectionItems(ctx, "user-1", app.ID)
	if err != nil || len(appItems) != 0 {
		t.Fatalf("expected 0 app items, got %v (%v)", appItems, err)
	}
	groupItems, err := store.ListCollectionItems(ctx, "user-1", group.ID)
	if err != nil || len(groupItems) != 1 {
		t.Fatalf("expected 1 group item remaining, got %v (%v)", groupItems, err)
	}

	// Deleting a collection succeeds and cleans up items.
	if err := store.DeleteCollection(ctx, "user-1", group.ID); err != nil {
		t.Fatalf("delete group: %v", err)
	}
	if _, err := store.GetCollection(ctx, "user-1", group.ID); !errors.Is(err, ErrCollectionNotFound) {
		t.Fatalf("expected ErrCollectionNotFound after delete, got %v", err)
	}
}
