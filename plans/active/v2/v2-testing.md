---
title: "v2-testing: Go Migration Cutover, Rollback & E2E Validation"
status: reviewed
created: 2026-11-27
updated: 2026-11-28
draft_completed: true
implementation_approved: false
---

# v2-testing: Go Migration Cutover, Rollback & E2E Validation

Parent plan: [Dashwise v2.0](./plan.md) · Issues: `#395`, `#312`, `#361`

## TL;DR

Validate the complete PocketBase → Go v2.0 migration against real production data (`#395`), bridge v1 schemas cleanly into v2.0 layouts/icons, rehearse backup and rollback, add E2E smoke tests (`#312`), and close out the Jellyfin SDK integration verification (`#361`).

## Problem Statement

Before merging `go-migration` to `main` and releasing v2.0, we must prove that real v1 PocketBase instances migrate without unexpected data loss, that failed migrations never corrupt existing data, and that operators have a rehearsed rollback path.

## Goal

Ship Dashwise v2.0 with verified data integrity, automated E2E coverage, and a documented user migration & rollback guide.

## Requirements

- **Production Cutover & Rollback (`#395`)**:
  - Validate PocketBase export → Go import against real production data in an isolated environment.
  - Verify record counts, relationships, page configs, integration credentials, and v1 → v2 schema mapping (icons from `v2-02-icons`, layouts/link groups from `v2-04-redesign`).
  - Explicitly decide and document user account / auth credential migration vs. manual recreation.
  - Verify backups before migration, rehearse full rollback to v1, and confirm interrupted migrations do not corrupt data.
  - Publish user-facing migration guide (prerequisites, downtime, breaking changes, recovery steps).
- **E2E Tests (`#312`)**:
  - Playwright E2E smoke suite running against the disposable Docker test environment (`bun run dev:testenv`), covering auth, migration import, pages/widgets, activities, and integrations.
- **Jellyfin SDK Verification (`#361`)**:
  - Confirm the SDK Jellyfin integration (`packages/integrations/jellyfin`) covers all use cases from `#361` and close `#361` as superseded.

## Non-Goals

- Supporting live bi-directional sync between PocketBase and Go SQLite.

## User Stories

- As an existing Dashwise v1 operator, I can follow the migration guide to upgrade to v2.0, verify all my links/news/integrations are intact, and roll back cleanly if anything goes wrong.

## Implementation Decisions

- Run cutover rehearsal in an isolated copy of production data before touching live homelab instances.

## Design Decisions

- Clear migration status feedback and error reporting on `/migrate`.

## Testing Decisions

- Automated E2E suite (`#312`) + manual/scripted cutover & rollback rehearsal (`#395`).

## Implementation Slices

1. **Slice 6A — v1 → v2 Importer Bridge & Cutover Rehearsal (`#395`)**: Schema mapping verification, record-count diffing, auth decision, and rollback rehearsal.
2. **Slice 6B — E2E Smoke Suite (`#312`)**: Automated E2E tests against `dev:testenv`.
3. **Slice 6C — Jellyfin SDK Parity & Migration Docs (`#361`, `#395`)**: Verify SDK Jellyfin parity and publish operator migration guide.

## Acceptance Criteria

- Real production PocketBase export imports cleanly into Go v2.0 with verified record counts and zero unexpected data loss.
- Rollback restores v1 cleanly; E2E smoke suite passes in CI/local Docker.

## Progress

- Status: `reviewed` (`draft_completed: true`, awaiting explicit `implementation_approved: true`).

## Delivery

- Target: Final phase of Dashwise v2.0 (`go-migration` → `main` release).
