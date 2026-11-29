---
title: "v2-02-icons: Material Symbols Rounded & Universal Icon Picker"
status: reviewed
created: 2026-11-27
updated: 2026-11-28
draft_completed: true
implementation_approved: false
---

# v2-02-icons: Material Symbols Rounded & Universal Icon Picker

Parent plan: [Dashwise v2.0](./plan.md) · Issues: `#400`, `#358`, `#380`

## TL;DR

Standardize Dashwise on self-hosted **Material Symbols Rounded**, introduce a unified source-aware icon data model and reusable icon picker (supporting Material Symbols, `selfh.st/icons`, emojis, direct image URLs, and improved favicon discovery), and migrate all existing icon pickers and stored icon references.

## Problem Statement

Iconography across Dashwise is fragmented across multiple icon sets and pickers, Shortcuts do not share the unified icon package (`#358`), and favicon discovery fails for self-hosted services that don't serve `/favicon.ico` (`#380`). The v2.0 redesign (`#398`) needs a single, cohesive icon foundation first.

## Goal

Deliver one source-aware icon model, renderer, and picker used everywhere in Dashwise, with lossless migration of existing stored icon references.

## Requirements

- **Material Symbols Rounded (`#400`)**:
  - Self-host the complete variable icon font; generate a searchable icon registry.
  - Shared `MaterialSymbolsIcon` React component supporting filled (default) and outlined variants, sizes, theme foreground, custom solid colors, and gradient fills.
  - Replace existing general-purpose UI icons across the app.
- **Universal Icon Picker (`#400`, `#358`)**:
  - Single reusable component supporting both popover and modal presentation.
  - Selected-icon card (preview, name/source, remove), unified `"Search or enter URL"` input, grouped results by source, and a Customize tab (showing only options supported by the selected source) with live preview.
  - Sources: Material Symbols Rounded, `selfh.st/icons` (with light/dark variants), Emojis, direct remote image URLs, and website favicons.
  - Recently used icons, keyboard navigation, and virtualized/lazy-loaded grids.
  - Replace all existing icon pickers (Links, Link Groups, Widgets, Shortcuts `#358`, Pages, etc.).
- **Improved Favicon & URL Handling (`#400`, `#380`)**:
  - Auto-distinguish direct image URLs from website URLs and preview before confirming.
  - Multi-strategy reliable favicon discovery: parse HTML `<link rel="icon">`, `<link rel="shortcut icon">`, `<link rel="apple-touch-icon">`, web app manifests, and `/favicon.ico` fallback (allowing private LAN IPs and optional self-signed TLS for homelab services while blocking cloud metadata/SSRF targets).
  - Cache retrieved icons both server-side (`DATA_DIR/icons-cache/`) and client-side (immutable/long-lived HTTP cache headers + browser cache) for instant rendering.
- **Unified Icon Model**:
  - Source-aware icon reference: `source` (`"material" | "selfhst" | "emoji" | "url" | "favicon"`), `value`, optional `variant` (`"filled" | "outlined"`, default `"filled"` for Material Symbols), and optional `color` (`theme | solid | gradient` for Material Symbols).
  - *Note:* Full v1 → v2 legacy icon migration is consolidated into the end-of-v2.0 migration plan in [v2-testing.md](./v2-testing.md) once all v2.0 schemas are final.

## Non-Goals

- Full dashboard layout redesign (handled in `v2-04-redesign`).

## User Stories

- As a user, I can pick any Material Symbol, selfh.st logo, emoji, image URL, or website favicon from the same picker anywhere in Dashwise and customize its color/fill.
- As a user adding Proxmox or CUPS as a Link, Dashwise reliably discovers its icon even when `/favicon.ico` is absent.

## Implementation Decisions

- Unified source-aware icon data model persisted in Go/SQLite and shared via `packages/app-icon` / `packages/types`.
- Backend favicon discovery endpoint hardened against SSRF with caching.

## Design Decisions

- Follow [design.md](../../../design.md) glassmorphism and shadcn/ui conventions for the popover/modal picker.

## Testing Decisions

- Unit tests for icon reference migration (legacy → unified model) and HTML/manifest favicon extraction (`#380`).
- Frontend tests for picker source grouping, URL vs. search detection, and customization persistence.

## Implementation Slices

1. **Slice 2A — Unified Icon Model & Self-Hosted Material Symbols**: Data model, migration helpers, self-hosted variable font, registry, and `MaterialSymbolsIcon`.
2. **Slice 2B — Hardened Favicon & URL Discovery (`#380`)**: Backend HTML/manifest favicon parser, SSRF validation, and icon caching.
3. **Slice 2C — Universal Icon Picker Component**: Popover/modal picker, virtualized grouped search, Customize tab, and recently used icons.
4. **Slice 2D — App-Wide Rollout (`#358`)**: Replace all existing UI icons and icon pickers across Links, Widgets, Shortcuts, and Settings.

## Acceptance Criteria

- All general-purpose UI icons render via Material Symbols Rounded.
- One universal icon picker is used everywhere; legacy icon references render without breakage.
- Favicon discovery succeeds for sites using `<link rel="icon">` / manifest icons without `/favicon.ico`.

## Progress

- Status: `reviewed` (`draft_completed: true`, awaiting explicit `implementation_approved: true`).

## Delivery

- Target: Phase 2 of Dashwise v2.0 (`go-migration`).
