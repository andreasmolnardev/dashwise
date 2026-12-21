# Dashwise Rune Migration Plan

## Status

- **Branch:** `rune-migration` (branched from `v2-redesign` @ `a956bef0`)
- **State:** Approved for implementation (Wave 1 audits complete; baseline benchmark running)
- **Rune Pin:** `https://github.com/anomalyco/rune` (`dev` @ `424edab72bdc611a0c85ebbbb119d37034f29a71`)
- **Rust Toolchain:** `stable` (targets: native + `wasm32-unknown-unknown`), `wasm-bindgen-cli 0.2.129`

## Architecture Decision

Rewrite the Dashwise frontend (`apps/web`, React/Vite SPA) in **Rune** (`apps/rune-web`, Rust → WASM/WebGPU with automatic `CpuPainter` fallback) while **retaining the Go backend** (`apps/backend`).

Why:
- `audit-backend` confirmed `apps/backend` is cleanly decoupled behind HTTP JSON + WebSocket APIs (140 OpenAPI paths / 197 ops + 3 WebSockets). The only React/Vite coupling is the dev auto-login URL string in `cmd/dashwise/main.go:36`.
- Keeping the Go backend preserves SQLite persistence & migrations, YAML/JS SDK integration runtimes, Shoutrrr notifications, CalDAV, OIDC, AI, WebPush, and background jobs with zero regression risk.
- Keeping the Go backend enables an apples-to-apples Docker benchmark comparing **Go + React** (baseline on port `3116`) vs **Go + Rune (WASM)** (on port `3117`).

## Critical Rune Constraints (from `audit-rune`)

1. **Avoid the `wasm32` `jspi` trap:** Use `default-features = false` on `wasm32` with `["a11y-tree","cpu-boot","embedded-fonts","partial-damage","retained-paint","text-edit","web-browser"]` so the WASM bundle works in Safari, Firefox, and older Chromium (not only Chromium 137+).
2. **No COOP/COEP required:** Serve `.wasm` as `application/wasm` and `.mjs` as `text/javascript`. CSP (if any) needs `'wasm-unsafe-eval'`.
3. **Browser I/O:** Rune ships no HTTP/WS/storage client. Build `apps/rune-web/src/net.rs` using `web_sys` (`fetch`, `WebSocket`, `localStorage`, `sessionStorage`) + `js_sys::futures::spawn_local` + `AppHandle::update_if`.
4. **Routing:** Use Rune's built-in URL/history APIs (`Cx::current_url()`, `App::on_url_change`, `Tx::push_url`, `Tx::replace_url`, `App::same_tab_router`).
5. **Glassmorphism & Icons:** Use `El::backdrop_blur` (renders on WebGPU; degrades cleanly to translucent fill + delicate border on `CpuPainter`). Bundle SVG/Shape icons and avoid relying on system symbol fonts on web.
6. **Headless PNG Verification:** Use `rune`'s built-in `Runtime` (not `rune-headless`, which is ARIA state machines) for headless unit tests and PNG snapshots on Linux ARM64 without a GPU.

## Backend Adjustments (`apps/backend`)

- Register explicit MIME types for `.wasm` (`application/wasm`) and `.mjs` (`text/javascript`) in `internal/app/server.go` static handler.
- Add appropriate `Cache-Control` split (`no-cache` for `index.html`, immutable/long-lived for hashed assets).
- Add a multi-stage `Dockerfile.rune` (or build flag) that builds `apps/rune-web` with Rust + `wasm-bindgen` and copies the WASM dist into `/app/public` of the Go binary image.

## Frontend Parity Matrix & Vertical Slices

All slices own distinct Rust modules under `apps/rune-web/src/` so parallel swarm workers do not collide:

