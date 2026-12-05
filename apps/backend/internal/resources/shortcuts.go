package resources

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"strings"
	"time"
)

// ResourceShortcutState holds user-owned shortcut preferences for a resource,
// stored in the resource_shortcuts overlay table so provider syncs never clobber it.
type ResourceShortcutState struct {
	ResourceID string           `json:"resourceId"`
	Enabled    bool             `json:"enabled"`
	Pinned     bool             `json:"pinned"`
	UsageStats []map[string]any `json:"usageStats,omitempty"`
	UpdatedAt  time.Time        `json:"updatedAt"`
}

// ResourceShortcutPatch updates a resource's shortcut overlay state.
type ResourceShortcutPatch struct {
	Enabled *bool `json:"enabled,omitempty"`
	Pinned  *bool `json:"pinned,omitempty"`
}

// ShortcutProjection is a uniform launcher shortcut projected from a resource
// using its Definition.Shortcut declarative mapping (with standard field fallback).
type ShortcutProjection struct {
	ResourceID         string    `json:"resourceId"`
	ResourceType       string    `json:"resourceType"`
	Provider           string    `json:"provider,omitempty"`
	ProviderInstanceID string    `json:"providerInstanceId,omitempty"`
	ProviderResourceID string    `json:"providerResourceId,omitempty"`
	Title              string    `json:"title"`
	Subtitle           string    `json:"subtitle,omitempty"`
	Icon               string    `json:"icon,omitempty"`
	URL                string    `json:"url,omitempty"`
	Action             string    `json:"action,omitempty"`
	Pinned             bool      `json:"pinned"`
	UsageCount         int       `json:"usageCount"`
	UpdatedAt          time.Time `json:"updatedAt,omitempty"`
}

// SetResourceShortcut upserts user-owned shortcut state for an owner's resource.
func (s *Store) SetResourceShortcut(ctx context.Context, ownerID, resourceID string, patch ResourceShortcutPatch) (ResourceShortcutState, error) {
	if strings.TrimSpace(ownerID) == "" || strings.TrimSpace(resourceID) == "" {
		return ResourceShortcutState{}, ErrNotFound
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return ResourceShortcutState{}, err
	}
	defer func() { _ = tx.Rollback() }()

	if err := ensureResourceOwner(ctx, tx, ownerID, resourceID); err != nil {
		return ResourceShortcutState{}, err
	}

	var enabledInt, pinnedInt int
	var usageJSON string
	err = tx.QueryRowContext(ctx, `
		SELECT enabled, pinned, usage_stats_json
		FROM resource_shortcuts
		WHERE owner_id = ? AND resource_id = ?`, ownerID, resourceID).Scan(&enabledInt, &pinnedInt, &usageJSON)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return ResourceShortcutState{}, err
	}
	if errors.Is(err, sql.ErrNoRows) {
		usageJSON = "[]"
	}

	enabled := enabledInt == 1
	pinned := pinnedInt == 1
	if patch.Enabled != nil {
		enabled = *patch.Enabled
	}
	if patch.Pinned != nil {
		pinned = *patch.Pinned
	}

	now := time.Now().UTC()
	nowText := now.Format(time.RFC3339Nano)
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO resource_shortcuts(owner_id, resource_id, enabled, pinned, usage_stats_json, updated_at)
		VALUES(?, ?, ?, ?, ?, ?)
		ON CONFLICT(owner_id, resource_id) DO UPDATE SET
			enabled = excluded.enabled,
			pinned = excluded.pinned,
			updated_at = excluded.updated_at`,
		ownerID, resourceID, boolToInt(enabled), boolToInt(pinned), usageJSON, nowText,
	); err != nil {
		return ResourceShortcutState{}, err
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO change_events(resource_id, operation, created_at, owner_id, resource_type, provider_instance_id, provider_resource_id)
		VALUES(?, 'shortcut_state', ?, ?, 'dashwise.resource_shortcut', 'shortcuts', ?)`,
		resourceID, nowText, ownerID, resourceID,
	); err != nil {
		return ResourceShortcutState{}, err
	}

	if err := tx.Commit(); err != nil {
		return ResourceShortcutState{}, err
	}

	var stats []map[string]any
	_ = json.Unmarshal([]byte(usageJSON), &stats)
	return ResourceShortcutState{
		ResourceID: resourceID,
		Enabled:    enabled,
		Pinned:     pinned,
		UsageStats: stats,
		UpdatedAt:  now,
	}, nil
}

