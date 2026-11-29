---
title: "v2-05-extra: News/RSS & Ecosystem Sidequests"
status: reviewed
created: 2026-11-27
updated: 2026-11-28
draft_completed: true
implementation_approved: false
---

# v2-05-extra: News/RSS & Ecosystem Sidequests

Parent plan: [Dashwise v2.0](./plan.md) · Issues: `#405`, `#397`, `#370`, `#373`, `#366`, `#375`, `#390`, `#334`, `#367`

## TL;DR

Complete the "Dashwise also organizes it" outbound/filtering story: News import blacklists (`#405`), exposing Dashwise News as private RSS feeds (`#397`), News UX/proxy polish (`#370`, `#373`, `#366`), verifying Links RSS (`#375`), plus the **Dashwise MCP Server** (`#390`) and optional Activity-WS sharing sidequests (`#334`, `#367`).

## Problem Statement

Dashwise aggregates News and Resources internally, but users cannot filter out noisy feed items before import, re-export curated News feeds to external readers (like a TV launcher), or let AI agents query their organized Dashwise data via MCP.

## Goal

Make Dashwise's News and Resource layers cleanly filterable and consumable externally via RSS and MCP.

## Requirements

- **News Filtering & Export (`#405`, `#397`)**:
  - Blacklist of words/URLs/patterns preventing matching feed items from being imported (`#405`).
  - Expose individual or combined News subscriptions as private, unguessable, revocable RSS feeds under Apps Settings, preserving original authors/dates/URLs + originating subscription attribution (`#397`).
  - Verify existing Links RSS (`#375`) on `go-migration` and close if complete.
- **News Polish (`#370`, `#373`, `#366`)**:
  - Close subscribe modal immediately and refresh only the updated/added feed (`#370`).
  - Improve proxy feed support (`#373`) and title-based topic grouping (`#366`).
- **Dashwise MCP Server (`#390`)**:
  - Served at `/mcp`, authenticated by `v2-01-base` scoped API tokens with explicit per-token scopes: read-only access to organized Resources, Links, News, and Activities; opt-in Shortcut/Action execution scope; and opt-in Integration management scope.
- **Optional Stretch Goals (`#334`, `#367`) & Website Revamp**:
  - File sharing (`#334`) and snippet sharing (`#367`) through the Activity Layer WebSocket (optional stretch goals at the end of `v2-05-extra`).
  - Bring `dashwise-homelab/website` into this monorepo as a separate workspace (e.g., `apps/website`) with its own Vercel build pipeline, completely excluded from Dashwise Docker builds.

## Non-Goals

- Building a full external RSS reader UI.

## User Stories

- As a user, I can blacklist keywords/URLs so noisy items never enter my News feed, and export my combined YouTube subscriptions as a private RSS URL for my TV launcher.
- As a user, I can connect an AI assistant to Dashwise via MCP using a scoped token to search my links, news, and live activities.

## Implementation Decisions

- Reuse `v2-01-base` revocable scoped tokens and the existing Links RSS rendering pattern (`6381b8cd`, `ccabdc97`) for News RSS (`#397`).

## Design Decisions

- Manage exposed News RSS feeds and blacklists cleanly inside Apps Settings → News.

## Testing Decisions

- Go tests for blacklist matching, RSS XML validity/attribution, token revocation, and MCP tool handlers.

## Implementation Slices

1. **Slice 5A — News Blacklist & Exposed RSS (`#405`, `#397`, `#375`)**: Import-time blacklist rules, revocable News RSS endpoints, and verification of `#375`.
2. **Slice 5B — News UX & Proxy Polish (`#370`, `#373`, `#366`)**: Modal refresh behavior, proxy feed handling, and topic grouping.
3. **Slice 5C — Dashwise MCP Server (`#390`)**: Scoped-token MCP endpoint exposing Resources, Links, and Activities.
4. **Slice 5D — Optional Activity WS Sharing (`#334`, `#367`)**: File and snippet sharing over Activity WebSocket (if kept in v2.0).

## Acceptance Criteria

- Blacklisted items are skipped during feed import; exposed News RSS feeds validate in standard RSS readers and immediately reflect new articles.
- MCP clients can authenticate with a scoped token and query Dashwise resources.

## Progress

- Status: `reviewed` (`draft_completed: true`, awaiting explicit `implementation_approved: true`).

## Delivery

- Target: Phase 5 of Dashwise v2.0 (`go-migration`).
