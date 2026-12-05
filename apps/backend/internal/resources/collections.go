package resources

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"
)

var (
	ErrCollectionNotFound = errors.New("resource collection not found")
	ErrCollectionCycle    = errors.New("resource collection parent would create a cycle")
	ErrCollectionInvalid  = errors.New("invalid resource collection input")
)

// Collection is a typed, owner-scoped grouping of resources that can reference
// other collections in a parent/child hierarchy.
type Collection struct {
	ID          string         `json:"id"`
	OwnerID     string         `json:"ownerId,omitempty"`
	Type        string         `json:"type"`
	ParentID    string         `json:"parentId,omitempty"`
	Name        string         `json:"name"`
	Icon        string         `json:"icon,omitempty"`
	Description string         `json:"description,omitempty"`
	Metadata    map[string]any `json:"metadata,omitempty"`
	Position    int            `json:"position"`
	CreatedAt   time.Time      `json:"createdAt"`
	UpdatedAt   time.Time      `json:"updatedAt"`
}

// CollectionInput creates a new owner-scoped resource collection.
type CollectionInput struct {
	Type        string         `json:"type"`
	ParentID    string         `json:"parentId,omitempty"`
	Name        string         `json:"name"`
	Icon        string         `json:"icon,omitempty"`
	Description string         `json:"description,omitempty"`
	Metadata    map[string]any `json:"metadata,omitempty"`
	Position    int            `json:"position,omitempty"`
}

// CollectionPatch updates mutable fields on an existing resource collection.
type CollectionPatch struct {
	Type        *string        `json:"type,omitempty"`
	ParentID    *string        `json:"parentId,omitempty"`
	Name        *string        `json:"name,omitempty"`
	Icon        *string        `json:"icon,omitempty"`
	Description *string        `json:"description,omitempty"`
	Metadata    map[string]any `json:"metadata,omitempty"`
	Position    *int           `json:"position,omitempty"`
}

// CollectionQuery filters owner-scoped collections.
type CollectionQuery struct {
	OwnerID  string
	Type     string
	ParentID *string
}

// CollectionItem represents an ordered resource membership inside a collection.
type CollectionItem struct {
	CollectionID string    `json:"collectionId"`
	ResourceID   string    `json:"resourceId"`
	Position     int       `json:"position"`
	AddedAt      time.Time `json:"addedAt"`
}

