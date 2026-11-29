---
title: "v2-01-base: Integrations Platform & Ops Foundation"
status: reviewed
created: 2026-11-27
updated: 2026-11-28
draft_completed: true
implementation_approved: false
---

# v2-01-base: Integrations Platform & Ops Foundation

Parent plan: [Dashwise v2.0](./plan.md) · Issues: `#402`, `#394`, `#399`, `#404`, `#401`

## TL;DR

Establish the v2.0 backend foundation: sandboxed **SDK Integration** runtime with manifest-declared permissions (`#402`), custom **Integration Registries** (`#394`), **AI Provider** integrations (`#399`), unified scoped API tokens, Docker build metadata (`#404`), and automated data retention/cleanup (`#401`).

## Problem Statement

Third-party SDK integrations cannot currently be installed outside the Dashwise release cycle, nor are their host capabilities restricted by a permission model. Meanwhile, long-running instances lack automated data retention, Docker build provenance, and a unified scoped token system.

## Goal

Ship a secure, self-contained SDK integration platform and operational hygiene layer so all subsequent v2.0 phases build on a stable, observable backend.

## Requirements

- **Sandbox Runtime (`#402`)**:
  - Require a static per-integration `manifest.json` (generated/validated at build/publish time via the Integrations CLI) read by Dashwise *before* loading `bundle.cjs`.
  - Declare capabilities across 8 host-API categories (`integrations.*`): `network` (host allowlist / `"instance_url"`), `websockets` (host allowlist / `"instance_url"`), `storage` (isolated per-instance KV), `filesystem` (scoped `integrations.filesystem` host API with user-bound paths, `read`/`readwrite`, strict path-containment, and Go `fsnotify`-backed `watch` events), `resources` (declared collections), `activities`, `notifications` (`integrations.notifications.send`), and `mcp` (server/tool allowlist).
  - Deny undeclared capabilities by default at the `jsruntime` host-API boundary with typed `PermissionDeniedError` diagnostics.
  - Isolate credentials and persistent storage per **Integration Instance**, and enforce per-instance guardrails (hook/action timeouts, max active timers/WS connections, rate limits on notifications/activities, auto-pause on repeated crashes).
  - Manual update flow: show `"X Integration updates available"` banner in Integration Settings + optional toggleable Dashwise-internal **Activity**; continuing opens a step-through modal reviewing version changes and added/removed permissions, requiring explicit confirmation for new permissions.
  - Extend the Integrations CLI (`bun run integrations` / `packages/integrations-test-util`) with a standalone local test runner (CLI + simple TUI) using a mock `IntegrationsRuntime` that enforces `manifest.json` permissions and supports OpenAPI/fixture mocking without a live Dashwise or external service instance.
- **Custom Integration Registries (`#394`)**:
  - Support official Dashwise registry + user-added `catalog.json` URLs in Integration Settings, with **registry-scoped integration IDs** (separate namespaces).
  - Hybrid static `catalog.json` (discovery metadata) + authoritative per-version `manifestUrl` and `bundleUrl` (all pure-JS dependencies bundled at publish time via `esbuild --bundle --format=cjs --platform=neutral --target=es2020`).
  - **SHA-256 integrity verification for both `manifest.json` and `bundle.cjs`** on download, cached under `DATA_DIR/integrations/<registry>/<id>/<version>/`.
  - **Developer-defined release channels** (`channel: string`, recommending at least `stable`).
  - **One installed version per integration** (version pinning and channel selection at the installed integration level) supporting **multiple independently configured Integration Instances**.
  - Permissions requested by the integration version, granted at the integration level, and optionally further restricted per instance.
  - Published versions declare **both Dashwise and SDK compatibility**.
  - Manual updates by default (with an explicitly enabled auto-update option for development/testing).
  - Optional per-instance data migration hooks run independently for each affected instance on upgrade, with atomic/rollback protection so failed migrations never silently leave an instance partially migrated.
  - Long-lived WebSocket lifecycle management (reconnect backoff, heartbeats, per-instance resource limits) in `jsruntime`.