// GetResourceShortcut returns the shortcut overlay state for a single resource.
func (s *Store) GetResourceShortcut(ctx context.Context, ownerID, resourceID string) (ResourceShortcutState, error) {
	if strings.TrimSpace(ownerID) == "" || strings.TrimSpace(resourceID) == "" {
		return ResourceShortcutState{}, ErrNotFound
	}
	var exists int
	if err := s.db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM resources WHERE id = ? AND owner_id = ?)`, resourceID, ownerID).Scan(&exists); err != nil {
		return ResourceShortcutState{}, err
	}
	if exists == 0 {
		return ResourceShortcutState{}, ErrNotFound
	}
	var enabledInt, pinnedInt int
	var usageJSON, updatedText string
	err := s.db.QueryRowContext(ctx, `
		SELECT enabled, pinned, usage_stats_json, updated_at
		FROM resource_shortcuts
		WHERE owner_id = ? AND resource_id = ?`, ownerID, resourceID).Scan(&enabledInt, &pinnedInt, &usageJSON, &updatedText)
	if errors.Is(err, sql.ErrNoRows) {
		return ResourceShortcutState{ResourceID: resourceID}, nil
	}
	if err != nil {
		return ResourceShortcutState{}, err
	}
	var stats []map[string]any
	_ = json.Unmarshal([]byte(usageJSON), &stats)
	var updatedAt time.Time
	if t, err := time.Parse(time.RFC3339Nano, updatedText); err == nil {
		updatedAt = t
	}
	return ResourceShortcutState{
		ResourceID: resourceID,
		Enabled:    enabledInt == 1,
		Pinned:     pinnedInt == 1,
		UsageStats: stats,
		UpdatedAt:  updatedAt,
	}, nil
}

// RecordResourceShortcutUsage appends a usage timestamp (capped at 100 entries)
// to a resource's shortcut overlay row.
func (s *Store) RecordResourceShortcutUsage(ctx context.Context, ownerID, resourceID, timestamp string) error {
	if strings.TrimSpace(ownerID) == "" || strings.TrimSpace(resourceID) == "" {
		return ErrNotFound
	}
	if _, err := time.Parse(time.RFC3339, timestamp); err != nil {
		return errors.New("timestamp must be RFC3339")
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	if err := ensureResourceOwner(ctx, tx, ownerID, resourceID); err != nil {
		return err
	}

	var enabledInt, pinnedInt int
	var usageJSON string
	err = tx.QueryRowContext(ctx, `
		SELECT enabled, pinned, usage_stats_json
		FROM resource_shortcuts
		WHERE owner_id = ? AND resource_id = ?`, ownerID, resourceID).Scan(&enabledInt, &pinnedInt, &usageJSON)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return err
	}

	var stats []map[string]any
	if usageJSON != "" {
		_ = json.Unmarshal([]byte(usageJSON), &stats)
	}
	stats = append(stats, map[string]any{"timestamp": timestamp})
	if len(stats) > 100 {
		stats = stats[len(stats)-100:]
	}
	nextUsage, err := json.Marshal(stats)
	if err != nil {
		return err
	}
	nowText := time.Now().UTC().Format(time.RFC3339Nano)
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO resource_shortcuts(owner_id, resource_id, enabled, pinned, usage_stats_json, updated_at)
		VALUES(?, ?, ?, ?, ?, ?)
		ON CONFLICT(owner_id, resource_id) DO UPDATE SET
			usage_stats_json = excluded.usage_stats_json,
			updated_at = excluded.updated_at`,
		ownerID, resourceID, enabledInt, pinnedInt, string(nextUsage), nowText,
	); err != nil {
		return err
	}
	return tx.Commit()
}

