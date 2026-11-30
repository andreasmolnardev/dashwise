---
title: "v2-04-redesign: v2.0 Dashboard & Home Redesign"
status: reviewed
created: 2026-11-27
updated: 2026-11-30
draft_completed: true
implementation_approved: true
---

# v2-04-redesign: v2.0 Dashboard & Home Redesign

Parent plan: [Dashwise v2.0](./plan.md) · Issues: `#398`, `#327`, `#309`, `#310`, `#340`, `#348`, `#297`, `#329`, `#391`

## TL;DR

Deliver the cohesive v2.0 UI redesign (`#398`)—pill-based surfaces, wider single-column default, animated bottom search bar, icon/emoji **Link Groups**, vertical Home Link grid with expandable **Folder** tiles, translucent Edit modals, and compact widgets—alongside the minor UX improvements scheduled directly for v2.0.

## Problem Statement

The v1 dashboard layout is crowded by default side columns, uses inconsistent surface shapes, scrolls home links horizontally, and lacks compact, icon-first organization for Links, Folders, and Shortcuts.

## Goal

Ship a cleaner, calmer, pill-driven v2.0 interface that prioritizes organization and visual hierarchy while respecting [design.md](../../../design.md).

## Requirements

- **Shared UI Package & Design Mockup Playground**:
  - Extract reusable UI primitives from `apps/web/src/components/ui/` into a dedicated shared workspace package `packages/ui` (`@dashwise/ui`), consumed by `apps/web` (and reusable by `apps/website` / mockups).
  - Create a standalone `packages/design-mockup` Vite app (excluded from Docker builds) consuming `@dashwise/ui`, featuring a collapsible **Design Inspector Overlay** to:
    - Switch between draft iterations (e.g., Activity Clock variants, Link Group Switcher styles, tile layouts, Page Switcher placements).
    - Live-tweak global CSS design tokens: frosted blur/opacity, surface tint/border opacity, and per-component border radii (pills, cards, tiles, modals, inputs), with reset/export-to-CSS-vars support.
- **Core Redesign (`#398`)**:
  - Iterate on the v2.0 visual direction in `packages/design-mockup` and update [design.md](../../../design.md) before full implementation.
  - Cohesive pill styling across the UI, including a lighter/secondary **sliding-pill tab bar** variant (no outer background pill; only the selected tab has the animated sliding pill).
  - Wider main column template with side columns disabled by default.
  - Floating bottom **Search pill** (strictly Search-only) that animates to center-screen and expands when opened; **bottom-left `dashwise/current-page-name`** wordmark bar where clicking `dashwise`/logo opens QuickLaunch and clicking `/current-page-name` opens a matching QuickLaunch-style Page Switcher popover (removing top page tabs).
  - **Link Group Switcher** above the Home Links grid supporting switchable layout styles (current style, centered, and the secondary sliding-pill tab bar with icons/emojis).
  - Home Link grid with vertical scrolling, varying tile sizes (`Small 1x1` icon-only, `Medium ~1.5x1` icon + label, `Large 2x2` expandable **Folders** that can stay expanded), optional drag-to-resize morphing between available tile layouts, and icon-first option to hide labels.
  - Revamped translucent/blurred Edit Link and Edit Widget modals (no opaque surface).
  - Compact widgets utilizing color and icons.