| Slice | Module(s) | Covers (from `audit-web`) |
| --- | --- | --- |
| **0. Core Foundation** | `Cargo.toml`, `src/lib.rs`, `src/main.rs`, `src/theme.rs`, `src/state.rs`, `src/net.rs`, `src/storage.rs`, `src/ws.rs`, `src/api.rs`, `src/icons.rs`, `src/router.rs`, `src/ui.rs` | Rune workspace, design tokens (`design.md` `oklch` + frosted surfaces + Geist/Inter typography), HTTP client, auth token + `X-Session-Id` storage, WebSocket client (`/api/v1/activity`, live host stats), URL routing, reusable frosted UI primitives (buttons, cards, inputs, modals, badges, switches, dropdowns, SVG icon set) |
| **1. Auth & Onboarding** | `src/views/auth.rs`, `src/views/onboarding.rs`, `src/views/frame.rs` | `/auth`, `/auth/login`, `/auth/signup`, `/auth/sso/callback`, device code display/approval flow, `/onboarding`, `/frame`, session restore & auto-redirect |
| **2. App Shell, CommandBar & Search** | `src/views/shell.rs`, `src/views/command_bar.rs` | Sidebar app shell (`LayoutTemplate`), navigation rail, `Ctrl/Cmd+K` CommandBar + SearchBar with dynamic shortcut type filter pills, bangs, fuzzy/resource search, notifications bell badge, keyboard navigation |
| **3. Dashboard & Widgets** | `src/views/dashboard.rs`, `src/views/widgets.rs` | `/home`, `/:page`, page switcher, wallpaper backdrop, frosted widget grid, glanceables carousel (time/date/weather/greetings/etc.), built-in widget types (links, weather, news, monitoring, calendar, clock, notes, integration/YAML/SDK widgets), edit mode (add/remove/reorder widgets) |
| **4. Links & Views Apps** | `src/views/links.rs`, `src/views/views_app.rs` | `/links/*`, `/apps/links/*` (groups, folders, links CRUD, search, tags, favorites, icon picker preview), `/apps/views` (saved views querying `/api/v1/resources`, filters, table/card rendering) |
| **5. News & Notifications Apps** | `src/views/news.rs`, `src/views/notifications.rs` | `/apps/news`, `/apps/news/:feedId` (feed list, categories, saved articles, refresh trigger, article reader drawer, mark read), notifications inbox/drawer/toast stack & topic/token views |
| **6. Monitoring App** | `src/views/monitoring.rs` | `/apps/monitoring`, `/apps/monitoring/notifications`, `/apps/monitoring/hosts/:hostId` (live WS stats streaming, CPU/RAM/disk/network sparklines & bars), `:monitorId`, SDK resource detail view, HTTP monitor status checks & refresh |
| **7. Settings Suite** | `src/views/settings.rs` (+ `settings_*.rs` submodules if needed) | `/settings` + all 9 subpages: `general`, `account`, `appearance` (theme, frosted blur/alpha, wallpaper), `pages` (added to nav), `activities`, `integrations` (YAML & SDK instances + test connection), `search` (bangs/shortcuts), `screensaver`, `apps` (retention, build-info, backup/export, AI settings) |
| **8. Packaging & Benchmark** | `Dockerfile.rune`, `apps/backend/internal/app/server.go`, headless PNG tests | Compile `wasm32-unknown-unknown` + `wasm-bindgen`, serve from Go container (`dashwise-rune-app` on port `3117`), run full baseline vs Rune comparison report |

## Verification & Delivery

1. `cargo check` (native) + `cargo test` (native headless tests + PNG snapshots for core screens)
2. `cargo build --target wasm32-unknown-unknown --release` + `wasm-bindgen` output verified (check `jspi` is absent via `cargo tree -e features -i rune-core --target wasm32-unknown-unknown`)
3. `go test ./...` in `apps/backend` (confirm backend changes don't break existing tests)
4. Independent Docker container `dashwise-rune-app` on port `3117` (isolated temp data dir) compared side-by-side against `dashwise-baseline-app` on port `3116` (build time, image size, bundle size raw+gzip, cold start, idle CPU/RAM, HTTP latency, job run CPU/RAM)
5. Commit and push `rune-migration` branch to `origin`
