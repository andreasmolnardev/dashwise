package webpush

import (
	"context"
	"crypto/ecdh"
	"crypto/rand"
	"github.com/andreasmolnardev/dashwise/packages/foundation"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
)

func testStore(t *testing.T) *Store {
	t.Helper()
	db, err := foundation.OpenSQLite(context.Background(), foundation.SQLiteOptions{Path: filepath.Join(t.TempDir(), "test.sqlite")})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	s, err := New(context.Background(), db.SQL())
	if err != nil {
		t.Fatal(err)
	}
	return s
}
func testSubscription(t *testing.T, endpoint string) Subscription {
	t.Helper()
	key, err := ecdh.P256().GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	auth := make([]byte, 16)
	if _, err = rand.Read(auth); err != nil {
		t.Fatal(err)
	}
	return Subscription{Endpoint: endpoint, P256DH: b64.EncodeToString(key.PublicKey().Bytes()), Auth: b64.EncodeToString(auth), DeviceName: "browser", Enabled: true}
}
func TestKeyPersistenceAndCRUD(t *testing.T) {
	ctx := context.Background()
	s := testStore(t)
	again, err := New(ctx, s.db)
	if err != nil || again.PublicKey() != s.PublicKey() {
		t.Fatalf("key not persisted: %v", err)
	}
	sub, err := s.Save(ctx, "alice", testSubscription(t, "https://push.example/test"))
	if err != nil {
		t.Fatal(err)
	}
	sub.DeviceName = "updated"
	updated, err := s.Save(ctx, "alice", sub)
	if err != nil || updated.ID != sub.ID {
		t.Fatalf("upsert: %+v %v", updated, err)
	}
	list, err := s.List(ctx, "alice")
	if err != nil || len(list) != 1 || list[0].DeviceName != "updated" {
		t.Fatalf("list: %+v %v", list, err)
	}
	if _, err = s.Save(ctx, "bob", sub); err != ErrInvalid {
		t.Fatalf("cross-owner save: %v", err)
	}
	if err = s.Delete(ctx, "bob", sub.ID); err != ErrNotFound {
		t.Fatalf("cross-owner delete: %v", err)
	}
	if err = s.Delete(ctx, "alice", sub.ID); err != nil {
		t.Fatal(err)
	}
	list, err = s.List(ctx, "alice")
	if err != nil || len(list) != 0 {
		t.Fatalf("delete: %v %v", list, err)
	}
}
func TestExpiredAndForeground(t *testing.T) {
	ctx := context.Background()
	s := testStore(t)
	calls := 0
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		if r.Header.Get("Content-Encoding") != "aes128gcm" || r.Header.Get("Authorization") == "" {
			t.Error("missing push headers")
		}
		w.WriteHeader(http.StatusGone)
	}))
	defer server.Close()
	_, err := s.Save(ctx, "alice", testSubscription(t, server.URL))
	if err != nil {
		t.Fatal(err)
	}
	sender := NewSender(s, "mailto:admin@example.com", func(string) bool { return true })
	sender.Client = server.Client()
	if err = sender.Send(ctx, "alice", Notification{Title: "test"}); err != nil || calls != 0 {
		t.Fatalf("foreground: %v calls=%d", err, calls)
	}
	sender.ActiveSession = func(string) bool { return false }
	if err = sender.Send(ctx, "alice", Notification{Title: "test"}); err != nil {
		t.Fatal(err)
	}
	list, err := s.List(ctx, "alice")
	if err != nil || calls != 1 || len(list) != 0 {
		t.Fatalf("cleanup: %v calls=%d list=%v", err, calls, list)
	}
}