- **Inline Page Editing & "Add to page" Modal** *(replaces `/settings/pages`)*:
  - Remove the **Pages** tab from `SettingsLayout` (`/settings/pages` redirects to `/{pageName}?edit=1`, preserving deep links such as `?editPage=...&editWidget=...`).
  - In the dashboard bottom row (`BottomNavbar`), add an **Edit** button and a **`+` (Add)** button next to it:
    - Clicking **`+`** opens the **"Add to page"** modal directly.
    - Clicking **Edit** toggles inline **Editing Mode** for the current page.
  - While in **Editing Mode**, the bottom bar transforms into a frosted card of the **same height** showing:
    - Left: **`Editing <PAGENAME>`**
    - Right: **`+`** button (opens the **"Add to page"** modal), an **Edit layout** button (grid icon) that opens an **"Edit page layout"** modal to switch between layout templates, and a **Done** button (plus `Esc`) to exit Editing Mode.
  - **Inline Editing capabilities**:
    - Each widget in Editing Mode displays a **widget header bar** with:
      - Left: **drag handle icon** + **widget name**
      - Right: **edit icon** (opens the widget's properties/configuration modal, including clock/glanceables for `main-clock`) and **delete icon** (removes the widget)
    - Supports drag-and-drop widget reordering (within and across enabled columns) via the drag handle, plus resizing.
    - Changes auto-save immediately to `/api/v1/pageConfig` (matching existing page editor behavior).
  - **"Add to page" Modal** (translucent/blurred surface):
    - Title: **`Add to page`** with a top tab bar: **`Widget`** and **`Link`**.
    - **`Link` tab**: Displays the existing Add Link form (`LinkDetailsForm`).
    - **`Widget` tab**: Groups available widgets **by source** (e.g., Built-in / integration display name) and lists them in **rows—one row per widget** (with icon, name, description, and add action). Adding a widget appends it to the `middle` column by default (or offers a quick column selector when side columns are enabled).
- **Minor v2.0 UX Features**:
  - `#327` Widget options dropdown: resize widgets.
  - `#309` Shortcuts options popover + `#310` Shortcuts in Home Links + `#297` SearchItems states.
  - `#340` Multiple default weather locations (toggle via Shortcut) + `#348` Precipitation summary in weather overview widget.
  - `#329` Image widget endpoint caching.
  - `#391` Edit integration modal: show details for CalDAV/calendar integrations.

## Non-Goals

- Icon system migration (completed in `v2-02-icons`).
- Activity Clock core (completed in `v2-03-activities`).

## User Stories

- As a user, I can switch between icon/emoji Link Groups, expand/collapse Folder tiles on a vertically scrolling grid, and hide labels for an icon-first look.
- As a user, I can open search from the bottom toolbar, see live Shortcut states, and toggle between multiple weather locations.

## Implementation Decisions

- Preserve backward compatibility with existing Page configs while providing clean defaults for new v2.0 layout templates.
- Update [design.md](../../../design.md) as part of Slice 4A.

## Design Decisions

- Follow [design.md](../../../design.md) frosted glassmorphism, Geist typography, and `oklch` palette (no uppercase/wide-tracking text).
- Run `design-unslop` / UI review before marking the phase complete.

## Testing Decisions

- `bun run check` (`lint`, `typecheck`, `check:generated`) and `bun run test`.
- Interactive browser verification of desktop and mobile viewports (bottom search animation, vertical grid, expandable folders, modal translucency).

## Implementation Slices

1. **Slice 4A — Layout Shell, Pills & Bottom Search Bar**: Updated `design.md`, wider single-column default, pill primitives, animated bottom-to-center search bar, and `#297` SearchItems states.
2. **Slice 4B — Home Links, Icon/Emoji Link Groups & Expandable Folders**: Vertical grid, varying tile sizes, expandable Folder tiles, optional hidden labels, and `#310`/`#309` Shortcuts in Home Links & popover.
3. **Slice 4C — Inline Page Editing & "Add to page" Modal**: Remove Pages tab from Settings (redirect `/settings/pages` → `/{page}?edit=1`), add Edit + `+` buttons in `BottomNavbar`, same-height `"Editing <PAGENAME>"` bar with `+` / Edit layout (grid icon → `"Edit page layout"` template modal) / Done, inline widget drag-and-drop/remove/edit/resize, and `"Add to page"` modal (`Widget` grouped by source in rows + `Link` using `LinkDetailsForm`).
4. **Slice 4D — Modals, Compact Widgets & Polish**: Translucent Edit Link/Widget modals, `#327` widget resizing, `#340`/`#348` weather enhancements, `#329` image widget caching, and `#391` CalDAV edit modal details.

## Acceptance Criteria

- All `#398` redesign items and minor UX issues (`#327`, `#309`, `#310`, `#340`, `#348`, `#297`, `#329`, `#391`) are implemented and verified on desktop and mobile.

## Progress

- Status: `reviewed` (`draft_completed: true`, awaiting explicit `implementation_approved: true`).

## Delivery

- Target: Phase 4 of Dashwise v2.0 (`go-migration`).
