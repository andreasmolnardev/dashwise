// Package ai manages provider credentials, use-case configuration and summaries.
package ai

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"errors"
	"fmt"
	"net/url"
	"strings"
	"sync"
)

var ErrNotFound = errors.New("AI item not found")
var ErrInvalid = errors.New("invalid AI configuration")
var ErrDisabled = errors.New("AI use case is disabled")

type Protector interface {
	Protect([]byte) ([]byte, error)
	Reveal([]byte) ([]byte, error)
}
type Provider struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	BaseURL      string `json:"baseUrl"`
	DefaultModel string `json:"defaultModel"`
	HasAPIKey    bool   `json:"hasApiKey"`
}
type ProviderInput struct {
	Name         string `json:"name"`
	BaseURL      string `json:"baseUrl"`
	APIKey       string `json:"apiKey"`
	DefaultModel string `json:"defaultModel"`
}
type UseCase struct {
	ID          string `json:"id"`
	Label       string `json:"label"`
	Enabled     bool   `json:"enabled"`
	ProviderID  string `json:"providerId"`
	Model       string `json:"model"`
	TriggerMode string `json:"triggerMode"`
}
type Settings struct {
	DefaultProviderID string    `json:"defaultProviderId"`
	UseCases          []UseCase `json:"useCases"`
}
type Definition struct {
	ID, Label, SystemPrompt string
	Cache                   bool
}
type Registry struct {
	mu          sync.RWMutex
	definitions map[string]Definition
}

func NewRegistry() *Registry {
	r := &Registry{definitions: map[string]Definition{}}
	_ = r.Register(Definition{ID: "news_summary", Label: "News summaries", SystemPrompt: "Summarize the following news accurately and concisely.", Cache: true})
	_ = r.Register(Definition{ID: "notification_summary", Label: "Notification summaries", SystemPrompt: "Summarize the following notifications accurately and concisely."})
	return r
}
func (r *Registry) Register(d Definition) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	if strings.TrimSpace(d.ID) == "" || strings.TrimSpace(d.Label) == "" {
		return ErrInvalid
	}
	if _, ok := r.definitions[d.ID]; ok {
		return ErrInvalid
	}
	r.definitions[d.ID] = d
	return nil
}
func (r *Registry) Get(id string) (Definition, bool) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	d, ok := r.definitions[id]
	return d, ok
}
func (r *Registry) All() []Definition {
	r.mu.RLock()
	defer r.mu.RUnlock()
	out := make([]Definition, 0, len(r.definitions))
	for _, d := range r.definitions {
		out = append(out, d)
	}
	return out
}

type Store struct {
	db        *sql.DB
	protector Protector
	registry  *Registry
	client    *Client
}

