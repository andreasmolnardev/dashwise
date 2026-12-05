---
title: Resource Collections Baseline
status: in-progress
created: 2026-12-05
updated: 2026-12-05
draft_completed: true
implementation_approved: true
---

# Resource Collections Baseline

Downstream plan: [search-and-resource-shortcuts.md](./search-and-resource-shortcuts.md)

## TL;DR

Introduce **Resource Collections** (`resource_collections` + `resource_collection_items`) as a first-class, owner-scoped grouping primitive in the Go Resource layer. Collections have typed roles (e.g., `link_group`, `folder`, `shortcut_app`, `custom`), support parent/child hierarchy (`parent_id` with cycle prevention), and support ordered many-to-many resource membership so a single Resource can belong to multiple collections simultaneously.

## Problem Statement

Dashwise currently models groupings separately per domain (**Link Groups** / **Folders** for Links, **Shortcut Apps** for Shortcuts) instead of providing a unified grouping primitive in the common Resource layer. Without a shared `resource_collections` layer, upcoming work like Resource-backed Shortcuts and unified Search would either duplicate grouping logic or remain coupled to legacy domain-specific tables.

## Goal

- Establish `resource_collections` and `resource_collection_items` in the Go SQLite database as the canonical baseline for user-created and domain-typed resource groupings.
- Support typed collection declarations (`type`: e.g., `link_group`, `folder`, `shortcut_app`, `custom`), collection-to-collection parent/child references (`parent_id`), and ordered many-to-many membership for any Resource.
- Enable incremental adoption: [search-and-resource-shortcuts.md](./search-and-resource-shortcuts.md) builds directly on this baseline, while existing Link Groups / Folders can migrate in a later phase without blocking this work.

## Requirements

### 1. Data Model (Go SQLite Migration)
- **`resource_collections` table**:
  - `id` (TEXT PRIMARY KEY)
  - `owner_id` (TEXT NOT NULL)
  - `type` (TEXT NOT NULL — e.g., `link_group`, `folder`, `shortcut_app`, `custom`)
  - `parent_id` (TEXT NULLABLE, FK -> `resource_collections(id)` ON DELETE SET NULL or CASCADE, same-owner enforced)
  - `name` (TEXT NOT NULL)
  - `icon` (TEXT NOT NULL DEFAULT `''`)
  - `description` (TEXT NOT NULL DEFAULT `''`)
  - `metadata_json` (TEXT NOT NULL DEFAULT `'{}'` — type-specific extensible metadata)
  - `position` (INTEGER NOT NULL DEFAULT 0)
  - `created_at` / `updated_at` (TEXT NOT NULL)
  - Indexes on `(owner_id, type, position)` and `(owner_id, parent_id, position)`.
- **`resource_collection_items` table**:
  - `collection_id` (TEXT NOT NULL, FK -> `resource_collections(id)` ON DELETE CASCADE)
  - `resource_id` (TEXT NOT NULL, FK -> `resources(id)` ON DELETE CASCADE)
  - `owner_id` (TEXT NOT NULL)
  - `position` (INTEGER NOT NULL DEFAULT 0)
  - `added_at` (TEXT NOT NULL)
  - `PRIMARY KEY (collection_id, resource_id)`
  - Indexes on `(owner_id, collection_id, position)` and `(owner_id, resource_id)`.

### 2. Store & Invariants
- Owner-scoped CRUD for collections and membership in `apps/backend/internal/resources/`.
- **Cycle prevention**: Reject setting `parent_id` if it points to the collection itself or any of its descendants.
- **Cross-owner isolation**: Both `parent_id` and `resource_id` must belong to the same `owner_id` as the collection.
- **Change events**: Emit change events when collections or memberships change so WebSocket clients / caches can invalidate cleanly.
- **Query integration**: Support filtering `resources.Query` by `CollectionID` (and optionally `IncludeDescendants`).

