package activities

import (
	"context"
	"encoding/json"
	"net/url"
	"strings"
	"time"
)

const externalMetadataKey = "_externalActivity"

// ExternalActivity is the state supplied by a scoped external provider.
// Progress is a percentage from 0 to 100. Time-based activities expire at ExpiresAt.
type ExternalActivity struct {
	ExternalID  string         `json:"externalId,omitempty"`
	Archetype   string         `json:"archetype"`
	Type        string         `json:"type"`
	Title       string         `json:"title"`
	Description string         `json:"description,omitempty"`
	Severity    string         `json:"severity,omitempty"`
	State       string         `json:"state,omitempty"`
	StatusText  string         `json:"statusText,omitempty"`
	Progress    *float64       `json:"progress,omitempty"`
	ExpiresAt   *time.Time     `json:"expiresAt,omitempty"`
	Icon        any            `json:"icon,omitempty"`
	Links       []Link         `json:"links,omitempty"`
	Actions     []Action       `json:"actions,omitempty"`
	Metadata    map[string]any `json:"metadata,omitempty"`
}

type Link struct {
	Label string `json:"label"`
	URL   string `json:"url"`
}

func validURL(raw string) bool {
	if safeTarget(raw) {
		return true
	}
	u, err := url.Parse(raw)
	return err == nil && (u.Scheme == "http" || u.Scheme == "https") && u.Host != "" && u.User == nil && !strings.ContainsAny(raw, "\r\n")
}
func validAction(a Action) bool {
	if strings.TrimSpace(a.Label) == "" || len(a.Label) > 80 || len(a.Target) > 2048 || len(a.URL) > 2048 {
		return false
	}
	switch a.Type {
	case "":
		return safeTarget(a.Target)
	case "open-url", "webhook":
		return validURL(a.URL)
	case "dashwise-internal":
		return safeTarget(a.Target)
	case "integration-action":
		return strings.TrimSpace(a.IntegrationID) != "" && strings.TrimSpace(a.ActionID) != ""
	default:
		return false
	}
}

// UpsertExternal creates or replaces one activity for an owner and persistent external ID.
func (s *Store) UpsertExternal(ctx context.Context, owner, externalID string, in ExternalActivity) (Record, bool, error) {
	externalID = strings.TrimSpace(externalID)
	if externalID == "" || len(externalID) > 256 || (in.ExternalID != "" && in.ExternalID != externalID) || len(in.StatusText) > 2000 {
		return Record{}, false, ErrInvalid
	}
	switch in.Archetype {
	case "condition":
		if in.State != "" || in.Progress != nil || in.ExpiresAt != nil {
			return Record{}, false, ErrInvalid
		}
	case "process":
		switch in.State {
		case "running", "paused", "completed", "failed", "cancelled":
		default:
			return Record{}, false, ErrInvalid
		}
		if in.ExpiresAt != nil || (in.Progress != nil && (*in.Progress < 0 || *in.Progress > 100)) {
			return Record{}, false, ErrInvalid
		}
	case "time":
		if in.ExpiresAt == nil || in.ExpiresAt.IsZero() || in.State != "" || in.Progress != nil {
			return Record{}, false, ErrInvalid
		}
	default:
		return Record{}, false, ErrInvalid
	}
	for _, link := range in.Links {
		if strings.TrimSpace(link.Label) == "" || len(link.Label) > 80 || len(link.URL) > 2048 || !validURL(link.URL) {
			return Record{}, false, ErrInvalid
		}
	}
	for _, a := range in.Actions {
		if !validAction(a) {
			return Record{}, false, ErrInvalid
		}
	}
	in.ExternalID = externalID
	// Reuse metadata validation and size limits, including for action parameters and icons.
	b, err := json.Marshal(in)
	if err != nil {
		return Record{}, false, ErrInvalid
	}
	var payload map[string]any
	if json.Unmarshal(b, &payload) != nil {
		return Record{}, false, ErrInvalid
	}
	return s.Publish(ctx, owner, Input{Source: "external", Type: in.Type, Title: in.Title, Description: in.Description, Severity: in.Severity, IdempotencyKey: externalID, Current: true, Metadata: map[string]any{externalMetadataKey: payload}})
}

// ClearExternal removes the owner's activity for an external ID. It is idempotent.
func (s *Store) ClearExternal(ctx context.Context, owner, externalID string) (bool, error) {
	externalID = strings.TrimSpace(externalID)
	if strings.TrimSpace(owner) == "" || externalID == "" || len(externalID) > 256 {
		return false, ErrInvalid
	}
	return s.Clear(ctx, owner, "external", "", externalID)
}
