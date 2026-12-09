---
title: Search & Resource-Backed Shortcuts Redesign
status: in-progress
created: 2026-12-05
updated: 2026-12-09
draft_completed: true
implementation_approved: true
---

# Search & Resource-Backed Shortcuts Redesign

Prerequisite baseline: [resource-collections.md](./resource-collections.md)

## TL;DR

Stop generating and indexing Dashwise-internal routes/actions as `dashwise.shortcut` database records. Serve Dashwise-internal commands from a lightweight static frontend registry inside the lazy-loaded `CommandBar` chunk, restrict `dashwise.shortcut` to custom user shortcuts and external/on-demand shortcut apps, allow individual Resources to opt into Shortcuts via a nested `shortcut: { enabled, pinned, ... }` object (preserved across provider syncs), switch News search from articles to feeds, and use a hybrid local cache for instant fuzzy search in `CommandBar`.

## Problem Statement

1. **Dashwise-internal items are treated like stored data**: Built-in navigation routes (Settings, Home, News, Monitoring, Frame) and client actions (Toggle theme, Toggle privacy mode, Log out) were modeled as seeded `dashwise.shortcut` records (`packages/assets/defaults/shortcuts.json`), coupling static UI capabilities to database state and indexing.
2. **Shortcut duplication vs. Resources**: Surfacing built-in or integration items in Shortcuts/Search risks duplicating resources into `dashwise.shortcut` instead of treating Resources as the common data layer.
3. **Noisy search results**: Indexing individual `news.article` records in launcher search creates high-volume noise compared to searching **News feeds** (subscriptions).
4. **Search latency**: Debounced server round-trips for small, bounded datasets add unnecessary lag to Spotlight-style search.

## Goal

- Keep Dashwise-internal routes and client actions purely in the frontend (zero DB generation or FTS indexing).
- Scope `dashwise.shortcut` strictly to **custom shortcuts** and **external/on-demand shortcut apps**.
- Let any eligible **Resource** opt into Shortcuts via a nested `shortcut: { enabled, pinned, ... }` object that survives provider re-syncs, with a benchmarked projection/mapping strategy.
- Replace `news.article` launcher search with **News feed** search.
- Deliver instant local fuzzy search in `CommandBar` via a hybrid local cache (TanStack Query / IndexedDB refreshed via WebSocket revisions) for bounded sets, while keeping heavy/unmarked resources server-side only.

## Requirements

### 1. Dashwise-Internal Commands (No DB Generation/Indexing)
- Define fixed Dashwise routes and client actions (Home, Links, News, Monitoring, Notifications Inbox, Smart Frame, Settings subpages, Toggle theme, Toggle privacy mode, Toggle link tile layout, Log out, Add Home Link, QR code) in a static frontend registry loaded inside the lazy-loaded `CommandBar` chunk.
- Surface dynamic Dashwise navigation entities (**Pages** and **Link Groups**) directly from their existing cached frontend queries rather than generating `dashwise.shortcut` rows.
- Do not seed or index Dashwise-internal items into `dashwise.shortcut` or `resource_search`.

### 2. Scoped `dashwise.shortcut` Store
- `dashwise.shortcut` stores only:
  - **Custom user shortcuts** (custom URLs, webhook/POST actions, commands).
  - **External / on-demand shortcut apps** (`POST /api/v1/shortcuts/apps`, `PUT /api/v1/shortcuts/on-demand/{appId}`).
- No database migration is required for legacy seeded rows.

### 3. Per-Resource Opt-In (`shortcut: { enabled, pinned, ... }`) & Mapping
- Resources are **not** displayed in Shortcuts by default (`shortcut.enabled` defaults to `false`).
- Users (and optionally providers/creation flows for initial defaults) can configure `shortcut: { enabled, pinned, ... }` on individual resources.
- User-owned shortcut state (`shortcut.enabled`, `shortcut.pinned`, `shortcut.usageStats`) must be stored so provider re-syncs never clobber user overrides (e.g., an owner-scoped overlay table or preserved resource metadata columns keyed by `(owner_id, resource_id)`).
- Benchmark and compare two resource-to-shortcut mapping strategies in Go before finalizing the projection layer:
  1. **Declarative mapping** on the Resource Definition / SDK Manifest (`titleField`, `subtitleField`, `iconField`, default action/route) with fallback to standard fields.
  2. **Standardized resource fields** written at upsert time (`title`, `subtitle`, `icon`, `url`/`action`).
