# Agent Guidance for dashwise-next

This is a Bun monorepo with a React/Vite frontend and a Go backend. The Go server is the source of truth for API behavior and persistence.

## Project Knowledge (Load Progressively)

- [`GLOSSARY.md`](GLOSSARY.md) — Canonical domain terminology. Consult when naming concepts, writing specs, or resolving ambiguous terms.
- [`ARCHITECTURE.md`](ARCHITECTURE.md) — Current system structure, modules, data flows, and deployment. Consult before architectural or cross-layer changes.
- [`design.md`](design.md) — Visual identity, tokens, glassmorphism rules, and UI conventions. Consult for all frontend UI work.
- [`docs/adr/`](docs/adr/) — Architectural Decision Records for significant trade-offs.
- [`plans/active/`](plans/active/) and [`plans/archive/`](plans/archive/) — Canonical Git-based implementation plans.
- `docs/` — Topic-specific references (e.g., `docs/Integrations.md`, `docs/Development.md`, `docs/ActivityLayer.md`). Load only the doc relevant to the task.

## Project layout

- `apps/web` — the retained React SPA and Vite build.
- `apps/backend/cmd/dashwise` — Go server entry point.
- `apps/backend/internal` — Go API, domain, runtime, storage, and background job packages.
- `apps/backend/openapi.yaml` — API contract used to generate client types.
- `packages` — shared frontend and integration SDK packages, Go assets, and shared types.
- `pocketbase` — legacy migration material; do not add new PocketBase-backed behavior.

## Working guidance

- Use Bun for monorepo dependency and frontend workflows. Go work belongs in `apps/backend` and Go modules under `packages`.
- Implement API and persistence behavior in the Go backend under `apps/backend/internal`.
- Keep the current user-facing frontend in `apps/web`; use shared packages when a change serves both the app and integration authors.
- Update `apps/backend/openapi.yaml` and generated client artifacts when API contracts change.
- SDK integrations are TypeScript packages in `packages/integrations`; their trusted bundles run in the Go JavaScript runtime. YAML integrations use the Go YAML runtime.
- Treat resources as the common data layer. Views, widgets, search, and app screens should query resources where that preserves the product behavior.
- New persistent data uses the Go SQLite database and its migrations. Do not add PocketBase migrations for new features.
- Follow `design.md` for frontend UI work.
- When working with OpenClaw, also follow [.agents/openclaw/INSTRUCTIONS.md](.agents/openclaw/INSTRUCTIONS.md).

## Useful commands

- `bun install`
- `bun run dev` — Go backend (`:3000`) + Vite web app (`:5173`)
- `bun run build` — Build all workspaces
- `bun run lint` / `bun run typecheck` / `bun run test`
- `bun run generate` — Regenerate OpenAPI JSON, TypeScript types, and API SDK from `apps/backend/openapi.yaml`
- `bun run check` — Runs `lint`, `typecheck`, and `check:generated`
- `bun run build:go-sdk-bundles` — Rebuild Go-embedded SDK integration bundles
- `bun run dev:testenv` — Boot disposable Docker test environment (`GET /api/v1/appConfig` for readiness)
- `go build ./...` and `go vet ./...` and `go test ./...` from `apps/backend`
