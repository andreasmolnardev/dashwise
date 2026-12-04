package activities

import (
	"context"
	"encoding/json"
	"path/filepath"
	"testing"
	"time"

	"github.com/andreasmolnardev/dashwise/packages/foundation"
)

func TestExternalLifecycle(t *testing.T) {
	ctx := context.Background()
	db, err := foundation.OpenSQLite(ctx, foundation.SQLiteOptions{Path: filepath.Join(t.TempDir(), "db")})
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	s, err := New(db)
	if err != nil {
		t.Fatal(err)
	}
	if err = s.Initialize(ctx); err != nil {
		t.Fatal(err)
	}
	in := ExternalActivity{Archetype: "process", Type: "backup", Title: "Backup", State: "running", Actions: []Action{{Type: "open-url", Label: "Open", URL: "https://example.com"}, {Type: "dashwise-internal", Label: "Settings", Target: "/settings"}, {Type: "integration-action", Label: "Run", IntegrationID: "i", ActionID: "run"}, {Type: "webhook", Label: "Call", URL: "https://example.com/hook"}}}
	first, duplicate, err := s.UpsertExternal(ctx, "owner", "backup-1", in)
	if err != nil || duplicate {
		t.Fatalf("create: %v %v", duplicate, err)
	}
	for _, state := range []string{"paused", "running", "completed", "failed", "cancelled"} {
		in.State = state
		in.StatusText = state
		next, dup, err := s.UpsertExternal(ctx, "owner", "backup-1", in)
		if err != nil || !dup || next.ID != first.ID || next.External.State != state {
			t.Fatalf("%s: %+v %v %v", state, next, dup, err)
		}
	}
	data, err := json.Marshal(first)
	if err != nil {
		t.Fatal(err)
	}
	var decoded Record
	if err = json.Unmarshal(data, &decoded); err != nil || len(decoded.External.Actions) != 4 || decoded.External.Actions[2].ActionID != "run" {
		t.Fatalf("actions: %s %v", data, err)
	}
	page, err := s.List(ctx, "owner", Query{})
	if err != nil || page.TotalItems != 1 {
		t.Fatalf("list: %+v %v", page, err)
	}
	if cleared, err := s.ClearExternal(ctx, "other", "backup-1"); err != nil || cleared {
		t.Fatalf("owner isolation: %v %v", cleared, err)
	}
	if cleared, err := s.ClearExternal(ctx, "owner", "backup-1"); err != nil || !cleared {
		t.Fatalf("clear: %v %v", cleared, err)
	}
	expired := time.Now().Add(-time.Hour)
	_, _, err = s.UpsertExternal(ctx, "owner", "old", ExternalActivity{Archetype: "time", Type: "event", Title: "Old", ExpiresAt: &expired})
	if err != nil {
		t.Fatal(err)
	}
	page, err = s.List(ctx, "owner", Query{})
	if err != nil || page.TotalItems != 0 {
		t.Fatalf("expired: %+v %v", page, err)
	}
}