func (s *Store) CreateCollection(ctx context.Context, ownerID string, input CollectionInput) (Collection, error) {
	if strings.TrimSpace(ownerID) == "" {
		return Collection{}, errors.New("owner scope is required")
	}
	colType := strings.TrimSpace(input.Type)
	if colType == "" {
		colType = "custom"
	}
	if !identifierPattern.MatchString(colType) {
		return Collection{}, fmt.Errorf("%w: collection type must be a lowercase identifier", ErrCollectionInvalid)
	}
	name := strings.TrimSpace(input.Name)
	if name == "" {
		return Collection{}, fmt.Errorf("%w: collection name is required", ErrCollectionInvalid)
	}
	parentID := strings.TrimSpace(input.ParentID)
	metadata := input.Metadata
	if metadata == nil {
		metadata = map[string]any{}
	}
	metadataJSON, err := json.Marshal(metadata)
	if err != nil {
		return Collection{}, err
	}
	id, err := newID()
	if err != nil {
		return Collection{}, err
	}
	now := time.Now().UTC()
	nowText := now.Format(time.RFC3339Nano)

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return Collection{}, err
	}
	defer func() { _ = tx.Rollback() }()

	var parentArg any
	if parentID != "" {
		if err := ensureCollectionOwner(ctx, tx, ownerID, parentID); err != nil {
			return Collection{}, err
		}
		parentArg = parentID
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO resource_collections(
			id, owner_id, type, parent_id, name, icon, description, metadata_json, position, created_at, updated_at
		) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		id, ownerID, colType, parentArg, name, strings.TrimSpace(input.Icon), strings.TrimSpace(input.Description), string(metadataJSON), input.Position, nowText, nowText,
	); err != nil {
		return Collection{}, err
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO change_events(resource_id, operation, created_at, owner_id, resource_type, provider_instance_id, provider_resource_id)
		VALUES(?, 'collection_upsert', ?, ?, 'dashwise.resource_collection', 'collections', ?)`,
		id, nowText, ownerID, id,
	); err != nil {
		return Collection{}, err
	}

	if err := tx.Commit(); err != nil {
		return Collection{}, err
	}
	return Collection{
		ID:          id,
		OwnerID:     ownerID,
		Type:        colType,
		ParentID:    parentID,
		Name:        name,
		Icon:        strings.TrimSpace(input.Icon),
		Description: strings.TrimSpace(input.Description),
		Metadata:    metadata,
		Position:    input.Position,
		CreatedAt:   now,
		UpdatedAt:   now,
	}, nil
}

func (s *Store) GetCollection(ctx context.Context, ownerID, id string) (Collection, error) {
	if strings.TrimSpace(ownerID) == "" || strings.TrimSpace(id) == "" {
		return Collection{}, ErrCollectionNotFound
	}
	row := s.db.QueryRowContext(ctx, `
		SELECT id, owner_id, type, COALESCE(parent_id, ''), name, icon, description, metadata_json, position, created_at, updated_at
		FROM resource_collections
		WHERE id = ? AND owner_id = ?`, id, ownerID)
	col, err := scanCollection(row)
	if errors.Is(err, sql.ErrNoRows) {
		return Collection{}, ErrCollectionNotFound
	}
	return col, err
}

func (s *Store) ListCollections(ctx context.Context, query CollectionQuery) ([]Collection, error) {
	if strings.TrimSpace(query.OwnerID) == "" {
		return nil, errors.New("owner scope is required")
	}
	conditions := []string{"owner_id = ?"}
	args := []any{query.OwnerID}
	if strings.TrimSpace(query.Type) != "" {
		conditions = append(conditions, "type = ?")
		args = append(args, strings.TrimSpace(query.Type))
	}
	if query.ParentID != nil {
		if strings.TrimSpace(*query.ParentID) == "" {
			conditions = append(conditions, "parent_id IS NULL")
		} else {
			conditions = append(conditions, "parent_id = ?")
			args = append(args, strings.TrimSpace(*query.ParentID))
		}
	}
	rows, err := s.db.QueryContext(ctx, `
		SELECT id, owner_id, type, COALESCE(parent_id, ''), name, icon, description, metadata_json, position, created_at, updated_at
		FROM resource_collections
		WHERE `+strings.Join(conditions, " AND ")+`
		ORDER BY position ASC, name ASC, id ASC`, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]Collection, 0)
	for rows.Next() {
		col, err := scanCollection(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, col)
	}
	return out, rows.Err()
}

func (s *Store) UpdateCollection(ctx context.Context, ownerID, id string, patch CollectionPatch) (Collection, error) {
	if strings.TrimSpace(ownerID) == "" || strings.TrimSpace(id) == "" {
		return Collection{}, ErrCollectionNotFound
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return Collection{}, err
	}
	defer func() { _ = tx.Rollback() }()

	current, err := scanCollection(tx.QueryRowContext(ctx, `
		SELECT id, owner_id, type, COALESCE(parent_id, ''), name, icon, description, metadata_json, position, created_at, updated_at
		FROM resource_collections
		WHERE id = ? AND owner_id = ?`, id, ownerID))
	if errors.Is(err, sql.ErrNoRows) {
		return Collection{}, ErrCollectionNotFound
	}
	if err != nil {
		return Collection{}, err
	}

	if patch.Type != nil {
		colType := strings.TrimSpace(*patch.Type)
		if !identifierPattern.MatchString(colType) {
			return Collection{}, fmt.Errorf("%w: collection type must be a lowercase identifier", ErrCollectionInvalid)
		}
		current.Type = colType
	}
	if patch.Name != nil {
		name := strings.TrimSpace(*patch.Name)
		if name == "" {
			return Collection{}, fmt.Errorf("%w: collection name is required", ErrCollectionInvalid)
		}
		current.Name = name
	}
	if patch.Icon != nil {
		current.Icon = strings.TrimSpace(*patch.Icon)
	}
	if patch.Description != nil {
		current.Description = strings.TrimSpace(*patch.Description)
	}
	if patch.Position != nil {
		current.Position = *patch.Position
	}
	if patch.Metadata != nil {
		current.Metadata = patch.Metadata
	}
	if patch.ParentID != nil {
		nextParent := strings.TrimSpace(*patch.ParentID)
		if nextParent != "" {
			if nextParent == id {
				return Collection{}, ErrCollectionCycle
			}
			if err := ensureCollectionOwner(ctx, tx, ownerID, nextParent); err != nil {
				return Collection{}, err
			}
			hasCycle, err := wouldCreateCollectionCycle(ctx, tx, ownerID, id, nextParent)
			if err != nil {
				return Collection{}, err
			}
			if hasCycle {
				return Collection{}, ErrCollectionCycle
			}
		}
		current.ParentID = nextParent
	}

	metadataJSON, err := json.Marshal(current.Metadata)
	if err != nil {
		return Collection{}, err
	}
	now := time.Now().UTC()
	nowText := now.Format(time.RFC3339Nano)
	var parentArg any
	if current.ParentID != "" {
		parentArg = current.ParentID
	}
	if _, err := tx.ExecContext(ctx, `
		UPDATE resource_collections
		SET type = ?, parent_id = ?, name = ?, icon = ?, description = ?, metadata_json = ?, position = ?, updated_at = ?
		WHERE id = ? AND owner_id = ?`,
		current.Type, parentArg, current.Name, current.Icon, current.Description, string(metadataJSON), current.Position, nowText, id, ownerID,
	); err != nil {
		return Collection{}, err
	}
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO change_events(resource_id, operation, created_at, owner_id, resource_type, provider_instance_id, provider_resource_id)
		VALUES(?, 'collection_upsert', ?, ?, 'dashwise.resource_collection', 'collections', ?)`,
		id, nowText, ownerID, id,
	); err != nil {
		return Collection{}, err
	}
	if err := tx.Commit(); err != nil {
		return Collection{}, err
	}
	current.UpdatedAt = now
	return current, nil
}

