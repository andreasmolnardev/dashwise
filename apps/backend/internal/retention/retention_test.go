package retention

import (
	"context"
	"github.com/andreasmolnardev/dashwise/packages/foundation"
	"testing"
	"time"
)

func TestCleanupAndCaps(t *testing.T) {
	ctx := context.Background()
	db, err := foundation.OpenSQLite(ctx, foundation.SQLiteOptions{Path: t.TempDir() + "/test.sqlite"})
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	for _, q := range []string{`CREATE TABLE activities(id TEXT, is_current INTEGER, created_at TEXT)`, `CREATE TABLE notification_items(created_at TEXT)`, `CREATE TABLE monitor_pings(monitor_id TEXT,status TEXT,created_at TEXT)`, `CREATE TABLE monitoring_host_history(sampled_at TEXT)`, `CREATE TABLE news_articles(id TEXT,created_at TEXT)`, `CREATE TABLE news_saved_list_items(article_id TEXT)`, `INSERT INTO activities VALUES('active',1,'2020-01-01'),('done',0,'2020-01-01')`, `INSERT INTO news_articles VALUES('saved','2020-01-01'),('old','2020-01-01')`, `INSERT INTO news_saved_list_items VALUES('saved')`, `INSERT INTO monitor_pings VALUES('m','healthy','2020-01-01')`} {
		if _, err := db.SQL().ExecContext(ctx, q); err != nil {
			t.Fatal(err)
		}
	}
	s, err := New(ctx, db.SQL())
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("DASHWISE_MAX_RETENTION_DAYS_ACTIVITIES", "10")
	if err := s.Put(ctx, Defaults()); err == nil {
		t.Fatal("expected cap rejection")
	}
	p, err := s.Get(ctx)
	if err != nil || p.Activities != 10 {
		t.Fatalf("cap: %+v %v", p, err)
	}
	if err := s.Cleanup(ctx, time.Now()); err != nil {
		t.Fatal(err)
	}
	for _, q := range []string{`SELECT count(*) FROM activities WHERE id='active'`, `SELECT count(*) FROM news_articles WHERE id='saved'`, `SELECT samples FROM retention_monitor_uptime WHERE monitor_id='m'`} {
		var n int
		if err := db.SQL().QueryRowContext(ctx, q).Scan(&n); err != nil || n != 1 {
			t.Fatalf("%s: %d %v", q, n, err)
		}
	}
	for _, q := range []string{`SELECT count(*) FROM activities WHERE id='done'`, `SELECT count(*) FROM news_articles WHERE id='old'`, `SELECT count(*) FROM monitor_pings`} {
		var n int
		if err := db.SQL().QueryRowContext(ctx, q).Scan(&n); err != nil || n != 0 {
			t.Fatalf("%s: %d %v", q, n, err)
		}
	}
}
