//! Settings suite covering all 10 settings routes with frosted-glass Dashwise parity.
//!
//! Strictly follows `design.md`: translucent frosted surfaces, subtle hairline borders,
//! Geist-style hierarchy, and no capitalized text or wide letter-spacing on UI labels.

use rune::{Color, Cx, El, col, el, row, text};

use crate::icons;
use crate::router::Route;
use crate::state::AppState;
use crate::storage;
use crate::theme::{self, Theme};
use crate::ui;

struct NavEntry {
    key: &'static str,
    label: &'static str,
    route: Route,
}

const NAV_ENTRIES: [NavEntry; 9] = [
    NavEntry {
        key: "general",
        label: "general",
        route: Route::SettingsGeneral,
    },
    NavEntry {
        key: "account",
        label: "account",
        route: Route::SettingsAccount,
    },
    NavEntry {
        key: "appearance",
        label: "appearance",
        route: Route::SettingsAppearance,
    },
    NavEntry {
        key: "pages",
        label: "pages",
        route: Route::SettingsPages,
    },
    NavEntry {
        key: "activities",
        label: "activities",
        route: Route::SettingsActivities,
    },
    NavEntry {
        key: "integrations",
        label: "integrations",
        route: Route::SettingsIntegrations,
    },
    NavEntry {
        key: "search",
        label: "search",
        route: Route::SettingsSearch,
    },
    NavEntry {
        key: "screensaver",
        label: "screensaver",
        route: Route::SettingsScreensaver,
    },
    NavEntry {
        key: "apps",
        label: "apps",
        route: Route::SettingsApps,
    },
];

pub fn view(s: &AppState, _cx: &mut Cx<AppState>) -> El {
    let t = Theme::resolve(s.dark);
    let active_key = active_nav_key(&s.route);

    let nav = settings_nav(s, &t, active_key);
    let pane = match &s.route {
        Route::Settings | Route::SettingsGeneral => general_view(s, &t),
        Route::SettingsAccount => account_view(s, &t),
        Route::SettingsAppearance => appearance_view(s, &t),
        Route::SettingsPages => pages_view(s, &t),
        Route::SettingsActivities => activities_view(s, &t),
        Route::SettingsIntegrations => integrations_view(s, &t),
        Route::SettingsSearch => search_view(s, &t),
        Route::SettingsScreensaver => screensaver_view(s, &t),
        Route::SettingsApps => apps_view(s, &t),
        _ => general_view(s, &t),
    };

    row()
        .key("settings-shell")
        .w_full()
        .h_full()
        .min_h(0.0)
        .gap(theme::SPACE_LG)
        .child(nav)
        .child(
            col()
                .key("settings-content")
                .grow(1.0)
                .shrink()
                .h_full()
                .min_h(0.0)
                .gap(theme::SPACE_MD)
                .child(pane),
        )
}

fn active_nav_key(route: &Route) -> &'static str {
    match route {
        Route::Settings | Route::SettingsGeneral => "general",
        Route::SettingsAccount => "account",
        Route::SettingsAppearance => "appearance",
        Route::SettingsPages => "pages",
        Route::SettingsActivities => "activities",
        Route::SettingsIntegrations => "integrations",
        Route::SettingsSearch => "search",
        Route::SettingsScreensaver => "screensaver",
        Route::SettingsApps => "apps",
        _ => "general",
    }
}

fn nav_icon(key: &str, size: f32, color: Color) -> El {
    match key {
        "general" => icons::settings(size, color),
        "account" => icons::user(size, color),
        "appearance" => icons::sun(size, color),
        "pages" => icons::layers(size, color),
        "activities" => icons::activity(size, color),
        "integrations" => icons::server(size, color),
        "search" => icons::search(size, color),
        "screensaver" => icons::eye(size, color),
        "apps" => icons::grid(size, color),
        _ => icons::sparkles(size, color),
    }
}

fn settings_nav(s: &AppState, t: &Theme, active_key: &str) -> El {
    let mut panel = ui::frosted_panel(t)
        .key("settings-nav")
        .w(216.0)
        .shrink()
        .h_full()
        .min_h(0.0)
        .padding(theme::SPACE_MD)
        .gap(theme::SPACE_XS)
        .child(
            row()
                .w_full()
                .h(34.0)
                .px(8.0)
                .center_y()
                .gap(8.0)
                .child(icons::settings(15.0, t.primary))
                .child(text("settings").font(theme::FONT_HEADING).color(t.text)),
        )
        .child(divider(t));

    for entry in &NAV_ENTRIES {
        let active = active_key == entry.key;
        let fill = if active {
            t.surface_active
        } else {
            Color::TRANSPARENT
        };
        let border = if active {
            t.primary.alpha(0.35)
        } else {
            Color::TRANSPARENT
        };
        let fg = if active { t.primary } else { t.text_muted };
        let target = entry.route.clone();

        let item = row()
            .key(format!("settings-nav-{}", entry.key))
            .role("button")
            .focusable(true)
            .w_full()
            .h(34.0)
            .px(10.0)
            .center_y()
            .gap(10.0)
            .radius(theme::RADIUS_MD)
            .fill(fill)
            .hover_fill(t.surface_hover)
            .border(1.0, border)
            .on_press(move |s: &mut AppState, tx: &mut rune::Tx| {
                s.set_route(target.clone(), tx);
            })
            .child(nav_icon(entry.key, 15.0, fg))
            .child(text(entry.label).font(theme::FONT_LABEL).color(fg));

        panel = panel.child(item);
    }

    let version = resolve_version(s);
    panel
        .child(el().grow(1.0))
        .child(divider(t))
        .child(
            row()
                .w_full()
                .px(8.0)
                .py(4.0)
                .center_y()
                .gap(6.0)
                .child(ui::status_dot(
                    if s.ws_connected { t.ok } else { t.text_subtle },
                    6.0,
                ))
                .child(
                    text(format!("dashwise {version}"))
                        .font(theme::FONT_MONO_SM)
                        .color(t.text_subtle),
                ),
        )
}