// ListShortcutProjections joins resource_shortcuts (enabled = 1) with resources
// and projects each row using its Definition.Shortcut declarative mapping.
func (s *Store) ListShortcutProjections(ctx context.Context, ownerID string) ([]ShortcutProjection, error) {
	if strings.TrimSpace(ownerID) == "" {
		return nil, errors.New("owner scope is required")
	}
	defs, err := s.registry.List(ctx)
	if err != nil {
		return nil, err
	}
	mappings := make(map[string]*ShortcutMapping, len(defs))
	for _, def := range defs {
		if def.Shortcut != nil {
			mappings[def.Type] = def.Shortcut
		}
	}

	rows, err := s.db.QueryContext(ctx, `
		SELECT r.id, r.type, r.provider, r.provider_instance_id, r.provider_resource_id, r.data_json, r.updated_at, rs.pinned, rs.usage_stats_json
		FROM resource_shortcuts rs
		JOIN resources r ON r.id = rs.resource_id
		WHERE rs.owner_id = ? AND rs.enabled = 1
		ORDER BY rs.pinned DESC, r.id ASC`, ownerID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]ShortcutProjection, 0)
	for rows.Next() {
		var id, typ, provider, instanceID, providerResourceID, dataJSON, updatedText, usageJSON string
		var pinnedInt int
		if err := rows.Scan(&id, &typ, &provider, &instanceID, &providerResourceID, &dataJSON, &updatedText, &pinnedInt, &usageJSON); err != nil {
			return nil, err
		}
		var data map[string]any
		if err := json.Unmarshal([]byte(dataJSON), &data); err != nil {
			return nil, err
		}
		var stats []map[string]any
		if usageJSON != "" {
			_ = json.Unmarshal([]byte(usageJSON), &stats)
		}
		var updatedAt time.Time
		if t, err := time.Parse(time.RFC3339Nano, updatedText); err == nil {
			updatedAt = t
		}
		proj := projectResourceShortcut(id, typ, data, mappings[typ], pinnedInt == 1)
		proj.Provider = provider
		proj.ProviderInstanceID = instanceID
		proj.ProviderResourceID = providerResourceID
		proj.UsageCount = len(stats)
		proj.UpdatedAt = updatedAt
		out = append(out, proj)
	}
	return out, rows.Err()
}

func projectResourceShortcut(resourceID, resourceType string, data map[string]any, mapping *ShortcutMapping, pinned bool) ShortcutProjection {
	proj := ShortcutProjection{
		ResourceID:   resourceID,
		ResourceType: resourceType,
		Pinned:       pinned,
	}
	if mapping != nil {
		proj.Title = firstStringField(data, mapping.TitleField, "title", "name")
		proj.Subtitle = firstStringField(data, mapping.SubtitleField, "subtitle", "description")
		proj.Icon = firstStringField(data, mapping.IconField, "icon", "iconUrl")
		proj.URL = firstStringField(data, mapping.URLField, "url")
		proj.Action = mapping.DefaultAction
	} else {
		proj.Title = firstStringField(data, "title", "name")
		proj.Subtitle = firstStringField(data, "subtitle", "description")
		proj.Icon = firstStringField(data, "icon", "iconUrl")
		proj.URL = firstStringField(data, "url")
		proj.Action = firstStringField(data, "action")
	}
	return proj
}

func firstStringField(data map[string]any, keys ...string) string {
	for _, key := range keys {
		if key == "" {
			continue
		}
		if v, ok := data[key].(string); ok && strings.TrimSpace(v) != "" {
			return strings.TrimSpace(v)
		}
	}
	return ""
}

func boolToInt(v bool) int {
	if v {
		return 1
	}
	return 0
}
