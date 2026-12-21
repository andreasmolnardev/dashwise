//! Main Dashwise dashboard view.
//!
//! Renders page switcher header, optional edit-mode controls, frosted glanceables strip,
//! quick links row, and a responsive multi-column widget grid with a starter preview
//! layout when no widgets are configured yet.

use rune::{Cx, El, col, row, spacer, text};

use crate::icons;
use crate::router::Route;
use crate::state::{AppState, WidgetItem};
use crate::theme::{self, Theme};
use crate::ui;
use crate::views::widgets;

pub fn view(s: &AppState, _cx: &mut Cx<AppState>) -> El {
    let t = Theme::resolve(s.dark);

    let active_page_title = s
        .pages
        .iter()
        .find(|p| p.id == s.active_page_id)
        .map(|p| p.name.to_ascii_lowercase())
        .unwrap_or_else(|| "dashboard".to_string());

    let mut root = col()
        .key("dashboard-root")
        .w_full()
        .gap(theme::SPACE_LG)
        .child(page_header(s, &t, &active_page_title));

    if s.edit_mode {
        root = root.child(edit_mode_banner(s, &t));
    }

    root = root
        .child(glanceables_strip(s, &t))
        .child(quick_links_strip(s, &t))
        .child(widget_grid_section(s, &t));

    root
}

fn page_header(s: &AppState, t: &Theme, active_title: &str) -> El {
    let mut pills = row().center_y().gap(theme::SPACE_XS);

    if s.pages.is_empty() {
        pills = pills.child(ui::pill(t, "home", true));
    } else {
        for page in &s.pages {
            let active = page.id == s.active_page_id
                || (s.active_page_id.is_empty() && page.slug == "home");
            let page_id = page.id.clone();
            let slug = page.slug.clone();
            let label = page.name.to_ascii_lowercase();
            pills = pills.child(
                ui::pill(t, label, active)
                    .key(format!("page-pill-{}", page.id))
                    .role("button")
                    .focusable(true)
                    .on_press(move |s: &mut AppState, tx: &mut rune::Tx| {
                        s.active_page_id = page_id.clone();
                        let target = if slug.is_empty() || slug == "home" {
                            Route::Home
                        } else {
                            Route::Page(slug.clone())
                        };
                        s.set_route(target, tx);
                    }),
            );
        }
    }

    let edit_btn = if s.edit_mode {
        ui::btn_primary(t, "done")
            .key("dashboard-edit-toggle")
            .h(30.0)
            .px(12.0)
            .on_press(|s: &mut AppState| s.edit_mode = false)
    } else {
        ui::btn_ghost(t, "edit layout")
            .key("dashboard-edit-toggle")
            .h(30.0)
            .px(12.0)
            .on_press(|s: &mut AppState| s.edit_mode = true)
    };

    row()
        .key("dashboard-header")
        .w_full()
        .center_y()
        .gap(theme::SPACE_MD)
        .child(
            col()
                .gap(2.0)
                .child(text(active_title.to_string()).font(theme::FONT_TITLE).color(t.text)),
        )
        .child(pills)
        .child(spacer())
        .child(edit_btn)
}

fn edit_mode_banner(s: &AppState, t: &Theme) -> El {
    let active_page_id = s.active_page_id.clone();
    let next_order = s.widgets.len() as i32;

    row()
        .key("dashboard-edit-banner")
        .w_full()
        .px(theme::SPACE_MD)
        .py(theme::SPACE_SM)
        .center_y()
        .gap(theme::SPACE_SM)
        .radius(theme::RADIUS_MD)
        .fill(t.surface_active)
        .border(1.0, t.primary.alpha(0.45))
        .backdrop_blur(theme::BLUR_LITE)
        .child(icons::edit(14.0, t.primary))
        .child(
            text("edit mode — reorder, configure, or remove widgets")
                .font(theme::FONT_LABEL)
                .color(t.text),
        )
        .child(spacer())
        .child(
            ui::btn_ghost(t, "add widget")
                .key("dashboard-add-widget")
                .h(28.0)
                .px(10.0)
                .on_press(move |s: &mut AppState| {
                    let id = format!("widget-{}", s.widgets.len() + 1);
                    s.widgets.push(WidgetItem {
                        id,
                        page_id: active_page_id.clone(),
                        kind: "notes".to_string(),
                        title: "new note".to_string(),
                        order: next_order,
                        span: 1,
                        config: serde_json::json!({
                            "text": "click configure to customize this widget"
                        }),
                    });
                    s.show_toast("widget added", false);
                }),
        )
        .child(
            ui::btn_primary(t, "done")
                .h(28.0)
                .px(10.0)
                .on_press(|s: &mut AppState| s.edit_mode = false),
        )
}