- Update both `CommandBar` and the `ShortcutsWidget` to read from custom `dashwise.shortcut` items plus resources with `shortcut.enabled === true`.

### 4. Built-in Resource Search Scope
- Remove `news.article` from launcher search (`CommandBar` / `resourceSearch.ts`); expose **News feeds** (subscriptions) as searchable launcher items instead.
- Keep `dashwise.link` searchable.

### 5. Hybrid Local Cache for Instant Search
- Preload small, bounded launcher sets into a client cache (TanStack Query / lightweight IndexedDB persistence):
  - Dashwise-internal static registry
  - User Pages & Link Groups
  - Links (`dashwise.link`)
  - News feeds
  - Custom shortcuts & on-demand apps (`dashwise.shortcut`)
  - Resources with `shortcut.enabled = true`
- Refresh cached sets via existing WebSocket revision / change events (`useActivity()`).
- Perform instant client-side fuzzy filtering and unified ranking over the cached set; keep heavy/unmarked resources (such as individual News articles) server-side only.

### 6. Shortcut Type Filter Pills (CommandBar)
- Render a horizontally scrollable (hidden scrollbar) row of standalone frosted rounded pill filter buttons directly below the search input inside `CommandBar` (filled/highlighted active pill, subtle translucent bordered inactive pills, matching `design.md`):
  - **All** (default) — shows all matching shortcuts/resources.
  - **Apps** — filters to Dashwise apps exposing shortcut apps (`type === "App"` / `action` starting with `app:` or shortcut-app collections).
  - **Links** — filters to Links (`dashwise.link` / link shortcuts).
  - **Settings** — filters to Dashwise Settings routes & preferences (`url:/settings/...` or tagged `Settings`).
  - **Dynamic integration pills** — automatically append one pill per installed integration that has shortcut-enabled resources.
- Hide the pill row when drilled into a specific Shortcut App (`currentAppId !== null`).
- **Keyboard & interaction**: `Tab` / `Shift+Tab` cycles through the filter pills while the search input is focused; clicking a pill filters immediately alongside the current query; closing the search bar resets the active filter to **All**.

## Non-Goals

- Full offline-first delta-sync engine with conflict resolution for all Dashwise data.
- Database migration or cleanup script for legacy seeded internal shortcuts.
- Expanding YAML integration specs beyond existing compatibility.

## User Stories

- As a user, when I open Spotlight search (`Cmd/Ctrl+K`), I see Dashwise pages and actions instantly without waiting for a backend query or having them clutter my shortcuts database.
- As a user, I can mark specific Links, News feeds, or Integration resources (like a Home Assistant light) to appear in Shortcuts, and integration re-syncs never reset my choice.
- As a user, searching for a News feed name jumps to that feed without my results being flooded by hundreds of individual news articles.
- As a user, I can still create custom shortcuts and connect on-demand shortcut apps as before.

## Implementation, Design & Testing Decisions

- **Backend**:
  - Keep Go backend (`apps/backend/internal`) as the source of truth for `shortcut` state (`enabled`, `pinned`, `usageStats`), resource-to-shortcut projection, and News feed searchability.
  - Update `apps/backend/openapi.yaml` and run `bun run generate` for any new/updated shortcut preference or feed-search endpoints.
  - Run Go benchmarks (`go test -bench`) comparing declarative Resource Definition mapping vs. standardized resource fields across a matrix of shortcut counts and total resource counts (e.g., 10 / 100 / 500 shortcuts across 100 / 1,000 / 10,000 total resources) before locking in the final projection implementation.
- **Frontend**:
  - Keep Dashwise-internal commands inside the lazy-loaded `CommandBar` module so initial app bundle size is unaffected.
  - Reuse `@dashwise/ui` `SpotlightSearchDialog` and existing `design.md` styling.
