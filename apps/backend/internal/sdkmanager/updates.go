package sdkmanager

import (
	"context"
	"database/sql"
	"fmt"
	"sort"
)

// PermissionDiff describes the change in requested integration permissions.
type PermissionDiff struct {
	Added   []string `json:"added"`
	Removed []string `json:"removed"`
}

func DiffPermissions(installed, target []string) PermissionDiff {
	old, next := map[string]bool{}, map[string]bool{}
	for _, p := range installed {
		old[p] = true
	}
	for _, p := range target {
		next[p] = true
	}
	d := PermissionDiff{Added: []string{}, Removed: []string{}}
	for p := range next {
		if !old[p] {
			d.Added = append(d.Added, p)
		}
	}
	for p := range old {
		if !next[p] {
			d.Removed = append(d.Removed, p)
		}
	}
	sort.Strings(d.Added)
	sort.Strings(d.Removed)
	return d
}

// MigrateInstances executes each instance migration within a single transaction.
// The callback must perform all persistent changes through tx.
func MigrateInstances(ctx context.Context, db *sql.DB, ids []string, migrate func(context.Context, *sql.Tx, string) error) error {
	if db == nil || migrate == nil {
		return fmt.Errorf("database and migration callback are required")
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	for _, id := range ids {
		if err = migrate(ctx, tx, id); err != nil {
			return fmt.Errorf("migrate instance %s: %w", id, err)
		}
	}
	return tx.Commit()
}