### 3. API & OpenAPI Contract
- Expose owner-scoped REST endpoints under `/api/v1/resource-collections`:
  - `GET /api/v1/resource-collections` (filterable by `type`, `parentId`)
  - `POST /api/v1/resource-collections`
  - `PATCH /api/v1/resource-collections/{id}`
  - `DELETE /api/v1/resource-collections/{id}`
  - `PUT /api/v1/resource-collections/{id}/items` / `POST` / `DELETE` for ordered membership management
- Update `apps/backend/openapi.yaml` and regenerate client types/SDK (`bun run generate`).

### 4. Documentation
- Add **Resource Collection** to `GLOSSARY.md` (pure domain language) and document the tables/flows in `ARCHITECTURE.md`.

## Non-Goals

- Legacy v1-to-v2 data migrations (v2 starts from scratch; only fresh schema creation for `resource_collections` / `resource_collection_items` is needed).
- Migrating existing `link_groups` / `folders` tables in this baseline plan (deferred to incremental adoption).
- Full graph (many-to-many) collection-to-collection nesting; parent/child tree hierarchy is sufficient for v1.
- UI screens for managing arbitrary collections (consumed first by [search-and-resource-shortcuts.md](./search-and-resource-shortcuts.md)).

## User Stories

- As a user, I can group any mix of Resources (Links, Shortcuts, Integration items, News feeds) into a named, typed collection (such as a `shortcut_app` or `custom` group).
- As a user, a single Resource can appear in multiple collections at once (e.g., a Link stays in its `link_group` while also belonging to a `shortcut_app`).
- As a user, I can nest collections (e.g., folders inside a group) without risking circular references.

## Implementation, Design & Testing Decisions

- **Backend**: Implement in `apps/backend/internal/resources/` (store + migration) and `apps/backend/internal/resourceapi/` (HTTP handlers).
- **Testing**:
  - Unit/integration tests covering: CRUD, typed filtering, parent/child hierarchy, cycle rejection, cross-owner isolation, many-to-many ordered membership, cascade delete on collection/resource removal, and `resources.Query` filtering by `CollectionID`.
  - API handler tests verifying auth, status codes, and OpenAPI schema conformance.

## Vertical Implementation Slices

1. **Slice 1 — Schema Migration & Collection Store (Backend)**
   - Add SQLite migration for `resource_collections` and `resource_collection_items`.
   - Implement store methods (CRUD, cycle check, ordered membership, `Query` by `CollectionID`) and unit tests.
2. **Slice 2 — REST API & OpenAPI Generation (Backend + Types)**
   - Add `/api/v1/resource-collections` endpoints in `resourceapi`.
   - Update `apps/backend/openapi.yaml` and run `bun run generate`.
3. **Slice 3 — Verification & Docs**
   - Run `go test ./...`, `go vet ./...`, and `bun run check`.
   - Update `GLOSSARY.md` and `ARCHITECTURE.md`.

## Acceptance Criteria

- [ ] `resource_collections` and `resource_collection_items` tables exist via Go SQLite migration.
- [ ] Collections support `type` declarations, `parent_id` hierarchy with cycle prevention, and many-to-many ordered resource membership.
- [ ] `resources.Query` can filter resources by `CollectionID`.
- [ ] `/api/v1/resource-collections` endpoints are documented in `apps/backend/openapi.yaml` and generated into TypeScript SDK/types.
- [ ] `go test ./...`, `go vet ./...`, and `bun run check` pass.
- [ ] `GLOSSARY.md` and `ARCHITECTURE.md` are updated.

## Progress

- [x] Draft specification completed (`2026-12-05`)
- [x] Implementation approved (`2026-12-05`)
- [x] Slice 1: Schema Migration & Collection Store
- [x] Slice 2: REST API & OpenAPI Generation
- [x] Slice 3: Verification & Docs

## Delivery

- Branch: *(TBD upon approval)*
- PR: *(TBD)*
