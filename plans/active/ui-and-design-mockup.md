---
title: Shared UI Package (@dashwise/ui) & Design Mockup Playground
status: in-progress
created: 2026-11-29
updated: 2026-11-29
draft_completed: true
implementation_approved: true
---

# Shared UI Package (`@dashwise/ui`) & Design Mockup Playground

Related plan: [v2-04-redesign.md](./v2/v2-04-redesign.md) · Design system: [design.md](../../design.md)

## TL;DR

Extract all reusable web UI primitives, shared CSS theme styles, and shared dashboard components into `packages/ui` (`@dashwise/ui`), wire `apps/web` to consume it, and add a built-in **Mockup Mode** directly inside `apps/web` (e.g., `/mockup` route, zero backend required) featuring the collapsible **Design Inspector Overlay** (draft switcher, frosted glass, per-component border radii, and animation presets) using the exact real `apps/web` components and v2.0 redesign features.

## Problem Statement

Currently, all UI primitives (`apps/web/src/components/ui/`), CSS theme tokens, and reusable UI widgets live inside `apps/web`. Iterating rapidly on the v2.0 redesign (`#398`) requires decoupling reusable UI components from business logic and providing an interactive design sandbox where draft layouts and global visual tokens can be compared side-by-side.

## Goal

- Ship `packages/ui` (`@dashwise/ui`) as the single source of truth for Dashwise's UI primitives, shared CSS styles/tokens, and reusable UI components, consumed directly by `apps/web`.
- Ship `packages/design-mockup` (`bun run dev:mockup` on `:5174`) as a zero-backend-dependency Vite playground using `@dashwise/ui` with a floating **Design Inspector Overlay**.

## Requirements

- **`packages/ui` (`@dashwise/ui`)**:
  - Move all 25 primitives from `apps/web/src/components/ui/`, the shared `cn()` helper, and the shared CSS theme/frosted-glass styles into `packages/ui`.
  - Expose clean TypeScript exports (including shared UI components such as the icon picker where decoupled from app-specific APIs, and the new secondary sliding-pill tab bar primitive).
  - Parameterize frosted appearance (blur, surface opacity, border opacity) and per-component border radii (pills, cards/widgets, tiles, modals, inputs) via CSS custom properties so both `apps/web` and `packages/design-mockup` can theme them cleanly.
  - Update `apps/web` imports to consume `@dashwise/ui` with zero visual or functional regressions.
- **`packages/design-mockup`**:
  - Standalone Vite + React app (`bun run dev:mockup` on `:5174`), excluded from `Dockerfile` production builds.
  - Consumes `@dashwise/ui` directly.
  - **Floating Design Inspector Overlay** (collapsible, draggable or corner-docked):
    - **Draft Iteration Switcher**: switch between v2.0 draft layouts (e.g., *Draft A: Centered Clock + Pill Row*, *Draft B: Compact Header*, Link Group Switcher styles including secondary sliding-pill tab bar, Page Switcher placements).
    - **Frosted Glass Controls**: live sliders for backdrop blur (`px`), surface opacity, border opacity, and light/dark wallpaper presets.
    - **Per-Component Border Radii**: live sliders for pills, cards/widgets, link tiles, modals, and inputs.
    - **Export & Reset**: copy current CSS variables / `design.md` token snippet and reset to defaults.
  - **Initial Mockup Surfaces** (realistic mock data, no backend required):
    - Activity Clock + conditional Activity pills + ambient Glanceables
    - Link Group Switcher + vertical Home Link Tiles (Small `1x1`, Medium `~1.5x1`, Large `2x2` expandable Folders, optional hidden labels)
    - Bottom Search Pill → animated center-screen Spotlight expansion
    - Compact color/icon Widgets
    - Translucent/blurred Edit Link & Edit Widget Modal

## Non-Goals

- Wiring real backend APIs or persistence into `packages/design-mockup`.
- Migrating `apps/web` to the v2.0 redesign layout yet (that happens in [v2-04-redesign.md](./v2/v2-04-redesign.md) after iterating in the mockup).
- Including `packages/design-mockup` in production Docker images.

## User Stories

- As a designer/developer, I can run `bun run dev:mockup`, flip between v2.0 draft layouts, tweak frosted blur and component border radii live, and export the winning CSS token values.
- As a developer, I import UI primitives and shared styles from `@dashwise/ui` in `apps/web`, `packages/design-mockup`, and future apps.

## Implementation Decisions

- **Workspace layout**: `packages/ui` (`@dashwise/ui`) + `packages/design-mockup` (`@dashwise/design-mockup`), matching root `workspaces: ["apps/*", "packages/*", ...]`.
- **Token architecture**: CSS custom properties (`--dw-blur`, `--dw-surface-alpha`, `--dw-border-alpha`, `--dw-radius-pill`, `--dw-radius-card`, `--dw-radius-tile`, `--dw-radius-modal`, `--dw-radius-input`) defined in `packages/ui` styles and live-overridden on `:root` by the Design Inspector Overlay.
- **Docker exclusion**: Verify `.dockerignore` / `Dockerfile` does not bundle `packages/design-mockup` into the production image.

## Design Decisions

- Follow [design.md](../../design.md) (`oklch` palette, Geist / Geist Mono typography, frosted glassmorphism, no uppercase/wide-tracking text).
- Keep the Design Inspector Overlay itself subtle and collapsible so it never obscures the mockup canvas.

## Testing Decisions

- `bun run check` (`lint`, `typecheck`, `check:generated`), `bun run build`, and `bun run test` must pass after extracting `packages/ui` and updating `apps/web`.
- Verify `packages/design-mockup` builds cleanly (`bun --cwd packages/design-mockup run build`).

## Implementation Slices

1. **Slice 1 — Extract `packages/ui` (`@dashwise/ui`) & Wire `apps/web`**: Move all 25 UI primitives, `cn()`, shared CSS styles/tokens, and reusable UI components into `packages/ui`; update `apps/web` imports and verify `bun run check` + `bun run build`.
2. **Slice 2 — Scaffold `packages/design-mockup` + Floating Design Inspector Overlay**: Create standalone Vite app (`bun run dev:mockup`), build the collapsible Inspector Overlay (draft switcher, frosted glass sliders, per-component radius sliders, wallpaper presets, CSS export & reset).
3. **Slice 3 — v2.0 Draft Iterations & Mockup Surfaces**: Build realistic interactive v2.0 draft iterations (Activity Clock + pills, Link Group Switcher variants, vertical Home Link tiles + expandable Folders, animated bottom Search pill, compact widgets, translucent Edit modal).

## Acceptance Criteria

- `apps/web` builds, lints, typechecks, and passes tests using `@dashwise/ui`.
- `bun run dev:mockup` launches the standalone design playground with working draft switching, live frosted/radius token controls, and CSS export.
- Production Docker build remains unaffected by `packages/design-mockup`.

## Progress

- Status: `done` (`implementation_approved: true`)
- Slice 1 (`packages/ui` + `apps/web`): complete
- Slice 2 (`packages/design-mockup` + Design Inspector Overlay): complete
- Slice 3 (v2.0 draft iterations & interactive mockup surfaces): complete

## Delivery

- Target branch: `go-migration`.