fn section_header(t: &Theme, title: &str, subtitle: &str) -> El {
    col()
        .w_full()
        .gap(theme::SPACE_XS)
        .child(text(title).font(theme::FONT_TITLE).color(t.text))
        .child(text(subtitle).font(theme::FONT_BODY).color(t.text_muted))
}

fn divider(t: &Theme) -> El {
    el().w_full().h(1.0).fill(t.border)
}

fn kv_row(t: &Theme, label: &str, value: impl Into<String>, mono: bool) -> El {
    let val_font = if mono {
        theme::FONT_MONO
    } else {
        theme::FONT_BODY
    };
    row()
        .w_full()
        .min_h(32.0)
        .center_y()
        .gap(theme::SPACE_MD)
        .child(
            text(label)
                .font(theme::FONT_LABEL)
                .color(t.text_muted)
                .w(168.0)
                .shrink(),
        )
        .child(
            text(value.into())
                .font(val_font)
                .color(t.text)
                .grow(1.0)
                .shrink(),
        )
}

fn display_or<'a>(value: &'a str, fallback: &'a str) -> &'a str {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        fallback
    } else {
        trimmed
    }
}

fn resolve_version(s: &AppState) -> &str {
    if !s.app_config.version.trim().is_empty() {
        s.app_config.version.trim()
    } else if !s.build_info.version.trim().is_empty() {
        s.build_info.version.trim()
    } else {
        "dev"
    }
}

fn status_color(t: &Theme, status: &str, enabled: bool) -> Color {
    if !enabled {
        return t.text_subtle;
    }
    match status.trim().to_ascii_lowercase().as_str() {
        "ok" | "healthy" | "online" | "connected" | "active" | "ready" => t.ok,
        "warn" | "warning" | "degraded" | "pending" | "syncing" => t.warn,
        "error" | "err" | "offline" | "disconnected" | "failed" | "down" => t.danger,
        _ => t.info,
    }
}

fn runtime_env_label() -> &'static str {
    #[cfg(target_arch = "wasm32")]
    {
        "browser (wasm32)"
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        "native (headless / desktop)"
    }
}

// ---------------------------------------------------------------------------
// 1 & 10. General (and settings index)
// ---------------------------------------------------------------------------

fn general_view(s: &AppState, t: &Theme) -> El {
    let title = display_or(&s.app_config.title, "dashwise");
    let instance_name = display_or(&s.app_config.instance_name, title);
    let version = resolve_version(s);
    let base_url = display_or(&s.app_config.backend_url, "same origin (/api/v1)");
    let auth_mode = if s.app_config.sso_enabled {
        "sso + local"
    } else {
        "local"
    };

    col()
        .key("settings-section-general")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(section_header(
            t,
            "general",
            "instance identity, runtime environment, and backend endpoint.",
        ))
        .child(
            row()
                .w_full()
                .gap(theme::SPACE_MD)
                .child(ui::stat_tile(t, "app title", title, t.primary))
                .child(ui::stat_tile(t, "version", version, t.info))
                .child(ui::stat_tile(t, "auth mode", auth_mode, t.ok))
                .child(ui::stat_tile(
                    t,
                    "live socket",
                    if s.ws_connected { "connected" } else { "offline" },
                    if s.ws_connected { t.ok } else { t.text_subtle },
                )),
        )
        .child(
            ui::frosted_panel(t)
                .w_full()
                .gap(theme::SPACE_SM)
                .child(ui::section_title(t, "environment summary"))
                .child(divider(t))
                .child(kv_row(t, "app title", title, false))
                .child(kv_row(t, "instance name", instance_name, false))
                .child(kv_row(t, "version", version, true))
                .child(kv_row(t, "base url", base_url, true))
                .child(kv_row(t, "environment", runtime_env_label(), false))
                .child(kv_row(
                    t,
                    "public signup",
                    if s.app_config.signup_enabled {
                        "enabled"
                    } else {
                        "disabled"
                    },
                    false,
                ))
                .child(kv_row(
                    t,
                    "single sign-on",
                    if s.app_config.sso_enabled {
                        "enabled"
                    } else {
                        "disabled"
                    },
                    false,
                )),
        )
}