func (s *Store) DeleteCollection(ctx context.Context, ownerID, id string) error {
	if strings.TrimSpace(ownerID) == "" || strings.TrimSpace(id) == "" {
		return ErrCollectionNotFound
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	res, err := tx.ExecContext(ctx, `DELETE FROM resource_collections WHERE id = ? AND owner_id = ?`, id, ownerID)
	if err != nil {
		return err
	}
	affected, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if affected == 0 {
		return ErrCollectionNotFound
	}
	nowText := time.Now().UTC().Format(time.RFC3339Nano)
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO change_events(resource_id, operation, created_at, owner_id, resource_type, provider_instance_id, provider_resource_id)
		VALUES(?, 'collection_delete', ?, ?, 'dashwise.resource_collection', 'collections', ?)`,
		id, nowText, ownerID, id,
	); err != nil {
		return err
	}
	return tx.Commit()
}

// SetCollectionItems replaces the ordered resource membership of a collection.
func (s *Store) SetCollectionItems(ctx context.Context, ownerID, collectionID string, resourceIDs []string) ([]CollectionItem, error) {
	if strings.TrimSpace(ownerID) == "" || strings.TrimSpace(collectionID) == "" {
		return nil, ErrCollectionNotFound
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback() }()

	if err := ensureCollectionOwner(ctx, tx, ownerID, collectionID); err != nil {
		return nil, err
	}
	seen := make(map[string]struct{}, len(resourceIDs))
	deduped := make([]string, 0, len(resourceIDs))
	for _, rid := range resourceIDs {
		rid = strings.TrimSpace(rid)
		if rid == "" {
			continue
		}
		if _, exists := seen[rid]; exists {
			continue
		}
		seen[rid] = struct{}{}
		if err := ensureResourceOwner(ctx, tx, ownerID, rid); err != nil {
			return nil, err
		}
		deduped = append(deduped, rid)
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM resource_collection_items WHERE collection_id = ? AND owner_id = ?`, collectionID, ownerID); err != nil {
		return nil, err
	}
	now := time.Now().UTC()
	nowText := now.Format(time.RFC3339Nano)
	items := make([]CollectionItem, 0, len(deduped))
	for i, rid := range deduped {
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO resource_collection_items(collection_id, resource_id, owner_id, position, added_at)
			VALUES(?, ?, ?, ?, ?)`,
			collectionID, rid, ownerID, i, nowText,
		); err != nil {
			return nil, err
		}
		items = append(items, CollectionItem{
			CollectionID: collectionID,
			ResourceID:   rid,
			Position:     i,
			AddedAt:      now,
		})
	}
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO change_events(resource_id, operation, created_at, owner_id, resource_type, provider_instance_id, provider_resource_id)
		VALUES(?, 'collection_items_set', ?, ?, 'dashwise.resource_collection', 'collections', ?)`,
		collectionID, nowText, ownerID, collectionID,
	); err != nil {
		return nil, err
	}
	if err := tx.Commit(); err != nil {
		return nil, err
	}
	return items, nil
}

