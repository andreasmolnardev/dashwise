package sdkmanager

import (
	"context"
	"database/sql"
	"errors"
	_ "modernc.org/sqlite"
	"reflect"
	"testing"
)

func TestDiffPermissions(t *testing.T) {
	d := DiffPermissions([]string{"a", "b", "a"}, []string{"b", "c"})
	if !reflect.DeepEqual(d.Added, []string{"c"}) || !reflect.DeepEqual(d.Removed, []string{"a"}) {
		t.Fatal(d)
	}
}
func TestMigrateInstancesRollback(t *testing.T) {
	db, e := sql.Open("sqlite", ":memory:")
	if e != nil {
		t.Fatal(e)
	}
	defer db.Close()
	if _, e = db.Exec(`CREATE TABLE data (id TEXT)`); e != nil {
		t.Fatal(e)
	}
	e = MigrateInstances(context.Background(), db, []string{"one", "two"}, func(ctx context.Context, tx *sql.Tx, id string) error {
		if _, err := tx.ExecContext(ctx, `INSERT INTO data VALUES (?)`, id); err != nil {
			return err
		}
		if id == "two" {
			return errors.New("failed")
		}
		return nil
	})
	if e == nil {
		t.Fatal("expected failure")
	}
	var count int
	if e = db.QueryRow(`SELECT count(*) FROM data`).Scan(&count); e != nil || count != 0 {
		t.Fatalf("count %d: %v", count, e)
	}
}
