---
title: "v2-03-activities: Live Activities, Web Push & Activity Clock"
status: reviewed
created: 2026-11-27
updated: 2026-11-28
draft_completed: true
implementation_approved: false
---

# v2-03-activities: Live Activities, Web Push & Activity Clock

Parent plan: [Dashwise v2.0](./plan.md) · Issues: `#352`, `#396`, `#403` (+ Activity Clock from `#398`)

## TL;DR

Make live **Activities** the central status layer of Dashwise: add REST + WebSocket external activity endpoints (`#396`, `#352`) with live aggregation/summarization and interactive actions, add background Web Push notifications (`#403`), and ship the redesigned **Activity Clock** (large clock on top, prioritized conditional Activity pills underneath, ambient Glanceable pills as fallback).

## Problem Statement

Notifications are one-shot inbox messages, whereas homelab events (backups running, containers upgrading, Home Assistant restarting) are live, stateful, and often need aggregation or user action. Users also miss critical alerts when Dashwise is closed.

## Goal

Provide a real-time, actionable Activity pipeline from integrations and external scripts to both the dashboard's **Activity Clock** and optional background browser push notifications.

## Requirements

- **Custom & External Activity Endpoints (`#352`, `#396`)**:
  - Extend existing `internal/activities` + `internal/realtimebroker` (no parallel system).
  - Three Activity archetypes: **Condition-based** (`upsert` until false → `clear`), **Process-based** (lifecycle state + optional live `statusText`/recent output and/or optional progress), and **Time-based** (active window / `expiresAt`).
  - REST and WebSocket APIs for creating, updating, and completing activities with persistent activity IDs (no duplication), icons (`v2-02-icons`), contextual links, and lifecycle states (`running`, `paused`, `completed`, `failed`, `cancelled`).
  - **Unified Action Format**: Activity buttons reuse the same action contract as Shortcuts/Integrations (`open-url`, Dashwise-internal actions like opening a modal or toggling a setting, SDK `integration-action`, and optional external WS/webhook callbacks).
  - Authenticate external providers via unified scoped API tokens (`v2-01-base`) and expose the same capabilities in the Integration SDK.
- **Built-in Dashwise Activities & SDK Ownership**:
  - Integrations declare their own Activities in `defineIntegration({ activities })` and own their own summaries (e.g., separate `backups-running` and `backups-failed` activities), each toggleable and prioritizable in Activity Settings.
  - Built-in toggleable Dashwise Activities: System (integration updates available, disconnected integrations, backup/sync running, optional Dashwise update available), Monitoring (service/host down), Notifications (unread/high-priority), News (failed RSS feeds), Calendar (upcoming/ongoing CalDAV events), Weather (precipitation expected soon, severe weather/frost, optional sunrise/sunset).
- **Activity Clock Widget (`#398`)**:
  - Large clock centered on top with a row of compact conditional Activity pills underneath, capped at a configurable max pill count (with `+N` overflow popover) to avoid overcrowding.
  - **Glanceables** remain the quiet ambient pill layer (fallback when no Activities are active, or optionally 1–2 pinned ambient pills alongside active Activities).
- **Browser Push Notifications (`#403`)**:
  - Pure-Go self-hosted VAPID Web Push (zero extra binary/container, negligible RAM) + browser Service Worker so notifications wake the device even when the tab/PWA is closed.
  - Per-device enable/disable, automatic expired subscription cleanup, click-to-open target view/URL, and foreground/background deduplication against active WebSocket sessions.

## Non-Goals

- Full Home Link grid / bottom search bar redesign (handled in `v2-04-redesign`).

## User Stories

- As a user running backups, I see *"3 backups running"* update live under my clock, and if two fail, it escalates to an actionable error pill and optionally sends a Web Push notification.
- As a script author, I can push and update a live deployment activity via REST or WebSocket using a scoped API token.

## Implementation Decisions

- Built on existing `internal/activities`, `internal/realtimebroker`, and `v2-01-base` scoped tokens and retention policies.
- Self-hosted VAPID keys generated and stored in Dashwise config/SQLite for Web Push.

## Design Decisions

- Large clock typography centered above a clean row of frosted pill chips (matching [design.md](../../../design.md) and the user's Home Assistant reference).

## Testing Decisions

- Go tests for activity lifecycle transitions, idempotent updates by persistent ID, aggregation/error escalation, and scoped token auth.
- Service Worker / push subscription lifecycle and deduplication tests.

## Implementation Slices

1. **Slice 3A — External Activity REST & WebSocket APIs (`#352`, `#396`)**: Persistent IDs, lifecycle states, interactive actions, scoped token auth, and SDK host API.
2. **Slice 3B — Activity Aggregation & Settings**: Grouping/summarization rules, priority ordering, and Activity Settings UI.
3. **Slice 3C — Activity Clock Widget**: Clock-above-pills layout, conditional Activity pills, and Glanceable fallback.
4. **Slice 3D — Browser Push Notifications (`#403`)**: VAPID key management, Service Worker, per-device subscriptions, and foreground/background dedup.

## Acceptance Criteria

- External REST/WS clients can create, update, and complete an Activity in real time across connected browsers.
- Multiple related Activities aggregate cleanly under the Activity Clock, falling back to Glanceables when idle.
- Background Web Push delivers when the tab is closed and does not duplicate when open.

## Progress

- Status: `reviewed` (`draft_completed: true`, awaiting explicit `implementation_approved: true`).

## Delivery

- Target: Phase 3 of Dashwise v2.0 (`go-migration`).