func (s *Store) AddCollectionItem(ctx context.Context, ownerID, collectionID, resourceID string, position *int) (CollectionItem, error) {
	if strings.TrimSpace(ownerID) == "" || strings.TrimSpace(collectionID) == "" {
		return CollectionItem{}, ErrCollectionNotFound
	}
	resourceID = strings.TrimSpace(resourceID)
	if resourceID == "" {
		return CollectionItem{}, fmt.Errorf("%w: resourceId is required", ErrCollectionInvalid)
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return CollectionItem{}, err
	}
	defer func() { _ = tx.Rollback() }()

	if err := ensureCollectionOwner(ctx, tx, ownerID, collectionID); err != nil {
		return CollectionItem{}, err
	}
	if err := ensureResourceOwner(ctx, tx, ownerID, resourceID); err != nil {
		return CollectionItem{}, err
	}
	pos := 0
	if position != nil {
		pos = *position
	} else {
		var maxPos sql.NullInt64
		if err := tx.QueryRowContext(ctx, `SELECT MAX(position) FROM resource_collection_items WHERE collection_id = ? AND owner_id = ?`, collectionID, ownerID).Scan(&maxPos); err != nil {
			return CollectionItem{}, err
		}
		if maxPos.Valid {
			pos = int(maxPos.Int64) + 1
		}
	}
	now := time.Now().UTC()
	nowText := now.Format(time.RFC3339Nano)
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO resource_collection_items(collection_id, resource_id, owner_id, position, added_at)
		VALUES(?, ?, ?, ?, ?)
		ON CONFLICT(collection_id, resource_id) DO UPDATE SET position = excluded.position`,
		collectionID, resourceID, ownerID, pos, nowText,
	); err != nil {
		return CollectionItem{}, err
	}
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO change_events(resource_id, operation, created_at, owner_id, resource_type, provider_instance_id, provider_resource_id)
		VALUES(?, 'collection_item_add', ?, ?, 'dashwise.resource_collection', 'collections', ?)`,
		collectionID, nowText, ownerID, collectionID,
	); err != nil {
		return CollectionItem{}, err
	}
	if err := tx.Commit(); err != nil {
		return CollectionItem{}, err
	}
	return CollectionItem{
		CollectionID: collectionID,
		ResourceID:   resourceID,
		Position:     pos,
		AddedAt:      now,
	}, nil
}

func (s *Store) RemoveCollectionItem(ctx context.Context, ownerID, collectionID, resourceID string) error {
	if strings.TrimSpace(ownerID) == "" || strings.TrimSpace(collectionID) == "" || strings.TrimSpace(resourceID) == "" {
		return ErrCollectionNotFound
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	if err := ensureCollectionOwner(ctx, tx, ownerID, collectionID); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM resource_collection_items WHERE collection_id = ? AND resource_id = ? AND owner_id = ?`, collectionID, resourceID, ownerID); err != nil {
		return err
	}
	nowText := time.Now().UTC().Format(time.RFC3339Nano)
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO change_events(resource_id, operation, created_at, owner_id, resource_type, provider_instance_id, provider_resource_id)
		VALUES(?, 'collection_item_remove', ?, ?, 'dashwise.resource_collection', 'collections', ?)`,
		collectionID, nowText, ownerID, collectionID,
	); err != nil {
		return err
	}
	return tx.Commit()
}