fn glanceables_strip(s: &AppState, t: &Theme) -> El {
    let greeting_name = s
        .user
        .as_ref()
        .map(|u| {
            if !u.name.trim().is_empty() {
                u.name.to_ascii_lowercase()
            } else {
                u.email
                    .split('@')
                    .next()
                    .unwrap_or("home")
                    .to_ascii_lowercase()
            }
        })
        .unwrap_or_else(|| "dashwise".to_string());

    let total_hosts = s.monitoring_hosts.len();
    let healthy_hosts = s
        .monitoring_hosts
        .iter()
        .filter(|h| matches!(h.status.to_ascii_lowercase().as_str(), "up" | "online" | "ok" | "healthy"))
        .count();
    let health_value = if total_hosts == 0 {
        let checks = s.monitoring_checks.len();
        if checks == 0 {
            "ready".to_string()
        } else {
            let up = s
                .monitoring_checks
                .iter()
                .filter(|c| matches!(c.status.to_ascii_lowercase().as_str(), "up" | "ok" | "healthy"))
                .count();
            format!("{up}/{checks} up")
        }
    } else {
        format!("{healthy_hosts}/{total_hosts} up")
    };
    let health_color = if total_hosts > 0 && healthy_hosts < total_hosts {
        t.warn
    } else {
        t.ok
    };

    let unread = s.unread_notifications;
    let notif_color = if unread > 0 { t.warn } else { t.ok };
    let notif_label = if unread == 0 {
        "all clear".to_string()
    } else {
        format!("{unread} unread")
    };

    let shortcuts_count = s.shortcuts.len();

    row()
        .key("dashboard-glanceables")
        .w_full()
        .gap(theme::SPACE_SM)
        .child(glanceable_tile(
            t,
            icons::sparkles(13.0, t.primary),
            "welcome back",
            greeting_name,
            t.primary,
            None,
        ))
        .child(glanceable_tile(
            t,
            icons::clock(13.0, t.secondary),
            "local time",
            "12:00".to_string(),
            t.secondary,
            None,
        ))
        .child(glanceable_tile(
            t,
            icons::sun(13.0, t.warn),
            "weather",
            "21°c clear".to_string(),
            t.warn,
            None,
        ))
        .child(glanceable_tile(
            t,
            icons::bell(13.0, notif_color),
            "notifications",
            notif_label,
            notif_color,
            Some(Route::MonitoringNotifications),
        ))
        .child(glanceable_tile(
            t,
            icons::activity(13.0, health_color),
            "health",
            health_value,
            health_color,
            Some(Route::Monitoring),
        ))
        .child(glanceable_tile(
            t,
            icons::link(13.0, t.info),
            "shortcuts",
            shortcuts_count.to_string(),
            t.info,
            Some(Route::Links),
        ))
}

fn glanceable_tile(
    t: &Theme,
    icon: El,
    label: &str,
    value: String,
    accent: rune::Color,
    target: Option<Route>,
) -> El {
    let mut tile = ui::frosted_card(t)
        .grow(1.0)
        .min_w(120.0)
        .gap(4.0)
        .child(
            row()
                .w_full()
                .center_y()
                .gap(5.0)
                .child(icon)
                .child(
                    text(label.to_string())
                        .font(theme::FONT_CAPTION)
                        .color(t.text_muted),
                ),
        )
        .child(
            row()
                .w_full()
                .center_y()
                .gap(6.0)
                .child(ui::status_dot(accent, 6.0))
                .child(text(value).font(theme::FONT_MONO).color(t.text)),
        );

    if let Some(route) = target {
        tile = tile.role("button").focusable(true).on_press(
            move |s: &mut AppState, tx: &mut rune::Tx| {
                s.set_route(route.clone(), tx);
            },
        );
    }

    tile
}

fn quick_links_strip(s: &AppState, t: &Theme) -> El {
    let mut strip_links: Vec<(String, Route)> = s
        .links
        .iter()
        .take(6)
        .map(|l| (l.title.to_ascii_lowercase(), Route::Links))
        .collect();

    if strip_links.is_empty() {
        strip_links = vec![
            ("links".to_string(), Route::Links),
            ("monitoring".to_string(), Route::Monitoring),
            ("news".to_string(), Route::News),
            ("views".to_string(), Route::Views),
            ("settings".to_string(), Route::SettingsGeneral),
        ];
    }

    let mut chips = row().w_full().center_y().gap(theme::SPACE_SM);
    for (label, target) in strip_links {
        chips = chips.child(
            row()
                .role("button")
                .focusable(true)
                .h(32.0)
                .px(12.0)
                .center_y()
                .gap(6.0)
                .radius(theme::RADIUS_MD)
                .fill(t.surface)
                .hover_fill(t.surface_hover)
                .border(1.0, t.border)
                .backdrop_blur(theme::BLUR_LITE)
                .on_press(move |s: &mut AppState, tx: &mut rune::Tx| {
                    s.set_route(target.clone(), tx);
                })
                .child(icons::bookmark(12.0, t.primary))
                .child(text(label).font(theme::FONT_LABEL).color(t.text)),
        );
    }

    chips = chips.child(spacer()).child(
        row()
            .role("button")
            .focusable(true)
            .center_y()
            .gap(4.0)
            .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
                s.set_route(Route::Links, tx);
            })
            .child(
                text("all links")
                    .font(theme::FONT_CAPTION)
                    .color(t.primary),
            )
            .child(icons::chevron_right(12.0, t.primary)),
    );

    col()
        .key("dashboard-quick-links")
        .w_full()
        .gap(theme::SPACE_SM)
        .child(ui::section_title(t, "quick links"))
        .child(chips)
}

