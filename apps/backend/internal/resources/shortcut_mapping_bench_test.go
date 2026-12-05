package resources

import (
	"context"
	"encoding/json"
	"fmt"
	"path/filepath"
	"testing"
	"time"

	"github.com/andreasmolnardev/dashwise/packages/foundation"
)

var benchMappings = map[string]ShortcutMapping{
	"dashwise.link": {
		TitleField:    "title",
		SubtitleField: "description",
		IconField:     "icon",
		URLField:      "url",
		DefaultAction: "launch",
	},
	"monitoring.service": {
		TitleField:    "name",
		SubtitleField: "status",
		IconField:     "icon",
		URLField:      "url",
		DefaultAction: "launch",
	},
	"monitoring.host": {
		TitleField:    "name",
		SubtitleField: "hostname",
		IconField:     "icon",
		DefaultAction: "open",
	},
}

func projectDeclarative(resourceID, resourceType string, data map[string]any, pinned bool) ShortcutProjection {
	m, ok := benchMappings[resourceType]
	if !ok {
		return projectStandardized(resourceID, resourceType, data, pinned)
	}
	return ShortcutProjection{
		ResourceID:   resourceID,
		ResourceType: resourceType,
		Title:        strField(data, m.TitleField),
		Subtitle:     strField(data, m.SubtitleField),
		Icon:         strField(data, m.IconField),
		URL:          strField(data, m.URLField),
		Action:       m.DefaultAction,
		Pinned:       pinned,
	}
}

func projectStandardized(resourceID, resourceType string, data map[string]any, pinned bool) ShortcutProjection {
	return ShortcutProjection{
		ResourceID:   resourceID,
		ResourceType: resourceType,
		Title:        strField(data, "title"),
		Subtitle:     strField(data, "subtitle"),
		Icon:         strField(data, "icon"),
		URL:          strField(data, "url"),
		Action:       strField(data, "action"),
		Pinned:       pinned,
	}
}

func strField(m map[string]any, key string) string {
	if key == "" {
		return ""
	}
	if v, ok := m[key].(string); ok {
		return v
	}
	return ""
}

func setupShortcutBenchDB(b *testing.B, totalResources, enabledShortcuts int) *foundation.DB {
	b.Helper()
	ctx := context.Background()
	db, err := foundation.OpenSQLite(ctx, foundation.SQLiteOptions{
		Path: filepath.Join(b.TempDir(), "bench.sqlite"),
	})
	if err != nil {
		b.Fatalf("open sqlite: %v", err)
	}
	b.Cleanup(func() { _ = db.Close() })

	for _, stmt := range []string{
		`CREATE TABLE resources (
			id TEXT PRIMARY KEY,
			type TEXT NOT NULL,
			provider TEXT NOT NULL,
			provider_instance_id TEXT NOT NULL DEFAULT '',
			provider_resource_id TEXT NOT NULL,
			owner_id TEXT NOT NULL DEFAULT '',
			data_json TEXT NOT NULL,
			capabilities_json TEXT NOT NULL DEFAULT '[]',
			state TEXT NOT NULL DEFAULT 'current',
			created_at TEXT NOT NULL,
			updated_at TEXT NOT NULL
		)`,
		`CREATE INDEX resources_by_owner ON resources(owner_id, type)`,
		`CREATE TABLE resource_shortcuts (
			owner_id TEXT NOT NULL,
			resource_id TEXT NOT NULL,
			enabled INTEGER NOT NULL DEFAULT 0,
			pinned INTEGER NOT NULL DEFAULT 0,
			usage_stats_json TEXT NOT NULL DEFAULT '[]',
			updated_at TEXT NOT NULL,
			PRIMARY KEY (owner_id, resource_id)
		)`,
		`CREATE INDEX resource_shortcuts_enabled ON resource_shortcuts(owner_id, enabled, pinned)`,
	} {
		if _, err := db.SQL().ExecContext(ctx, stmt); err != nil {
			b.Fatalf("create table: %v", err)
		}
	}

	tx, err := db.SQL().BeginTx(ctx, nil)
	if err != nil {
		b.Fatalf("begin tx: %v", err)
	}
	resStmt, err := tx.PrepareContext(ctx, `
		INSERT INTO resources(id, type, provider, provider_instance_id, provider_resource_id, owner_id, data_json, capabilities_json, state, created_at, updated_at)
		VALUES(?, ?, 'dashwise', 'bench', ?, 'user-1', ?, '["list","detail","search"]', 'current', ?, ?)`)
	if err != nil {
		b.Fatalf("prepare resource insert: %v", err)
	}
	scStmt, err := tx.PrepareContext(ctx, `
		INSERT INTO resource_shortcuts(owner_id, resource_id, enabled, pinned, usage_stats_json, updated_at)
		VALUES('user-1', ?, 1, ?, '[]', ?)`)
	if err != nil {
		b.Fatalf("prepare shortcut insert: %v", err)
	}

	now := time.Now().UTC().Format(time.RFC3339Nano)
	types := []string{"dashwise.link", "monitoring.service", "monitoring.host"}
	for i := 0; i < totalResources; i++ {
		id := fmt.Sprintf("res-%06d", i)
		typ := types[i%len(types)]
		payload := map[string]any{
			"title":       fmt.Sprintf("Item %d", i),
			"name":        fmt.Sprintf("Item %d", i),
			"subtitle":    fmt.Sprintf("Subtitle %d", i),
			"description": fmt.Sprintf("Subtitle %d", i),
			"status":      "up",
			"hostname":    fmt.Sprintf("host-%d.local", i),
			"icon":        "mdi:link",
			"url":         fmt.Sprintf("https://service-%d.local", i),
			"action":      "launch",
		}
		raw, _ := json.Marshal(payload)
		if _, err := resStmt.ExecContext(ctx, id, typ, id, string(raw), now, now); err != nil {
			b.Fatalf("insert resource %d: %v", i, err)
		}
		if i < enabledShortcuts {
			pinned := 0
			if i%5 == 0 {
				pinned = 1
			}
			if _, err := scStmt.ExecContext(ctx, id, pinned, now); err != nil {
				b.Fatalf("insert shortcut %d: %v", i, err)
			}
		}
	}
	_ = resStmt.Close()
	_ = scStmt.Close()
	if err := tx.Commit(); err != nil {
		b.Fatalf("commit seed: %v", err)
	}
	return db
}