// NewStore creates the package-owned SQLite tables. The protector should be an internal/secrets.FileProtector.
func NewStore(db *sql.DB, protector Protector, registry *Registry, client *Client) (*Store, error) {
	if db == nil || protector == nil {
		return nil, ErrInvalid
	}
	if registry == nil {
		registry = NewRegistry()
	}
	if client == nil {
		client = NewClient(nil)
	}
	s := &Store{db, protector, registry, client}
	_, err := db.Exec(`CREATE TABLE IF NOT EXISTS ai_providers (owner TEXT NOT NULL,id TEXT NOT NULL,name TEXT NOT NULL,base_url TEXT NOT NULL,api_key BLOB NOT NULL,model TEXT NOT NULL,PRIMARY KEY(owner,id)); CREATE TABLE IF NOT EXISTS ai_settings (owner TEXT PRIMARY KEY,default_provider TEXT NOT NULL); CREATE TABLE IF NOT EXISTS ai_use_cases (owner TEXT NOT NULL,id TEXT NOT NULL,enabled INTEGER NOT NULL,provider_id TEXT NOT NULL,model TEXT NOT NULL,trigger_mode TEXT NOT NULL,PRIMARY KEY(owner,id)); CREATE TABLE IF NOT EXISTS ai_summary_cache (owner TEXT NOT NULL,cache_key TEXT NOT NULL,summary TEXT NOT NULL,PRIMARY KEY(owner,cache_key));`)
	return s, err
}
func (s *Store) ListProviders(ctx context.Context, owner string) ([]Provider, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT id,name,base_url,model,length(api_key)>0 FROM ai_providers WHERE owner=? ORDER BY name,id`, owner)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Provider{}
	for rows.Next() {
		var p Provider
		if err = rows.Scan(&p.ID, &p.Name, &p.BaseURL, &p.DefaultModel, &p.HasAPIKey); err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}
func (s *Store) SaveProvider(ctx context.Context, owner, id string, in ProviderInput) (Provider, error) {
	u, e := url.Parse(in.BaseURL)
	if strings.TrimSpace(in.Name) == "" || strings.TrimSpace(in.DefaultModel) == "" || e != nil || u.Host == "" || (u.Scheme != "http" && u.Scheme != "https") || u.User != nil || u.RawQuery != "" || u.Fragment != "" {
		return Provider{}, ErrInvalid
	}
	var key []byte
	if id != "" {
		e = s.db.QueryRowContext(ctx, `SELECT api_key FROM ai_providers WHERE owner=? AND id=?`, owner, id).Scan(&key)
		if errors.Is(e, sql.ErrNoRows) {
			return Provider{}, ErrNotFound
		}
		if e != nil {
			return Provider{}, e
		}
	} else {
		b := make([]byte, 16)
		if _, e = rand.Read(b); e != nil {
			return Provider{}, e
		}
		id = hex.EncodeToString(b)
	}
	if in.APIKey != "" {
		key, e = s.protector.Protect([]byte(in.APIKey))
		if e != nil {
			return Provider{}, e
		}
	}
	if key == nil {
		key = []byte{}
	}
	_, e = s.db.ExecContext(ctx, `INSERT INTO ai_providers(owner,id,name,base_url,api_key,model) VALUES(?,?,?,?,?,?) ON CONFLICT(owner,id) DO UPDATE SET name=excluded.name,base_url=excluded.base_url,api_key=excluded.api_key,model=excluded.model`, owner, id, strings.TrimSpace(in.Name), strings.TrimRight(in.BaseURL, "/"), key, strings.TrimSpace(in.DefaultModel))
	return Provider{id, strings.TrimSpace(in.Name), strings.TrimRight(in.BaseURL, "/"), strings.TrimSpace(in.DefaultModel), len(key) > 0}, e
}
func (s *Store) DeleteProvider(ctx context.Context, owner, id string) error {
	tx, e := s.db.BeginTx(ctx, nil)
	if e != nil {
		return e
	}
	defer tx.Rollback()
	res, e := tx.ExecContext(ctx, `DELETE FROM ai_providers WHERE owner=? AND id=?`, owner, id)
	if e != nil {
		return e
	}
	n, e := res.RowsAffected()
	if e != nil {
		return e
	}
	if n == 0 {
		return ErrNotFound
	}
	if _, e = tx.ExecContext(ctx, `UPDATE ai_settings SET default_provider='' WHERE owner=? AND default_provider=?`, owner, id); e != nil {
		return e
	}
	if _, e = tx.ExecContext(ctx, `UPDATE ai_use_cases SET provider_id='' WHERE owner=? AND provider_id=?`, owner, id); e != nil {
		return e
	}
	return tx.Commit()
}
func (s *Store) provider(ctx context.Context, owner, id string) (Provider, string, error) {
	var p Provider
	var key []byte
	e := s.db.QueryRowContext(ctx, `SELECT id,name,base_url,model,api_key FROM ai_providers WHERE owner=? AND id=?`, owner, id).Scan(&p.ID, &p.Name, &p.BaseURL, &p.DefaultModel, &key)
	if errors.Is(e, sql.ErrNoRows) {
		return p, "", ErrNotFound
	}
	if e != nil {
		return p, "", e
	}
	if len(key) == 0 {
		return p, "", nil
	}
	plain, e := s.protector.Reveal(key)
	return p, string(plain), e
}
func (s *Store) Settings(ctx context.Context, owner string) (Settings, error) {
	out := Settings{UseCases: []UseCase{}}
	e := s.db.QueryRowContext(ctx, `SELECT default_provider FROM ai_settings WHERE owner=?`, owner).Scan(&out.DefaultProviderID)
	if e != nil && !errors.Is(e, sql.ErrNoRows) {
		return out, e
	}
	for _, d := range s.registry.All() {
		c := UseCase{ID: d.ID, Label: d.Label, TriggerMode: "manual"}
		e = s.db.QueryRowContext(ctx, `SELECT enabled,provider_id,model,trigger_mode FROM ai_use_cases WHERE owner=? AND id=?`, owner, d.ID).Scan(&c.Enabled, &c.ProviderID, &c.Model, &c.TriggerMode)
		if e != nil && !errors.Is(e, sql.ErrNoRows) {
			return out, e
		}
		out.UseCases = append(out.UseCases, c)
	}
	return out, nil
}
func (s *Store) SetDefaultProvider(ctx context.Context, owner, id string) error {
	if id != "" {
		if _, _, e := s.provider(ctx, owner, id); e != nil {
			return e
		}
	}
	_, e := s.db.ExecContext(ctx, `INSERT INTO ai_settings(owner,default_provider) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET default_provider=excluded.default_provider`, owner, id)
	return e
}
func (s *Store) SetUseCase(ctx context.Context, owner, id string, c UseCase) error {
	if _, ok := s.registry.Get(id); !ok {
		return ErrNotFound
	}
	if c.TriggerMode != "manual" && c.TriggerMode != "auto" {
		return ErrInvalid
	}
	if c.ProviderID != "" {
		if _, _, e := s.provider(ctx, owner, c.ProviderID); e != nil {
			return e
		}
	}
	_, e := s.db.ExecContext(ctx, `INSERT INTO ai_use_cases(owner,id,enabled,provider_id,model,trigger_mode) VALUES(?,?,?,?,?,?) ON CONFLICT(owner,id) DO UPDATE SET enabled=excluded.enabled,provider_id=excluded.provider_id,model=excluded.model,trigger_mode=excluded.trigger_mode`, owner, id, c.Enabled, c.ProviderID, c.Model, c.TriggerMode)
	return e
}
func (s *Store) TestProvider(ctx context.Context, owner, id string) error {
	p, key, e := s.provider(ctx, owner, id)
	if e != nil {
		return e
	}
	_, e = s.client.Complete(ctx, p.BaseURL, key, p.DefaultModel, "Reply briefly.", "Say hello.")
	return e
}
func (s *Store) Summarize(ctx context.Context, owner, id, input string) (string, error) {
	d, ok := s.registry.Get(id)
	if !ok {
		return "", ErrNotFound
	}
	if strings.TrimSpace(input) == "" {
		return "", ErrInvalid
	}
	settings, e := s.Settings(ctx, owner)
	if e != nil {
		return "", e
	}
	var c UseCase
	for _, v := range settings.UseCases {
		if v.ID == id {
			c = v
			break
		}
	}
	if !c.Enabled {
		return "", ErrDisabled
	}
	providerID := c.ProviderID
	if providerID == "" {
		providerID = settings.DefaultProviderID
	}
	p, key, e := s.provider(ctx, owner, providerID)
	if e != nil {
		return "", e
	}
	model := c.Model
	if model == "" {
		model = p.DefaultModel
	}
	hash := sha256.Sum256([]byte(fmt.Sprintf("%q\x00%q\x00%q\x00%q\x00%q\x00%q", id, p.ID, p.BaseURL, model, d.SystemPrompt, input)))
	cacheKey := hex.EncodeToString(hash[:])
	if d.Cache {
		var result string
		e = s.db.QueryRowContext(ctx, `SELECT summary FROM ai_summary_cache WHERE owner=? AND cache_key=?`, owner, cacheKey).Scan(&result)
		if e == nil {
			return result, nil
		}
		if !errors.Is(e, sql.ErrNoRows) {
			return "", e
		}
	}
	result, e := s.client.Complete(ctx, p.BaseURL, key, model, d.SystemPrompt, input)
	if e != nil {
		return "", e
	}
	if d.Cache {
		_, e = s.db.ExecContext(ctx, `INSERT OR REPLACE INTO ai_summary_cache(owner,cache_key,summary) VALUES(?,?,?)`, owner, cacheKey, result)
	}
	return result, e
}