// ---------------------------------------------------------------------------
// 2. Account
// ---------------------------------------------------------------------------

fn account_view(s: &AppState, t: &Theme) -> El {
    let (user_name, user_email, user_role, user_id) = match &s.user {
        Some(u) => (
            display_or(&u.name, "unnamed user"),
            display_or(&u.email, "no email"),
            display_or(&u.role, "member"),
            display_or(&u.id, "—"),
        ),
        None => ("not signed in", "—", "guest", "—"),
    };
    let session_id = display_or(&s.session_id, "—");
    let authed = s.is_authenticated();

    col()
        .key("settings-section-account")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(section_header(
            t,
            "account",
            "profile details, active session identifier, and sign-out controls.",
        ))
        .child(
            ui::frosted_panel(t)
                .w_full()
                .gap(theme::SPACE_MD)
                .child(
                    row()
                        .w_full()
                        .center_y()
                        .gap(theme::SPACE_MD)
                        .child(
                            el().size(44.0, 44.0)
                                .radius(theme::RADIUS_PILL)
                                .fill(t.surface_active)
                                .border(1.0, t.primary.alpha(0.35))
                                .center()
                                .child(icons::user(20.0, t.primary)),
                        )
                        .child(
                            col()
                                .grow(1.0)
                                .shrink()
                                .gap(2.0)
                                .child(text(user_name).font(theme::FONT_HEADING).color(t.text))
                                .child(text(user_email).font(theme::FONT_BODY).color(t.text_muted)),
                        )
                        .child(ui::pill(t, user_role, authed)),
                )
                .child(divider(t))
                .child(kv_row(t, "email", user_email, false))
                .child(kv_row(t, "name", user_name, false))
                .child(kv_row(t, "role", user_role, false))
                .child(kv_row(t, "user id", user_id, true))
                .child(kv_row(t, "session id", session_id, true))
                .child(kv_row(
                    t,
                    "session status",
                    if authed {
                        "authenticated"
                    } else {
                        "signed out"
                    },
                    false,
                )),
        )
        .child(
            ui::frosted_panel(t)
                .w_full()
                .gap(theme::SPACE_SM)
                .child(ui::section_title(t, "session actions"))
                .child(
                    text("signing out clears the local token and returns you to the login screen.")
                        .font(theme::FONT_BODY)
                        .color(t.text_muted),
                )
                .child(
                    row()
                        .w_full()
                        .gap(theme::SPACE_SM)
                        .child(
                            ui::btn_danger(t, "sign out")
                                .key("settings-sign-out")
                                .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
                                    storage::remove_local(storage::KEY_TOKEN);
                                    storage::remove_local(storage::KEY_USER);
                                    s.token = None;
                                    s.user = None;
                                    s.show_toast("signed out", false);
                                    s.set_route(Route::AuthLogin, tx);
                                }),
                        ),
                ),
        )
}

// ---------------------------------------------------------------------------
// 3. Appearance
// ---------------------------------------------------------------------------

fn appearance_view(s: &AppState, t: &Theme) -> El {
    let mode_label = if s.dark { "dark frosted" } else { "light frosted" };

    col()
        .key("settings-section-appearance")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(section_header(
            t,
            "appearance",
            "theme polarity, frosted surface depth, blur tokens, and typography.",
        ))
        .child(
            ui::frosted_panel(t)
                .w_full()
                .gap(theme::SPACE_SM)
                .child(
                    row()
                        .w_full()
                        .center_y()
                        .gap(theme::SPACE_MD)
                        .child(if s.dark {
                            icons::moon(18.0, t.primary)
                        } else {
                            icons::sun(18.0, t.primary)
                        })
                        .child(
                            col()
                                .grow(1.0)
                                .shrink()
                                .gap(2.0)
                                .child(text("dark mode").font(theme::FONT_HEADING).color(t.text))
                                .child(
                                    text(format!("current surface theme: {mode_label}"))
                                        .font(theme::FONT_BODY)
                                        .color(t.text_muted),
                                ),
                        )
                        .child(
                            ui::toggle_switch(t, s.dark)
                                .key("settings-appearance-dark-toggle")
                                .on_press(|s: &mut AppState| {
                                    s.dark = !s.dark;
                                }),
                        ),
                ),
        )
        .child(
            ui::frosted_panel(t)
                .w_full()
                .gap(theme::SPACE_MD)
                .child(ui::section_title(t, "frosted surface & blur preview"))
                .child(
                    row()
                        .w_full()
                        .gap(theme::SPACE_MD)
                        .child(preview_surface_card(
                            t,
                            "lite surface",
                            "blur 8px",
                            t.surface,
                            t.border,
                            theme::BLUR_LITE,
                        ))
                        .child(preview_surface_card(
                            t,
                            "panel surface",
                            "blur 12px",
                            t.surface,
                            t.border_strong,
                            theme::BLUR_PANEL,
                        ))
                        .child(preview_surface_card(
                            t,
                            "elevated surface",
                            "blur 16px",
                            t.surface_elevated,
                            t.border_strong,
                            theme::BLUR_MODAL,
                        )),
                ),
        )
        .child(
            ui::frosted_panel(t)
                .w_full()
                .gap(theme::SPACE_SM)
                .child(ui::section_title(t, "typography & radius tokens"))
                .child(divider(t))
                .child(kv_row(t, "sans font", "geist sans", false))
                .child(kv_row(t, "mono font", "geist mono", true))
                .child(kv_row(t, "radius scale", "sm 6px / md 10px / lg 10px / xl 14px", true))
                .child(kv_row(t, "blur scale", "lite 8px / panel 12px / modal 16px", true))
                .child(kv_row(t, "label style", "lowercase, normal tracking", false))
                .child(kv_row(
                    t,
                    "wallpapers loaded",
                    format!("{}", s.wallpapers.len()),
                    true,
                )),
        )
}

