---
title: Dashwise v2.0 Migration & Redesign
status: reviewed
created: 2026-11-27
updated: 2026-11-28
draft_completed: true
implementation_approved: false
---

# Dashwise v2.0 Migration & Redesign

## TL;DR

Complete the v2.0 evolution of Dashwise on the `go-migration` branch across six ordered phases: building the sandboxed SDK integrations platform (`v2-01-base`), unifying iconography (`v2-02-icons`), making live Activities central (`v2-03-activities`), delivering the v2.0 UI redesign (`v2-04-redesign`), shipping News/RSS and MCP extensions (`v2-05-extra`), and validating the PocketBase-to-Go production cutover (`v2-testing`).

## Problem Statement

Dashwise v1 (PocketBase-based) functions primarily as a one-way dashboard where users manually place links and static widgets. Moving to Go + SQLite (`go-migration`) and a common **Resource** / **View** layer unlocks a deeper product shift: Dashwise should actively **organize** homelab data, surface what matters now via live **Activities**, and support an extensible, sandboxed **SDK Integration** ecosystem.

## Goal

Deliver Dashwise v2.0 as a single-binary Go + React release where:
- Third-party **SDK Integrations** can be installed safely from custom **Integration Registries** with manifest-declared, runtime-enforced permissions.
- **Activities** (live, stateful, aggregated) and **AI Providers** turn Dashwise into an active organizer rather than a passive link page.
- The UI is cohesive, pill-driven, and unified on Material Symbols Rounded.
- Existing v1 PocketBase users can migrate cleanly to v2.0 with a verified rollback path.

## Requirements

- Use canonical domain terminology from [GLOSSARY.md](../../../GLOSSARY.md) and align with [ARCHITECTURE.md](../../../ARCHITECTURE.md) and [design.md](../../../design.md).
- Keep YAML integrations working for compatibility without expanding the YAML spec; focus all new extensibility on **SDK Integrations**.
- Keep `implementation_approved: false` on each phase until its open decisions are resolved and explicitly approved.

## Non-Goals

- Expanding the legacy YAML integration specification.
- Adding new PocketBase-backed features.
- Post-v2.0 backlog items (`#372` Multi-user admin, `#324` Device codes, `#229` Host monitoring, `#274` Custom JSON/HTML widget, `#349` Extension scraping, `#161` Proxmox, `#89` Random wallpaper, `#74` Markets) unless explicitly pulled in later.

## User Stories

- As a homelab operator, I can install third-party SDK integrations from custom registries while reviewing and approving their exact permissions.
- As a user, I see what matters right now under my dashboard clock as prioritized, aggregated Activity pills, with quiet ambient Glanceables as fallback.
- As a user, I can organize Links into icon/emoji Link Groups and expandable Folder tiles, and search everything from an animated bottom toolbar.
- As an existing Dashwise v1 user, I can migrate my PocketBase data to Go v2.0 without unexpected data loss and with a rehearsed rollback path.

## Implementation Decisions

- **Sequencing**: Six phases executed in dependency order (`v2-01-base` → `v2-02-icons` → `v2-03-activities` → `v2-04-redesign` → `v2-05-extra` → `v2-testing`).
- **SDK Packaging**: Self-contained `.cjs` bundles produced at publish time via `esbuild --bundle --format=cjs --platform=neutral --target=es2020`; no runtime `npm install` or Node native addons.
- **Unified Scoped API Tokens**: One token management system serving External Activities (`#396`), MCP Server (`#390`), and revocable RSS feeds (`#397`, `#375`).

## Design Decisions

- Cohesive pill-based UI language across the app, updated in [design.md](../../../design.md).
- Activity Clock layout: large clock centered on top with conditional, prioritized Activity pills underneath (and ambient Glanceable pills as fallback).
- Unified Material Symbols Rounded icon system (`#400`) landed before the full UI redesign (`#398`).

## Testing Decisions

- Go unit & integration tests (`go test ./...`) for runtime sandboxing, registries, retention, activities, and PocketBase importer.
- Frontend typecheck, lint, OpenAPI contract check (`bun run check`), and unit tests (`bun run test`).
- Disposable Docker test environment (`bun run dev:testenv`) + E2E smoke suite (`#312`) before production cutover (`#395`).

## Implementation Slices

1. [v2-01-base](./v2-01-base.md) — Integrations Platform (`#402`, `#394`, `#399`), Ops Foundation (`#404`, `#401`), Scoped API Tokens
2. [v2-02-icons](./v2-02-icons.md) — Material Symbols Rounded & Universal Icon Picker (`#400`, `#358`, `#380`)
3. [v2-03-activities](./v2-03-activities.md) — Live Activities, Aggregation, Web Push & Activity Clock (`#352`, `#396`, `#403`)
4. [v2-04-redesign](./v2-04-redesign.md) — v2.0 Dashboard & Home Redesign + Minor UX Wins (`#398`, `#327`, `#309`, `#310`, `#340`, `#348`, `#297`, `#329`, `#391`)
5. [v2-05-extra](./v2-05-extra.md) — News/RSS & Sidequests (`#405`, `#397`, `#370`, `#373`, `#366`, `#375`, `#390`, `#334`, `#367`)
6. [v2-testing](./v2-testing.md) — Go Migration Cutover, Rollback Validation & E2E Tests (`#395`, `#312`, `#361`)

## Acceptance Criteria

- All six phases reach `status: done` with verified builds, tests, and runtime behavior.
- Production cutover from PocketBase to Go v2.0 is rehearsed and documented with zero unexpected data loss.

## Progress

- `v2-01-base`: done (verified Go build/vet/test + Bun typecheck)
- `v2-02-icons`: done (verified Go build/vet/test + Bun typecheck)
- `v2-03-activities`: done (verified Go build/vet/test + Bun typecheck/tests)
- `v2-04-redesign`: reviewed (`draft_completed: true`)
- `v2-05-extra`: reviewed (`draft_completed: true`)
- `v2-testing`: reviewed (`draft_completed: true`)

## Delivery

- Target branch: `go-migration` → `main` (v2.0 release).