fn widget_grid_section(s: &AppState, t: &Theme) -> El {
    let mut active_widgets: Vec<WidgetItem> = s
        .widgets
        .iter()
        .filter(|w| {
            s.active_page_id.is_empty()
                || w.page_id.is_empty()
                || w.page_id == s.active_page_id
        })
        .cloned()
        .collect();
    active_widgets.sort_by_key(|w| w.order);

    let using_preview = active_widgets.is_empty();
    let display_widgets = if using_preview {
        starter_preview_widgets()
    } else {
        active_widgets
    };

    let mut header = row()
        .w_full()
        .center_y()
        .gap(theme::SPACE_SM)
        .child(ui::section_title(t, "widgets"));

    if using_preview {
        header = header.child(ui::pill(t, "preview", false));
    } else {
        header = header.child(ui::pill(
            t,
            format!("{} active", display_widgets.len()),
            false,
        ));
    }

    let mut grid = col()
        .key("dashboard-widget-grid")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(header);

    // Pack widgets into balanced rows of up to 3 columns (respecting widget.span).
    let mut idx = 0;
    while idx < display_widgets.len() {
        let mut r = row().w_full().gap(theme::SPACE_MD);
        let mut used = 0;
        while idx < display_widgets.len() && used < 3 {
            let w = &display_widgets[idx];
            let span = w.span.clamp(1, 3) as usize;
            if used > 0 && used + span > 3 {
                break;
            }
            let card = widgets::render_widget_card(t, w, Some(s), s.edit_mode && !using_preview)
                .grow(span as f32);
            r = r.child(card);
            used += span;
            idx += 1;
        }
        grid = grid.child(r);
    }

    grid
}

fn starter_preview_widgets() -> Vec<WidgetItem> {
    vec![
        WidgetItem {
            id: "preview-links".to_string(),
            page_id: String::new(),
            kind: "links".to_string(),
            title: "quick links".to_string(),
            order: 0,
            span: 1,
            config: serde_json::json!({
                "items": [
                    { "title": "proxmox", "url": "https://pve.local" },
                    { "title": "grafana", "url": "https://grafana.local" },
                    { "title": "portainer", "url": "https://docker.local" }
                ]
            }),
        },
        WidgetItem {
            id: "preview-monitoring".to_string(),
            page_id: String::new(),
            kind: "monitoring".to_string(),
            title: "monitoring".to_string(),
            order: 1,
            span: 1,
            config: serde_json::json!({
                "items": [
                    { "name": "core-node", "status": "up", "metric": "12% cpu" },
                    { "name": "reverse-proxy", "status": "up", "metric": "14ms" },
                    { "name": "backup-nas", "status": "up", "metric": "ok" }
                ]
            }),
        },
        WidgetItem {
            id: "preview-news".to_string(),
            page_id: String::new(),
            kind: "news".to_string(),
            title: "news".to_string(),
            order: 2,
            span: 1,
            config: serde_json::json!({
                "items": [
                    { "title": "welcome to dashwise on rune", "source": "dashwise" },
                    { "title": "connect rss feeds in apps/news", "source": "guide" }
                ]
            }),
        },
        WidgetItem {
            id: "preview-calendar".to_string(),
            page_id: String::new(),
            kind: "calendar".to_string(),
            title: "calendar".to_string(),
            order: 3,
            span: 1,
            config: serde_json::json!({
                "events": [
                    { "title": "nightly backup check", "time": "02:00" },
                    { "title": "homelab maintenance", "time": "18:30" }
                ]
            }),
        },
        WidgetItem {
            id: "preview-shortcuts".to_string(),
            page_id: String::new(),
            kind: "shortcuts".to_string(),
            title: "quick actions".to_string(),
            order: 4,
            span: 1,
            config: serde_json::json!({
                "items": [
                    { "label": "links", "route": "links" },
                    { "label": "monitoring", "route": "monitoring" },
                    { "label": "news", "route": "news" },
                    { "label": "settings", "route": "settings" }
                ]
            }),
        },
        WidgetItem {
            id: "preview-clock".to_string(),
            page_id: String::new(),
            kind: "clock".to_string(),
            title: "clock".to_string(),
            order: 5,
            span: 1,
            config: serde_json::json!({
                "time": "12:00",
                "date": "local time",
                "timezone": "utc"
            }),
        },
    ]
}