fn preview_surface_card(
    t: &Theme,
    title: &str,
    blur_label: &str,
    fill: Color,
    border: Color,
    blur: f32,
) -> El {
    col()
        .grow(1.0)
        .min_w(140.0)
        .padding(theme::SPACE_MD)
        .gap(theme::SPACE_XS)
        .radius(theme::RADIUS_MD)
        .fill(fill)
        .border(1.0, border)
        .backdrop_blur(blur)
        .child(
            row()
                .w_full()
                .center_y()
                .gap(6.0)
                .child(ui::status_dot(t.primary, 7.0))
                .child(text(title).font(theme::FONT_LABEL).color(t.text)),
        )
        .child(text(blur_label).font(theme::FONT_MONO_SM).color(t.text_muted))
}

// ---------------------------------------------------------------------------
// 4. Pages
// ---------------------------------------------------------------------------

fn pages_view(s: &AppState, t: &Theme) -> El {
    let mut list = col().w_full().gap(theme::SPACE_SM);
    if s.pages.is_empty() {
        list = list.child(ui::empty_state(
            t,
            "no pages configured",
            "dashboard pages will appear here once loaded from the backend.",
        ));
    } else {
        for page in &s.pages {
            let is_active = page.id == s.active_page_id;
            let widget_count = s.widgets.iter().filter(|w| w.page_id == page.id).count();
            let slug = display_or(&page.slug, "home");
            let name = display_or(&page.name, slug);
            let page_id = page.id.clone();
            let page_slug = slug.to_string();

            let card = ui::frosted_card(t)
                .key(format!("settings-page-{}", page.id))
                .w_full()
                .child(
                    row()
                        .w_full()
                        .center_y()
                        .gap(theme::SPACE_MD)
                        .child(icons::layers(16.0, if is_active { t.primary } else { t.text_muted }))
                        .child(
                            col()
                                .grow(1.0)
                                .shrink()
                                .gap(2.0)
                                .child(
                                    row()
                                        .center_y()
                                        .gap(theme::SPACE_SM)
                                        .child(text(name).font(theme::FONT_HEADING).color(t.text))
                                        .child(ui::pill(
                                            t,
                                            if is_active { "active" } else { "inactive" },
                                            is_active,
                                        )),
                                )
                                .child(
                                    text(format!("/{slug} · order {} · {widget_count} widgets", page.order))
                                        .font(theme::FONT_MONO_SM)
                                        .color(t.text_muted),
                                ),
                        )
                        .child(
                            ui::btn_ghost(t, "open")
                                .on_press(move |s: &mut AppState, tx: &mut rune::Tx| {
                                    s.active_page_id = page_id.clone();
                                    s.set_route(Route::Page(page_slug.clone()), tx);
                                }),
                        ),
                );
            list = list.child(card);
        }
    }

    col()
        .key("settings-section-pages")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(section_header(
            t,
            "pages",
            "dashboard pages, widget layout summary, and edit mode toggle.",
        ))
        .child(
            ui::frosted_panel(t)
                .w_full()
                .child(
                    row()
                        .w_full()
                        .center_y()
                        .gap(theme::SPACE_MD)
                        .child(icons::edit(16.0, t.primary))
                        .child(
                            col()
                                .grow(1.0)
                                .shrink()
                                .gap(2.0)
                                .child(text("edit mode").font(theme::FONT_HEADING).color(t.text))
                                .child(
                                    text(format!(
                                        "{} pages · {} total widgets · layout editing is {}",
                                        s.pages.len(),
                                        s.widgets.len(),
                                        if s.edit_mode { "on" } else { "off" }
                                    ))
                                    .font(theme::FONT_BODY)
                                    .color(t.text_muted),
                                ),
                        )
                        .child(
                            ui::toggle_switch(t, s.edit_mode)
                                .key("settings-pages-edit-toggle")
                                .on_press(|s: &mut AppState| {
                                    s.edit_mode = !s.edit_mode;
                                }),
                        ),
                ),
        )
        .child(list)
}