- **AI Providers (`#399`)**:
  - Built-in **AI Provider** integration type targeting OpenAI-compatible inference endpoints (`baseUrl`, `apiKey` in `internal/secrets`, default `model`).
  - Dedicated **Settings → AI** tab (requiring at least one configured AI Provider integration) with a Default AI Provider and per-use-case controls (enable/disable toggle, provider/model override, and trigger mode).
  - Initial wired use cases in `v2-01-base`: **News summaries** (cached) and **Notification summaries**.
  - Extensible use-case registry so later phases can plug in AI **News Topic Grouping** (AI-generated topic name + summary with batched/cadenced scheduling in `v2-05-extra`), Link auto-tagging, and Activity pill summarization.
- **Unified Scoped API Tokens**:
  - Extend the existing scoped resource API credentials (`2bbbeaa6`) so users can select allowed scopes/purposes at token creation time (e.g., `activities:write`, `mcp` for `/mcp`, `rss:read` for News/Links RSS, and resource access), with revocation and management in Settings.
- **Ops Foundation (`#404`, `#401`)**:
  - Embed `version`, `branch`, `commitSha`, `buildDate`, and `channel` (`stable` / `experimental` / `dev`) via Go `-ldflags` and OCI labels in `Dockerfile` (with `"dev"`/`"unknown"` local fallbacks), expose on the backend API, and display in App Info (`#404`).
  - Configurable retention policies under a new **Data Retention** section in **General Settings** (defaults: Completed Activities `90d`, Notifications `30d`, Raw Monitoring History `30d` while preserving aggregated uptime stats, Integration/Job Logs `14d`, Unsaved News Articles `30d` excluding saved items), with admin-configurable maximum retention caps via environment variables, reusing the existing background cleanup runner (`#401`).

## Non-Goals

- Expanding the legacy YAML integration spec.
- Running `npm install` or native Node.js addons at runtime inside Dashwise.
- Optional / partial per-feature permission grants (decline-some-permissions degradation deferred to post-v2.0).
- OS-level container/WASM process isolation in v2.0 (host-API capability sandboxing first; WASM deferred to future ADR if needed).

## User Stories

- As a user, I can add a custom registry URL, browse available SDK integrations, review their requested permissions, and install or pin a specific version.
- As a user, I can configure an OpenAI-compatible AI Provider integration to summarize news and notifications.
- As an operator, I can see the exact build SHA/version in App Info and configure retention periods so SQLite does not grow unbounded.

## Implementation Decisions

- **Dependency Packaging (Open Q resolved in draft)**: Pure-JS dependencies are bundled at publish time into a single `.cjs` artifact (`--platform=neutral --target=es2020`); Dashwise host APIs are injected at runtime.
- **Permission Model**: Capability-based host API gating inside `apps/backend/internal/jsruntime` with SQLite-persisted per-instance grants.

## Design Decisions

- Permission review modal and third-party registry security warning in Integration Settings.
- Retention settings panel and API Tokens management panel in Settings.

## Testing Decisions

- Go unit tests verifying deny-by-default capability enforcement, permission upgrade detection, registry catalog parsing, and retention cleanup (ensuring active activities and saved news are never deleted).
- Integration tests for AI Provider OpenAI-compatible client and Docker build metadata ldflags fallback.

## Implementation Slices

1. **Slice 1A — Ops Foundation (`#404`, `#401`)**: Build metadata ldflags + OCI labels + API/App Info; configurable retention policies + background cleanup job.
2. **Slice 1B — Unified Scoped API Tokens**: Token storage, scopes, revocation, and Settings UI.
3. **Slice 1C — Sandbox Runtime (`#402`)**: Manifest permission schema, `jsruntime` capability enforcement, per-instance isolation, and approval UI.
4. **Slice 1D — Custom Integration Registries (`#394`)**: `catalog.json` fetcher, package installer/updater, version pinning, channels, and long-lived WS lifecycle.
5. **Slice 1E — AI Providers (`#399`)**: OpenAI-compatible integration type + News/Notification summary hooks.

## Acceptance Criteria

- Undeclared host API calls from an SDK integration are blocked with a clear diagnostic error.
- A custom `catalog.json` registry can be added, browsed, installed, and upgraded with permission-diff approval.
- Build metadata appears in `/api/v1/...` and App Info; retention cleanup runs safely without touching active records or saved articles.

## Progress

- Status: `reviewed` (`draft_completed: true`, awaiting explicit `implementation_approved: true`).

## Delivery

- Target: Phase 1 of Dashwise v2.0 (`go-migration`).
