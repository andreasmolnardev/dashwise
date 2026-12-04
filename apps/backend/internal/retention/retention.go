// Package retention stores instance-wide retention settings and runs cleanup.
package retention

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"os"
	"strconv"
	"time"
)

type Policy struct {
	Activities    int `json:"activities"`
	Notifications int `json:"notifications"`
	Monitoring    int `json:"monitoring"`
	Logs          int `json:"logs"`
	News          int `json:"news"`
}

func Defaults() Policy { return Policy{90, 30, 30, 14, 30} }

// Caps returns configured positive limits; zero means no operator cap.
func Caps() Policy {
	read := func(key string) int {
		n, err := strconv.Atoi(os.Getenv("DASHWISE_MAX_RETENTION_DAYS_" + key))
		if err != nil || n < 1 {
			return 0
		}
		return n
	}
	return Policy{read("ACTIVITIES"), read("NOTIFICATIONS"), read("MONITORING"), read("LOGS"), read("NEWS")}
}
func (p Policy) Validate(c Policy) error {
	for _, v := range []struct {
		name      string
		days, cap int
	}{{"activities", p.Activities, c.Activities}, {"notifications", p.Notifications, c.Notifications}, {"monitoring", p.Monitoring, c.Monitoring}, {"logs", p.Logs, c.Logs}, {"news", p.News, c.News}} {
		if v.days < 1 || v.days > 3650 || (v.cap > 0 && v.days > v.cap) {
			return fmt.Errorf("%s retention must be between 1 and %d days", v.name, limit(v.cap))
		}
	}
	return nil
}
func limit(n int) int {
	if n <= 0 || n > 3650 {
		return 3650
	}
	return n
}
func clamp(p, c Policy) Policy {
	vals := []*int{&p.Activities, &p.Notifications, &p.Monitoring, &p.Logs, &p.News}
	caps := []int{c.Activities, c.Notifications, c.Monitoring, c.Logs, c.News}
	for i := range vals {
		if *vals[i] > limit(caps[i]) {
			*vals[i] = limit(caps[i])
		}
	}
	return p
}

type Store struct{ db *sql.DB }

func New(ctx context.Context, db *sql.DB) (*Store, error) {
	if db == nil {
		return nil, fmt.Errorf("retention requires a database")
	}
	_, err := db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS retention_policy (id INTEGER PRIMARY KEY CHECK(id=1), policy_json TEXT NOT NULL)`)
	if err != nil {
		return nil, err
	}
	// Aggregate pings before deletion so historical counts survive raw cleanup.
	_, err = db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS retention_monitor_uptime (monitor_id TEXT NOT NULL, day TEXT NOT NULL, status TEXT NOT NULL, samples INTEGER NOT NULL, PRIMARY KEY(monitor_id,day,status))`)
	if err != nil {
		return nil, err
	}
	return &Store{db}, nil
}
func (s *Store) Get(ctx context.Context) (Policy, error) {
	p := Defaults()
	var raw string
	err := s.db.QueryRowContext(ctx, `SELECT policy_json FROM retention_policy WHERE id=1`).Scan(&raw)
	if err != nil && err != sql.ErrNoRows {
		return p, err
	}
	if err == nil {
		if err = json.Unmarshal([]byte(raw), &p); err != nil {
			return p, err
		}
	}
	return clamp(p, Caps()), nil
}
func (s *Store) Put(ctx context.Context, p Policy) error {
	if err := p.Validate(Caps()); err != nil {
		return err
	}
	b, err := json.Marshal(p)
	if err != nil {
		return err
	}
	_, err = s.db.ExecContext(ctx, `INSERT INTO retention_policy(id,policy_json) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET policy_json=excluded.policy_json`, string(b))
	return err
}

// Cleanup deletes expired data in one transaction. Saved articles and current activities are protected.
func (s *Store) Cleanup(ctx context.Context, now time.Time) error {
	p, err := s.Get(ctx)
	if err != nil {
		return err
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	cutoff := func(days int) string {
		return now.UTC().Add(-time.Duration(days) * 24 * time.Hour).Format(time.RFC3339Nano)
	}
	queries := []struct {
		sql  string
		days int
	}{
		{`DELETE FROM activities WHERE is_current=0 AND created_at < ?`, p.Activities},
		{`DELETE FROM notification_items WHERE created_at < ?`, p.Notifications},
		{`INSERT INTO retention_monitor_uptime(monitor_id,day,status,samples) SELECT monitor_id,substr(created_at,1,10),status,count(*) FROM monitor_pings WHERE created_at < ? GROUP BY monitor_id,substr(created_at,1,10),status ON CONFLICT(monitor_id,day,status) DO UPDATE SET samples=samples+excluded.samples`, p.Monitoring},
		{`DELETE FROM monitor_pings WHERE created_at < ?`, p.Monitoring},
		{`DELETE FROM monitoring_host_history WHERE sampled_at < ?`, p.Monitoring},
		{`DELETE FROM news_articles WHERE created_at < ? AND NOT EXISTS (SELECT 1 FROM news_saved_list_items WHERE article_id=news_articles.id)`, p.News},
	}
	for _, q := range queries {
		if _, err = tx.ExecContext(ctx, q.sql, cutoff(q.days)); err != nil {
			return fmt.Errorf("retention cleanup: %w", err)
		}
	}
	return tx.Commit()
}
