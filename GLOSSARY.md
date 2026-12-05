# Glossary

Canonical domain terminology for Dashwise. Use these terms consistently across discussions, specifications, documentation, and code.

## Core Data & Organization

- **Resource**: A typed, owner-scoped data record in Dashwise's common data layer—synchronized from built-in domains (Links, News, Monitoring, Calendar) or **Integrations**—with searchable and filterable fields.
- **Resource Collection**: A typed, owner-scoped grouping of **Resources** (such as a Link Group, Folder, Shortcut App, or custom group) supporting parent/child hierarchy and ordered many-to-many membership across any resource types.
- **View**: A data visualization combining a **Resource** query with a component that renders the resulting data (displayed inside a **Widget** or on a dedicated screen).
- **Page**: A user-configured dashboard surface (such as `home` or `lab`) containing a layout of **Widgets** and page-specific preferences. Users can have multiple Pages.

## Dashboard & UI Surfaces

- **Glanceable**: A discrete, mostly static one-line bit of ambient information (optionally with an icon, e.g., date or weather) that avoids the visual weight of a full **Widget**. In v2.0, Glanceables act as quiet ambient pills or fallbacks when no higher-priority **Activity** is active.
- **Widget**: A modular, movable, resizable container block placed on any dashboard **Page** or **Frame** (everything on a dashboard is a Widget). A Widget owns its container chrome (such as header and placement) and renders a **View** or interactive actions.
- **Shortcut**: An interactive action triggered from Dashwise (e.g., via Spotlight-like search or Home surfaces). Unlike a **Link** (which only opens a URL), a Shortcut executes a Dashwise-internal or external action and may reflect live state.
- **Link** *(synonym: Bookmark)*: A saved URL or service managed in Dashwise. Links are fundamentally organized into **Link Groups** (making Dashwise a bookmark manager) and may optionally be displayed as tiles in the Home links section.
- **Link Group**: A top-level collection/workspace of **Links** and **Folders** (represented by an icon or emoji in v2.0).
- **Folder**: A collapsible/expandable container of **Links** within a **Link Group**.
- **Activity**: A live, stateful, real-time status or event—either momentary (e.g., *"Home Assistant is restarting"*) or sticky and actionable (e.g., *"failed backup"*, *"4 Docker container upgrades available"*)—surfaced when relevant. Activities update in place over their lifecycle, can aggregate related items (e.g., *"3 backups running"*, *"2 backups failed"*), and have configurable visibility and priority.
- **Notification**: A discrete, point-in-time alert pushed into the user's inbox (e.g., via HTTP GET/POST from external tools like Shoutrrr, integrations, or an **Activity** milestone) and optionally delivered via browser push. Unlike an **Activity**, a Notification is a one-shot message rather than a live, stateful item.
- **Frame** *(synonym: Screensaver)*: Dashwise's built-in full-screen/idle display mode that renders **Widgets** and clock/glanceable information over configured wallpapers.

## Integrations

- **Integration**: Any connector between Dashwise and an external app or service—contributing data, actions, **Widgets**, **Glanceables**, **Shortcuts**, **Activities**, **Notifications**, or capabilities (such as **CalDAV** or **AI Providers**).
- **SDK Integration**: A bundled JavaScript/TypeScript integration executed in Dashwise's sandboxed runtime. This is the primary extensibility model for v2.0 (supporting REST, WebSockets, custom registries, and declared permissions).
- **YAML Integration**: A declarative REST integration defined in YAML. Maintained for compatibility without expanding the YAML spec.
- **Integration Instance**: A user-configured installation of an **Integration** with its own isolated settings, credentials, and approved permissions.
- **Integration Registry**: A catalog source (official or user-added) for discovering, installing, and updating versioned **SDK Integrations** independently of Dashwise releases.
- **AI Provider**: An **Integration** targeting an OpenAI-compatible inference endpoint, used by Dashwise features such as News and Notification summaries.

## Built-in Domains

- **News**: The built-in RSS/feed aggregation domain managing **Subscriptions**, fetched articles, topic grouping, and saved items.
- **Monitoring**: The built-in uptime and service/host health tracking domain.
- **Calendar**: Built-in CalDAV calendar integration and event synchronization.
- **Device Auth**: Built-in device login / authentication flow for companion apps (e.g., Frame Companion, browser extension) without an external identity provider.