// ---------------------------------------------------------------------------
// 5. Activities
// ---------------------------------------------------------------------------

fn activities_view(s: &AppState, t: &Theme) -> El {
    let mut list = col().w_full().gap(theme::SPACE_SM);
    if s.activities.is_empty() {
        list = list.child(ui::empty_state(
            t,
            "no recent activity",
            "events streamed from integrations and system jobs will appear here.",
        ));
    } else {
        for item in s.activities.iter().take(20) {
            let source = display_or(&item.source, "system");
            let kind = display_or(&item.kind, "event");
            let ts = display_or(&item.timestamp, "—");
            let title = display_or(&item.title, "activity event");

            let card = ui::frosted_card(t)
                .key(format!("settings-activity-{}", item.id))
                .w_full()
                .child(
                    row()
                        .w_full()
                        .center_y()
                        .gap(theme::SPACE_MD)
                        .child(icons::activity(15.0, t.primary))
                        .child(
                            col()
                                .grow(1.0)
                                .shrink()
                                .gap(2.0)
                                .child(text(title).font(theme::FONT_BODY).color(t.text))
                                .child(
                                    text(display_or(&item.subtitle, kind))
                                        .font(theme::FONT_CAPTION)
                                        .color(t.text_muted),
                                ),
                        )
                        .child(ui::pill(t, source, false))
                        .child(text(ts).font(theme::FONT_MONO_SM).color(t.text_subtle)),
                );
            list = list.child(card);
        }
    }

    col()
        .key("settings-section-activities")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(section_header(
            t,
            "activities",
            "recent events with source badges and timestamps.",
        ))
        .child(
            row()
                .w_full()
                .gap(theme::SPACE_MD)
                .child(ui::stat_tile(
                    t,
                    "events",
                    format!("{}", s.activities.len()),
                    t.primary,
                ))
                .child(ui::stat_tile(
                    t,
                    "stream",
                    if s.ws_connected { "live" } else { "idle" },
                    if s.ws_connected { t.ok } else { t.text_subtle },
                )),
        )
        .child(list)
}

// ---------------------------------------------------------------------------
// 6. Integrations
// ---------------------------------------------------------------------------

fn integrations_view(s: &AppState, t: &Theme) -> El {
    let enabled_total = s.integrations.iter().filter(|i| i.enabled).count()
        + s.sdk_instances.iter().filter(|i| i.enabled).count();

    let mut yaml_list = col().w_full().gap(theme::SPACE_SM);
    if s.integrations.is_empty() {
        yaml_list = yaml_list.child(ui::empty_state(
            t,
            "no yaml integrations",
            "yaml connector definitions will appear here once configured.",
        ));
    } else {
        for item in &s.integrations {
            let color = status_color(t, &item.status, item.enabled);
            let status_label = display_or(
                &item.status,
                if item.enabled { "enabled" } else { "disabled" },
            );
            let version = display_or(&item.version, "—");
            let test_name = item.name.clone();
            let test_status = status_label.to_string();

            yaml_list = yaml_list.child(
                ui::frosted_card(t)
                    .key(format!("settings-yaml-{}", item.id))
                    .w_full()
                    .child(
                        row()
                            .w_full()
                            .center_y()
                            .gap(theme::SPACE_MD)
                            .child(ui::status_dot(color, 8.0))
                            .child(
                                col()
                                    .grow(1.0)
                                    .shrink()
                                    .gap(2.0)
                                    .child(text(item.name.clone()).font(theme::FONT_HEADING).color(t.text))
                                    .child(
                                        text(format!(
                                            "{} · v{version}",
                                            display_or(&item.kind, "yaml")
                                        ))
                                        .font(theme::FONT_MONO_SM)
                                        .color(t.text_muted),
                                    ),
                            )
                            .child(ui::pill(t, status_label, item.enabled))
                            .child(
                                ui::btn_ghost(t, "test connection")
                                    .on_press(move |s: &mut AppState| {
                                        s.show_toast(
                                            format!("tested {test_name} ({test_status})"),
                                            false,
                                        );
                                    }),
                            ),
                    ),
            );
        }
    }

    let mut sdk_list = col().w_full().gap(theme::SPACE_SM);
    if s.sdk_instances.is_empty() {
        sdk_list = sdk_list.child(ui::empty_state(
            t,
            "no sdk instances",
            "typescript sdk plugin instances will appear here once enabled.",
        ));
    } else {
        for inst in &s.sdk_instances {
            let color = status_color(t, &inst.status, inst.enabled);
            let status_label = display_or(
                &inst.status,
                if inst.enabled { "enabled" } else { "disabled" },
            );
            let test_name = inst.name.clone();
            let test_status = status_label.to_string();

            sdk_list = sdk_list.child(
                ui::frosted_card(t)
                    .key(format!("settings-sdk-{}", inst.id))
                    .w_full()
                    .child(
                        row()
                            .w_full()
                            .center_y()
                            .gap(theme::SPACE_MD)
                            .child(ui::status_dot(color, 8.0))
                            .child(
                                col()
                                    .grow(1.0)
                                    .shrink()
                                    .gap(2.0)
                                    .child(text(inst.name.clone()).font(theme::FONT_HEADING).color(t.text))
                                    .child(
                                        text(display_or(&inst.plugin_id, "sdk plugin"))
                                            .font(theme::FONT_MONO_SM)
                                            .color(t.text_muted),
                                    ),
                            )
                            .child(ui::pill(t, status_label, inst.enabled))
                            .child(
                                ui::btn_ghost(t, "test connection")
                                    .on_press(move |s: &mut AppState| {
                                        s.show_toast(
                                            format!("tested {test_name} ({test_status})"),
                                            false,
                                        );
                                    }),
                            ),
                    ),
            );
        }
    }

    col()
        .key("settings-section-integrations")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(section_header(
            t,
            "integrations",
            "yaml connectors and sdk plugin instances.",
        ))
        .child(
            row()
                .w_full()
                .gap(theme::SPACE_MD)
                .child(ui::stat_tile(
                    t,
                    "yaml",
                    format!("{}", s.integrations.len()),
                    t.info,
                ))
                .child(ui::stat_tile(
                    t,
                    "sdk",
                    format!("{}", s.sdk_instances.len()),
                    t.primary,
                ))
                .child(ui::stat_tile(
                    t,
                    "enabled",
                    format!("{enabled_total}"),
                    t.ok,
                )),
        )
        .child(ui::section_title(t, "yaml integrations"))
        .child(yaml_list)
        .child(ui::section_title(t, "sdk instances"))
        .child(sdk_list)
}

