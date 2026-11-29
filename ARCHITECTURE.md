# Architecture

Concise overview of how Dashwise currently works on the `go-migration` branch (verified against the repository).

## System Overview

Dashwise is a Bun-managed monorepo with a React/Vite single-page frontend (`apps/web`) and a Go 1.26 backend (`apps/backend`) backed by an embedded SQLite database. In production, a single Go binary serves both the REST/WebSocket API and the built static frontend assets.

```text
apps/web (React + Vite SPA)
   │  HTTP / WebSocket (OpenAPI-generated TypeScript client)
   ▼
apps/backend (Go 1.26 single binary, cmd/dashwise)
   ├── API handlers (*api packages) & OpenAPI contract (openapi.yaml)
   ├── Domain packages (links, news, monitoring, caldav, notifications, activities, pages, views, shortcuts, wallpapers, auth, deviceauth)
   ├── Common Resource Layer (resources, resourcesync)
   ├── Integration Runtimes
   │     ├── Go YAML Runtime (yamlruntime, integrations)
   │     └── Go Embedded JS Runtime (jsruntime, sdkmanager, sdkproviders)
   ├── Realtime Broker (realtimebroker, realtimeapi)
   ├── Background Jobs (backgroundjobs)
   └── SQLite Persistence & Migrations (DATA_DIR / DATABASE_PATH)
```

## Repository Layout

- `apps/web` — React SPA (Vite, shadcn/ui, TanStack Query/Router). Generated API client lives in `apps/web/src/lib/api`.
- `apps/backend/cmd/dashwise` — Go server entry point.
- `apps/backend/internal/` — Domain, API, runtime, sync, realtime, and storage packages.
- `apps/backend/openapi.yaml` — Canonical API contract; generates `apps/web/public/openapi.json`, `packages/api-types/src/openapi.ts`, and `apps/web/src/lib/api`.
- `packages/` — Shared workspace packages:
  - `api-types`, `types`, `foundation`, `app-icon`, `assets`
  - `integrations-sdk`, `integrations-test-util`, `integrationskit`, `integration-example-rest`
  - `integrations/*` — First-party TypeScript SDK integration packages.
- `pocketbase/` — Legacy migration material (export/import support only; do not add new PocketBase features).
- `docs/` — Topic-specific technical documentation (`Development.md`, `Integrations.md`, `Authentication.md`, `ActivityLayer.md`, `Backup.md`, `Configuration.md`, `Notifications.md`, `News.md`, `Screensaver.md`, `YamlResourceIntegrations.md`, `Architecture-Implementation-Plan.md`).

## Core Data Flow

1. **Resources as the Common Data Layer**: Built-in domains (Links, News, Monitoring, Calendar) and integrations (YAML collections and SDK providers) synchronize records into the owner-scoped resource store (`internal/resources`, `internal/resourcesync`).
2. **Queries & Views**: Dashboard widgets, app screens, search, and saved **Views** (`internal/views`) query resources with declared `searchable` and `filterable` fields.
3. **Integrations**:
   - **YAML integrations** execute in `internal/yamlruntime` and materialize endpoint/computed values plus declared resource collections.
   - **SDK integrations** are bundled via `bun run build:go-sdk-bundles` and executed in `internal/jsruntime` via `internal/sdkmanager` with a scoped host API.
4. **Realtime & Background Jobs**: `internal/realtimebroker` fans out live updates (such as activities and state changes) over `internal/realtimeapi`; `internal/backgroundjobs` runs scheduled syncs and maintenance tasks.
5. **Authentication & Secrets**: Built-in email/password auth (`internal/auth`), device auth (`internal/deviceauth`), and encrypted/isolated credential storage (`internal/secrets`).

## Deployment & Operations

- **Production**: Single Docker container (`Dockerfile`, `docker-compose.yaml`) running the Go binary with SQLite persisted under `./dashwise-data` (`DATA_DIR=/data`, `DATABASE_PATH=/data/dashwise.sqlite`).
- **Local Dev**: `bun run dev` runs Go backend (`:3000`) + Vite dev server (`:5173`, proxying API requests), or `docker compose -f docker-compose.dev.yaml up --build`.
- **Disposable Test Env**: `bun run dev:testenv` (`scripts/dev-testenv.sh`) boots an isolated Docker stack and seeds a test user.
- **Health / Readiness**: `GET /api/v1/appConfig`.
