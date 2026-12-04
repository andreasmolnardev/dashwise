package ai

import (
	"context"
	"encoding/json"
	"github.com/andreasmolnardev/dashwise/apps/backend/internal/secrets"
	"github.com/andreasmolnardev/dashwise/packages/foundation"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
)

func TestSummaryCachingAndSettings(t *testing.T) {
	ctx := context.Background()
	calls := 0
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		if r.URL.Path != "/v1/chat/completions" || r.Header.Get("Authorization") != "Bearer secret" {
			t.Errorf("unexpected request %s %s", r.URL.Path, r.Header.Get("Authorization"))
		}
		var body struct {
			Model    string              `json:"model"`
			Messages []map[string]string `json:"messages"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Model != "override" || len(body.Messages) != 2 {
			t.Errorf("unexpected body: %+v %v", body, err)
		}
		_, _ = w.Write([]byte(`{"choices":[{"message":{"content":"summary"}}]}`))
	}))
	defer server.Close()
	dir := t.TempDir()
	db, err := foundation.OpenSQLite(ctx, foundation.SQLiteOptions{Path: filepath.Join(dir, "test.db")})
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	protector, err := secrets.OpenFileProtector(filepath.Join(dir, "key"))
	if err != nil {
		t.Fatal(err)
	}
	store, err := NewStore(db.SQL(), protector, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	p, err := store.SaveProvider(ctx, "owner", "", ProviderInput{Name: "Test", BaseURL: server.URL, APIKey: "secret", DefaultModel: "default"})
	if err != nil {
		t.Fatal(err)
	}
	if err = store.SetDefaultProvider(ctx, "owner", p.ID); err != nil {
		t.Fatal(err)
	}
	if err = store.SetUseCase(ctx, "owner", "news_summary", UseCase{Enabled: true, Model: "override", TriggerMode: "auto"}); err != nil {
		t.Fatal(err)
	}
	store, err = NewStore(db.SQL(), protector, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	settings, err := store.Settings(ctx, "owner")
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, c := range settings.UseCases {
		if c.ID == "news_summary" {
			found = c.Enabled && c.Model == "override" && c.TriggerMode == "auto"
		}
	}
	if !found || settings.DefaultProviderID != p.ID {
		t.Fatalf("settings not persisted: %+v", settings)
	}
	for i := 0; i < 2; i++ {
		result, e := store.Summarize(ctx, "owner", "news_summary", "A story")
		if e != nil || result != "summary" {
			t.Fatalf("summary %q: %v", result, e)
		}
	}
	if calls != 1 {
		t.Fatalf("got %d calls", calls)
	}
	var ciphertext []byte
	if err = db.SQL().QueryRow(`SELECT api_key FROM ai_providers WHERE id=?`, p.ID).Scan(&ciphertext); err != nil || string(ciphertext) == "secret" {
		t.Fatal("key was not encrypted", err)
	}
}