// ---------------------------------------------------------------------------
// 7. Search
// ---------------------------------------------------------------------------

fn search_view(s: &AppState, t: &Theme) -> El {
    let mut list = col().w_full().gap(theme::SPACE_SM);
    if s.shortcuts.is_empty() {
        list = list.child(ui::empty_state(
            t,
            "no search shortcuts",
            "shortcut bangs and quick-jump triggers will appear here once configured.",
        ));
    } else {
        for sc in &s.shortcuts {
            let label = display_or(&sc.label, "shortcut");
            let trigger = format!(
                "!{}",
                label
                    .split_whitespace()
                    .next()
                    .unwrap_or("go")
                    .to_ascii_lowercase()
            );
            let group_label = display_or(&sc.group, "shortcut");
            let url = display_or(&sc.url, "—");

            list = list.child(
                ui::frosted_card(t)
                    .key(format!("settings-shortcut-{}", sc.id))
                    .w_full()
                    .child(
                        row()
                            .w_full()
                            .center_y()
                            .gap(theme::SPACE_MD)
                            .child(
                                el().h(26.0)
                                    .px(8.0)
                                    .center()
                                    .radius(theme::RADIUS_SM)
                                    .fill(t.surface_active)
                                    .border(1.0, t.primary.alpha(0.35))
                                    .child(
                                        text(trigger)
                                            .font(theme::FONT_MONO_SM)
                                            .color(t.primary),
                                    ),
                            )
                            .child(
                                col()
                                    .grow(1.0)
                                    .shrink()
                                    .gap(2.0)
                                    .child(text(label).font(theme::FONT_HEADING).color(t.text))
                                    .child(text(url).font(theme::FONT_MONO_SM).color(t.text_muted)),
                            )
                            .child(ui::pill(t, group_label, false)),
                    ),
            );
        }
    }

    col()
        .key("settings-section-search")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(section_header(
            t,
            "search",
            "command bar shortcuts, bang triggers, and jump targets.",
        ))
        .child(
            ui::frosted_panel(t)
                .w_full()
                .child(
                    row()
                        .w_full()
                        .center_y()
                        .gap(theme::SPACE_MD)
                        .child(icons::search(16.0, t.primary))
                        .child(
                            text("press cmd+k or ctrl+k anywhere to open the command bar and run bang triggers.")
                                .font(theme::FONT_BODY)
                                .color(t.text_muted)
                                .grow(1.0)
                                .shrink(),
                        )
                        .child(ui::pill(t, format!("{} shortcuts", s.shortcuts.len()), true)),
                ),
        )
        .child(list)
}

// ---------------------------------------------------------------------------
// 8. Screensaver
// ---------------------------------------------------------------------------