- **Testing**:
  - Backend unit/integration tests for: `shortcut` state (`enabled`, `pinned`, `usageStats`) persistence across provider syncs, custom/on-demand shortcut isolation, News feed search (and exclusion of `news.article` from launcher search), and the mapping benchmark.
  - Frontend tests (`SearchBar.dom.test.tsx` / `CommandBar` tests) verifying instant local filtering of internal commands + cached resources, and WebSocket-triggered cache refresh.

## Vertical Implementation Slices

1. **Slice 1 — Mapping Benchmark & `shortcut` State Persistence (Backend)**
   - Implement Go benchmark comparing declarative Resource Definition mapping vs. standardized resource fields.
   - Lock in the winning mapping approach and add per-resource `shortcut: { enabled, pinned, usageStats }` storage that survives provider upserts/syncs.
   - Expose API endpoint(s) to update `shortcut` state and list resources with `shortcut.enabled = true` alongside custom `dashwise.shortcut` items.
2. **Slice 2 — News Feeds Search & Resource Search Cleanup (Backend + OpenAPI)**
   - Expose News feeds for launcher search and exclude `news.article` from launcher search results.
   - Regenerate OpenAPI types/SDK (`bun run generate`).
3. **Slice 3 — Static Dashwise-Internal Registry & Hybrid Local Cache (Frontend)**
   - Add static Dashwise-internal command registry in the lazy-loaded `CommandBar` chunk + dynamic Pages/Link Groups integration.
   - Wire hybrid local cache (TanStack Query + WS revision invalidation) for Links, News feeds, Custom Shortcuts, and `shortcut.enabled` resources.
   - Update `CommandBar` and `ShortcutsWidget` to consume the unified shortcut/search model and add UI control to toggle `shortcut.enabled` / `shortcut.pinned` on resources.
4. **Slice 4 — Verification & Docs**
   - Run `bun run check`, `bun run test`, `go test ./...`, and update `ARCHITECTURE.md` / `GLOSSARY.md` if any canonical terms changed.
5. **Slice 5 — Search Bar Type Filter Pills (Frontend)**
   - Add the horizontally scrollable standalone frosted pill filter bar (`All`, `Apps`, `Links`, `Settings` + dynamic pills for installed integrations with shortcut-enabled resources) directly below the search input in `CommandBar.tsx`.
   - Wire `Tab` / `Shift+Tab` cycling, instant client-side filtering combined with the search query, hiding when `currentAppId !== null`, and resetting to `All` when closed.
   - Add DOM test coverage in `SearchBar.dom.test.tsx` (or `CommandBar` tests) verifying click and `Tab`/`Shift+Tab` pill filtering.

## Acceptance Criteria

- [ ] Dashwise-internal routes and actions appear in `CommandBar` without any `dashwise.shortcut` DB records or FTS index entries.
- [ ] `dashwise.shortcut` only stores custom shortcuts and on-demand shortcut apps.
- [ ] Any eligible Resource can opt in via `shortcut: { enabled: true, pinned, ... }` and appears in Shortcuts/Search without being duplicated into `dashwise.shortcut`, and provider re-syncs preserve the `shortcut` state.
- [ ] Go benchmark results comparing declarative mapping vs. standardized fields are recorded and used to select the final implementation.
- [ ] News feeds are searchable in `CommandBar`; individual `news.article` items do not pollute launcher search.
- [ ] `CommandBar` performs instant local fuzzy search over the hybrid cache and refreshes on WebSocket updates.
- [x] `CommandBar` displays pill filter buttons (`All`, `Apps`, `Links`, `Settings`) below the search input that filter results by shortcut type and reset to `All` on close.
- [ ] `bun run check`, `bun run test`, and `go test ./...` pass.

## Progress

- [x] Draft specification completed (`2026-12-05`)
- [x] Implementation approved (`2026-12-05`)
- [x] Slice 1: Mapping Benchmark & `shortcut` State Persistence
- [x] Slice 2: News Feeds Search & Resource Search Cleanup
- [x] Slice 3: Static Internal Registry & Hybrid Local Cache
- [x] Slice 4: Verification & Docs
- [x] Slice 5: Search Bar Type Filter Pills

## Delivery

- Branch: *(TBD upon approval)*
- PR: *(TBD)*