func (s *Store) ListCollectionItems(ctx context.Context, ownerID, collectionID string) ([]CollectionItem, error) {
	if strings.TrimSpace(ownerID) == "" || strings.TrimSpace(collectionID) == "" {
		return nil, ErrCollectionNotFound
	}
	var exists int
	if err := s.db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM resource_collections WHERE id = ? AND owner_id = ?)`, collectionID, ownerID).Scan(&exists); err != nil {
		return nil, err
	}
	if exists == 0 {
		return nil, ErrCollectionNotFound
	}
	rows, err := s.db.QueryContext(ctx, `
		SELECT collection_id, resource_id, position, added_at
		FROM resource_collection_items
		WHERE collection_id = ? AND owner_id = ?
		ORDER BY position ASC, added_at ASC`, collectionID, ownerID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]CollectionItem, 0)
	for rows.Next() {
		var item CollectionItem
		var addedText string
		if err := rows.Scan(&item.CollectionID, &item.ResourceID, &item.Position, &addedText); err != nil {
			return nil, err
		}
		if t, err := time.Parse(time.RFC3339Nano, addedText); err == nil {
			item.AddedAt = t
		}
		out = append(out, item)
	}
	return out, rows.Err()
}

func ensureCollectionOwner(ctx context.Context, tx *sql.Tx, ownerID, collectionID string) error {
	var exists int
	if err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM resource_collections WHERE id = ? AND owner_id = ?)`, collectionID, ownerID).Scan(&exists); err != nil {
		return err
	}
	if exists == 0 {
		return ErrCollectionNotFound
	}
	return nil
}

func ensureResourceOwner(ctx context.Context, tx *sql.Tx, ownerID, resourceID string) error {
	var exists int
	if err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM resources WHERE id = ? AND owner_id = ?)`, resourceID, ownerID).Scan(&exists); err != nil {
		return err
	}
	if exists == 0 {
		return ErrNotFound
	}
	return nil
}

func wouldCreateCollectionCycle(ctx context.Context, tx *sql.Tx, ownerID, collectionID, candidateParentID string) (bool, error) {
	current := candidateParentID
	visited := map[string]bool{collectionID: true}
	for current != "" {
		if visited[current] {
			return true, nil
		}
		visited[current] = true
		var parent sql.NullString
		err := tx.QueryRowContext(ctx, `SELECT parent_id FROM resource_collections WHERE id = ? AND owner_id = ?`, current, ownerID).Scan(&parent)
		if errors.Is(err, sql.ErrNoRows) {
			return false, nil
		}
		if err != nil {
			return false, err
		}
		if !parent.Valid {
			return false, nil
		}
		current = parent.String
	}
	return false, nil
}

type collectionScanner interface {
	Scan(dest ...any) error
}

func scanCollection(scanner collectionScanner) (Collection, error) {
	var col Collection
	var metadataJSON, createdText, updatedText string
	if err := scanner.Scan(&col.ID, &col.OwnerID, &col.Type, &col.ParentID, &col.Name, &col.Icon, &col.Description, &metadataJSON, &col.Position, &createdText, &updatedText); err != nil {
		return Collection{}, err
	}
	if metadataJSON != "" {
		if err := unmarshal(metadataJSON, &col.Metadata); err != nil {
			return Collection{}, err
		}
	}
	if col.Metadata == nil {
		col.Metadata = map[string]any{}
	}
	if t, err := time.Parse(time.RFC3339Nano, createdText); err == nil {
		col.CreatedAt = t
	}
	if t, err := time.Parse(time.RFC3339Nano, updatedText); err == nil {
		col.UpdatedAt = t
	}
	return col, nil
}