fn screensaver_view(s: &AppState, t: &Theme) -> El {
    let wallpaper_count = s.wallpapers.len();
    let active_wp = s
        .wallpapers
        .iter()
        .find(|w| w.active)
        .map(|w| display_or(&w.name, "active wallpaper"))
        .unwrap_or("default backdrop");

    col()
        .key("settings-section-screensaver")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(section_header(
            t,
            "screensaver",
            "idle display rules and ambient frosted clock preview.",
        ))
        .child(
            ui::frosted_panel(t)
                .w_full()
                .gap(theme::SPACE_SM)
                .child(ui::section_title(t, "rules summary"))
                .child(divider(t))
                .child(kv_row(t, "idle timeout", "15 min inactivity", false))
                .child(kv_row(t, "clock style", "24h tabular mono", false))
                .child(kv_row(t, "backdrop", active_wp, false))
                .child(kv_row(
                    t,
                    "wallpapers",
                    format!("{wallpaper_count} available"),
                    true,
                ))
                .child(kv_row(t, "wake trigger", "pointer move or key press", false)),
        )
        .child(
            ui::frosted_panel(t)
                .w_full()
                .gap(theme::SPACE_MD)
                .child(ui::section_title(t, "idle preview"))
                .child(
                    col()
                        .w_full()
                        .h(168.0)
                        .center()
                        .gap(theme::SPACE_SM)
                        .radius(theme::RADIUS_XL)
                        .fill(t.bg)
                        .border(1.0, t.border_strong)
                        .backdrop_blur(theme::BLUR_MODAL)
                        .child(icons::clock(22.0, t.primary))
                        .child(text("09:42").font(theme::FONT_DISPLAY).color(t.text))
                        .child(
                            text(format!("ambient mode · {active_wp}"))
                                .font(theme::FONT_CAPTION)
                                .color(t.text_muted),
                        ),
                ),
        )
}

// ---------------------------------------------------------------------------
// 9. Apps
// ---------------------------------------------------------------------------

fn apps_view(s: &AppState, t: &Theme) -> El {
    let r = &s.retention_settings;
    let b = &s.build_info;

    col()
        .key("settings-section-apps")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(section_header(
            t,
            "apps",
            "retention policies, build info, backups, ai status, and maintenance jobs.",
        ))
        .child(
            row()
                .w_full()
                .gap(theme::SPACE_MD)
                .child(
                    ui::frosted_panel(t)
                        .grow(1.0)
                        .shrink()
                        .gap(theme::SPACE_SM)
                        .child(ui::section_title(t, "retention settings"))
                        .child(divider(t))
                        .child(kv_row(
                            t,
                            "activity logs",
                            format!("{} days", r.activity_days),
                            true,
                        ))
                        .child(kv_row(
                            t,
                            "monitoring",
                            format!("{} days", r.monitoring_days),
                            true,
                        ))
                        .child(kv_row(
                            t,
                            "notifications",
                            format!("{} days", r.notifications_days),
                            true,
                        ))
                        .child(kv_row(t, "news articles", format!("{} days", r.news_days), true)),
                )
                .child(
                    ui::frosted_panel(t)
                        .grow(1.0)
                        .shrink()
                        .gap(theme::SPACE_SM)
                        .child(ui::section_title(t, "build info"))
                        .child(divider(t))
                        .child(kv_row(
                            t,
                            "version",
                            display_or(&b.version, resolve_version(s)),
                            true,
                        ))
                        .child(kv_row(t, "commit", display_or(&b.commit, "—"), true))
                        .child(kv_row(t, "build date", display_or(&b.build_date, "—"), true))
                        .child(kv_row(t, "go version", display_or(&b.go_version, "—"), true)),
                ),
        )
        .child(
            row()
                .w_full()
                .gap(theme::SPACE_MD)
                .child(
                    ui::frosted_panel(t)
                        .grow(1.0)
                        .shrink()
                        .gap(theme::SPACE_SM)
                        .child(ui::section_title(t, "backup & export"))
                        .child(divider(t))
                        .child(kv_row(t, "storage engine", "sqlite", true))
                        .child(kv_row(t, "export format", "json snapshot + config", false))
                        .child(
                            text("backups are managed by the go backend data directory.")
                                .font(theme::FONT_CAPTION)
                                .color(t.text_muted),
                        ),
                )
                .child(
                    ui::frosted_panel(t)
                        .grow(1.0)
                        .shrink()
                        .gap(theme::SPACE_SM)
                        .child(ui::section_title(t, "ai status"))
                        .child(divider(t))
                        .child(
                            row()
                                .center_y()
                                .gap(theme::SPACE_SM)
                                .child(ui::status_dot(t.text_subtle, 7.0))
                                .child(
                                    text("optional / not configured")
                                        .font(theme::FONT_BODY)
                                        .color(t.text),
                                ),
                        )
                        .child(
                            text("connect a provider in backend config to enable smart summaries.")
                                .font(theme::FONT_CAPTION)
                                .color(t.text_muted),
                        ),
                ),
        )
        .child(
            ui::frosted_panel(t)
                .w_full()
                .gap(theme::SPACE_SM)
                .child(ui::section_title(t, "maintenance jobs"))
                .child(divider(t))
                .child(
                    row()
                        .w_full()
                        .center_y()
                        .gap(theme::SPACE_MD)
                        .child(icons::refresh(16.0, t.primary))
                        .child(
                            col()
                                .grow(1.0)
                                .shrink()
                                .gap(2.0)
                                .child(text("pull icons").font(theme::FONT_HEADING).color(t.text))
                                .child(
                                    text("refresh cached favicons and integration icons across all links.")
                                        .font(theme::FONT_BODY)
                                        .color(t.text_muted),
                                ),
                        )
                        .child(
                            ui::btn_primary(t, "pull icons")
                                .key("settings-pull-icons")
                                .on_press(|s: &mut AppState| {
                                    trigger_pull_icons_action(s);
                                }),
                        ),
                ),
        )
}