func BenchmarkShortcutMapping(b *testing.B) {
	ctx := context.Background()
	totals := []int{100, 1000, 10000}
	shortcutCounts := []int{10, 100, 500}

	for _, total := range totals {
		for _, shortcuts := range shortcutCounts {
			if shortcuts > total {
				continue
			}
			db := setupShortcutBenchDB(b, total, shortcuts)
			query := `
				SELECT r.id, r.type, r.data_json, rs.pinned
				FROM resource_shortcuts rs
				JOIN resources r ON r.id = rs.resource_id
				WHERE rs.owner_id = 'user-1' AND rs.enabled = 1
				ORDER BY rs.pinned DESC, r.id ASC`

			b.Run(fmt.Sprintf("total=%d/shortcuts=%d/declarative", total, shortcuts), func(b *testing.B) {
				b.ReportAllocs()
				for i := 0; i < b.N; i++ {
					rows, err := db.SQL().QueryContext(ctx, query)
					if err != nil {
						b.Fatal(err)
					}
					out := make([]ShortcutProjection, 0, shortcuts)
					for rows.Next() {
						var id, typ, dataJSON string
						var pinned int
						if err := rows.Scan(&id, &typ, &dataJSON, &pinned); err != nil {
							b.Fatal(err)
						}
						var data map[string]any
						if err := json.Unmarshal([]byte(dataJSON), &data); err != nil {
							b.Fatal(err)
						}
						out = append(out, projectDeclarative(id, typ, data, pinned == 1))
					}
					_ = rows.Close()
					if len(out) != shortcuts {
						b.Fatalf("expected %d shortcuts, got %d", shortcuts, len(out))
					}
				}
			})

			b.Run(fmt.Sprintf("total=%d/shortcuts=%d/standardized", total, shortcuts), func(b *testing.B) {
				b.ReportAllocs()
				for i := 0; i < b.N; i++ {
					rows, err := db.SQL().QueryContext(ctx, query)
					if err != nil {
						b.Fatal(err)
					}
					out := make([]ShortcutProjection, 0, shortcuts)
					for rows.Next() {
						var id, typ, dataJSON string
						var pinned int
						if err := rows.Scan(&id, &typ, &dataJSON, &pinned); err != nil {
							b.Fatal(err)
						}
						var data map[string]any
						if err := json.Unmarshal([]byte(dataJSON), &data); err != nil {
							b.Fatal(err)
						}
						out = append(out, projectStandardized(id, typ, data, pinned == 1))
					}
					_ = rows.Close()
					if len(out) != shortcuts {
						b.Fatalf("expected %d shortcuts, got %d", shortcuts, len(out))
					}
				}
			})
		}
	}
}
