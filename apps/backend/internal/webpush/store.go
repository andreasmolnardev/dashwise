// Package webpush stores browser subscriptions and delivers encrypted Web Push messages.
package webpush

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"database/sql"
	"encoding/base64"
	"errors"
	"fmt"
	"net/url"
	"strings"
)

var ErrNotFound = errors.New("subscription not found")
var ErrInvalid = errors.New("invalid subscription")
var b64 = base64.RawURLEncoding

type Subscription struct {
	ID         string `json:"id"`
	Endpoint   string `json:"endpoint"`
	P256DH     string `json:"p256dh"`
	Auth       string `json:"auth"`
	DeviceName string `json:"deviceName"`
	Enabled    bool   `json:"enabled"`
}
type Store struct {
	db  *sql.DB
	key *ecdsa.PrivateKey
}

func New(ctx context.Context, db *sql.DB) (*Store, error) {
	if db == nil {
		return nil, errors.New("webpush requires a database")
	}
	for _, q := range []string{`CREATE TABLE IF NOT EXISTS webpush_keys (id INTEGER PRIMARY KEY CHECK(id=1), private_key BLOB NOT NULL)`, `CREATE TABLE IF NOT EXISTS webpush_subscriptions (id TEXT PRIMARY KEY, owner TEXT NOT NULL, endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, device_name TEXT NOT NULL, enabled INTEGER NOT NULL)`} {
		if _, err := db.ExecContext(ctx, q); err != nil {
			return nil, err
		}
	}
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return nil, err
	}
	der, err := x509.MarshalECPrivateKey(key)
	if err != nil {
		return nil, err
	}
	if _, err = db.ExecContext(ctx, `INSERT OR IGNORE INTO webpush_keys(id,private_key) VALUES(1,?)`, der); err != nil {
		return nil, err
	}
	if err = db.QueryRowContext(ctx, `SELECT private_key FROM webpush_keys WHERE id=1`).Scan(&der); err != nil {
		return nil, err
	}
	key, err = x509.ParseECPrivateKey(der)
	if err != nil || key.Curve != elliptic.P256() {
		return nil, errors.New("invalid stored VAPID key")
	}
	return &Store{db: db, key: key}, nil
}
func (s *Store) PublicKey() string {
	return b64.EncodeToString(elliptic.Marshal(elliptic.P256(), s.key.X, s.key.Y))
}
func (s *Store) Save(ctx context.Context, owner string, sub Subscription) (Subscription, error) {
	u, err := url.Parse(sub.Endpoint)
	if err != nil || u.Scheme != "https" || u.Host == "" || u.User != nil || u.Fragment != "" || strings.TrimSpace(owner) == "" || len(sub.Endpoint) > 4096 || len(sub.DeviceName) > 200 {
		return Subscription{}, ErrInvalid
	}
	p, e := b64.DecodeString(sub.P256DH)
	if e != nil {
		return Subscription{}, ErrInvalid
	}
	x, y := elliptic.Unmarshal(elliptic.P256(), p)
	if x == nil || y == nil {
		return Subscription{}, ErrInvalid
	}
	a, e := b64.DecodeString(sub.Auth)
	if e != nil || len(a) != 16 {
		return Subscription{}, ErrInvalid
	}
	id := make([]byte, 16)
	if _, err = rand.Read(id); err != nil {
		return Subscription{}, err
	}
	sub.ID = b64.EncodeToString(id)
	// A subscription endpoint belongs to exactly one account; never transfer it silently.
	_, err = s.db.ExecContext(ctx, `INSERT INTO webpush_subscriptions(id,owner,endpoint,p256dh,auth,device_name,enabled) VALUES(?,?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh,auth=excluded.auth,device_name=excluded.device_name,enabled=excluded.enabled WHERE owner=excluded.owner`, sub.ID, owner, sub.Endpoint, sub.P256DH, sub.Auth, sub.DeviceName, sub.Enabled)
	if err != nil {
		return Subscription{}, err
	}
	err = s.db.QueryRowContext(ctx, `SELECT id FROM webpush_subscriptions WHERE owner=? AND endpoint=?`, owner, sub.Endpoint).Scan(&sub.ID)
	if errors.Is(err, sql.ErrNoRows) {
		return Subscription{}, ErrInvalid
	}
	return sub, err
}
func (s *Store) List(ctx context.Context, owner string) ([]Subscription, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT id,endpoint,p256dh,auth,device_name,enabled FROM webpush_subscriptions WHERE owner=? ORDER BY device_name,id`, owner)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Subscription{}
	for rows.Next() {
		var v Subscription
		if err = rows.Scan(&v.ID, &v.Endpoint, &v.P256DH, &v.Auth, &v.DeviceName, &v.Enabled); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}
func (s *Store) Delete(ctx context.Context, owner, id string) error {
	r, err := s.db.ExecContext(ctx, `DELETE FROM webpush_subscriptions WHERE owner=? AND id=?`, owner, id)
	if err != nil {
		return err
	}
	n, err := r.RowsAffected()
	if err != nil {
		return err
	}
	if n == 0 {
		return ErrNotFound
	}
	return nil
}
func (s *Store) String() string { return fmt.Sprintf("webpush store %s", s.PublicKey()) }