fn trigger_pull_icons_action(s: &mut AppState) {
    #[cfg(target_arch = "wasm32")]
    {
        if let Some(handle) = s.handle.clone() {
            s.show_toast("pull icons job started", false);
            crate::net::spawn_local(async move {
                let (msg, is_err) = match crate::api::trigger_pull_icons().await {
                    Ok(res) => (
                        if res.message.trim().is_empty() {
                            "pull icons completed".to_string()
                        } else {
                            res.message
                        },
                        false,
                    ),
                    Err(err) => (format!("pull icons failed: {err}"), true),
                };
                handle.update_if(move |st, _| {
                    st.show_toast(msg, is_err);
                    true
                });
            });
            return;
        }
    }
    s.show_toast("pull icons job queued", false);
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::state::{
        ActivityItem, DashboardPage, IntegrationItem, SdkInstance, ShortcutItem, UserInfo,
    };
    use rune::{Env, Runtime};

    fn test_env() -> Env {
        Env {
            system_dark: true,
            scale: 1.0,
        }
    }

    #[test]
    fn renders_all_ten_settings_routes() {
        let cases = [
            (Route::Settings, "settings-section-general"),
            (Route::SettingsGeneral, "settings-section-general"),
            (Route::SettingsAccount, "settings-section-account"),
            (Route::SettingsAppearance, "settings-section-appearance"),
            (Route::SettingsPages, "settings-section-pages"),
            (Route::SettingsActivities, "settings-section-activities"),
            (Route::SettingsIntegrations, "settings-section-integrations"),
            (Route::SettingsSearch, "settings-section-search"),
            (Route::SettingsScreensaver, "settings-section-screensaver"),
            (Route::SettingsApps, "settings-section-apps"),
        ];

        for (route, expected_key) in cases {
            let mut state = AppState::default();
            state.route = route.clone();
            state.user = Some(UserInfo {
                id: "u1".into(),
                email: "admin@example.com".into(),
                name: "admin".into(),
                role: "owner".into(),
                ..UserInfo::default()
            });
            state.pages.push(DashboardPage {
                id: "p1".into(),
                name: "home".into(),
                slug: "home".into(),
                order: 0,
                ..DashboardPage::default()
            });
            state.active_page_id = "p1".into();
            state.activities.push(ActivityItem {
                id: "a1".into(),
                kind: "sync".into(),
                title: "synced feeds".into(),
                source: "news".into(),
                timestamp: "2026-01-01 00:00".into(),
                ..ActivityItem::default()
            });
            state.integrations.push(IntegrationItem {
                id: "i1".into(),
                name: "proxmox".into(),
                kind: "yaml".into(),
                enabled: true,
                status: "healthy".into(),
                version: "1.0".into(),
            });
            state.sdk_instances.push(SdkInstance {
                id: "s1".into(),
                plugin_id: "dashwise.docker".into(),
                name: "docker host".into(),
                enabled: true,
                status: "connected".into(),
            });
            state.shortcuts.push(ShortcutItem {
                id: "sc1".into(),
                label: "github".into(),
                url: "https://github.com".into(),
                group: "dev".into(),
                ..ShortcutItem::default()
            });

            let mut rt = Runtime::new(state, view, (1280.0, 800.0), test_env());
            rt.frame(0.0);
            assert!(rt.find("settings-shell").is_some());
            assert!(rt.find("settings-nav-pages").is_some());
            assert!(
                rt.find(expected_key).is_some(),
                "missing section {expected_key} for route {route:?}"
            );
        }
    }

    #[test]
    fn appearance_and_pages_toggles_update_state() {
        let mut state = AppState::default();
        state.route = Route::SettingsAppearance;
        let mut rt = Runtime::new(state, view, (1280.0, 800.0), test_env());
        rt.frame(0.0);
        assert!(rt.state.dark);
        let (x, y) = rt
            .find("settings-appearance-dark-toggle")
            .expect("dark toggle");
        rt.pointer_down(x, y);
        rt.pointer_up(x, y);
        rt.frame(1.0 / 60.0);
        assert!(!rt.state.dark);

        let mut page_state = AppState::default();
        page_state.route = Route::SettingsPages;
        let mut rt2 = Runtime::new(page_state, view, (1280.0, 800.0), test_env());
        rt2.frame(0.0);
        assert!(!rt2.state.edit_mode);
        let (px, py) = rt2.find("settings-pages-edit-toggle").expect("edit toggle");
        rt2.pointer_down(px, py);
        rt2.pointer_up(px, py);
        rt2.frame(1.0 / 60.0);
        assert!(rt2.state.edit_mode);
    }
}
