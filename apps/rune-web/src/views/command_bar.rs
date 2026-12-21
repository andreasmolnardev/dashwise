use std::cell::RefCell;

use rune::{Color, Cx, El, ScrollSpec, col, el, row, spacer, text, text_input};

use crate::icons;
use crate::router::Route;
use crate::state::AppState;
use crate::theme::{self, Theme};
use crate::ui;

const FILTERS: &[&str] = &[
    "all",
    "pages",
    "links",
    "news",
    "monitoring",
    "views",
    "settings",
    "shortcuts",
    "actions",
];

thread_local! {
    static ACTIVE_FILTER: RefCell<&'static str> = const { RefCell::new("all") };
}

fn current_filter() -> &'static str {
    ACTIVE_FILTER.with(|f| *f.borrow())
}

fn set_filter(filter: &'static str) {
    ACTIVE_FILTER.with(|f| *f.borrow_mut() = filter);
}

#[derive(Clone)]
enum ResultAction {
    Navigate { route: Route, page_id: Option<String> },
    ToggleTheme,
    ToggleEditMode,
    ToggleSidebar,
    RefreshData,
    OpenShortcut { label: String, url: String },
}

struct CommandEntry {
    key: String,
    category: &'static str,
    title: String,
    subtitle: String,
    status_color: Option<Color>,
    action: ResultAction,
}

pub fn view(s: &AppState, _cx: &mut Cx<AppState>) -> El {
    let t = Theme::resolve(s.dark);
    let active_filter = current_filter();
    let query = s.command_query.text.trim().to_lowercase();

    let input = text_input(&s.command_query, theme::FONT_BODY)
        .key("command-bar-input")
        .label("command search")
        .placeholder("search pages, links, news, monitoring, actions...", t.text_subtle)
        .color(t.text)
        .on_edit(|s: &mut AppState| &mut s.command_query);

    let mut search_bar = row()
        .w_full()
        .h(42.0)
        .px(12.0)
        .center_y()
        .gap(10.0)
        .radius(theme::RADIUS_MD)
        .fill(t.input_bg)
        .border(1.0, t.input_border)
        .child(icons::search(16.0, t.text_muted))
        .child(input.grow(1.0));

    if !s.command_query.text.is_empty() {
        search_bar = search_bar.child(
            el().key("command-bar-clear")
                .role("button")
                .label("clear search")
                .focusable(true)
                .px(8.0)
                .h(24.0)
                .center()
                .radius(theme::RADIUS_SM)
                .hover_fill(t.surface_hover)
                .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
                    s.command_query.clear();
                    tx.focus("command-bar-input", false);
                })
                .child(text("clear").font(theme::FONT_CAPTION).color(t.text_muted)),
        );
    }

    search_bar = search_bar.child(
        el().key("command-bar-close")
            .role("button")
            .label("close command bar")
            .focusable(true)
            .size(26.0, 26.0)
            .center()
            .radius(theme::RADIUS_SM)
            .hover_fill(t.surface_hover)
            .on_press(|s: &mut AppState| s.command_bar_open = false)
            .child(icons::x(14.0, t.text_muted)),
    );

    // Filter pills row (scrollable horizontally on narrow viewports).
    let mut filter_row = row()
        .key("command-bar-filters")
        .w_full()
        .center_y()
        .gap(6.0);
    for &f in FILTERS {
        let active = active_filter == f;
        filter_row = filter_row.child(
            ui::pill(&t, f, active)
                .key(format!("command-filter-{f}"))
                .role("button")
                .focusable(true)
                .on_press(move |_s: &mut AppState| {
                    set_filter(f);
                }),
        );
    }

    let entries = collect_entries(s, &t, active_filter, &query);
    let total_matches = entries.len();

    let mut results_list = col()
        .key("command-bar-results")
        .w_full()
        .max_h(360.0)
        .scroll(ScrollSpec::default())
        .gap(4.0);

    if entries.is_empty() {
        results_list = results_list.child(ui::empty_state(
            &t,
            "no matching results",
            "try another search query or filter pill",
        ));
    } else {
        for entry in entries.into_iter().take(40) {
            results_list = results_list.child(result_row(&t, entry));
        }
    }

    let footer = row()
        .w_full()
        .pt(theme::SPACE_XS)
        .border_sides([1.0, 0.0, 0.0, 0.0], t.border)
        .center_y()
        .gap(theme::SPACE_MD)
        .child(
            text(format!(
                "{total_matches} {}",
                if total_matches == 1 { "result" } else { "results" }
            ))
            .font(theme::FONT_CAPTION)
            .color(t.text_subtle),
        )
        .child(spacer())
        .child(
            text("esc to close")
                .font(theme::FONT_MONO_SM)
                .color(t.text_subtle),
        )
        .child(
            text("cmd+k to toggle")
                .font(theme::FONT_MONO_SM)
                .color(t.text_subtle),
        );

    let panel = ui::frosted_panel(&t)
        .key("command-bar-panel")
        .w(620.0)
        .max_w(620.0)
        .gap(theme::SPACE_SM)
        .fill(t.surface_elevated)
        .border(1.0, t.border_strong)
        .radius(theme::RADIUS_XL)
        .child(search_bar)
        .child(filter_row)
        .child(results_list)
        .child(footer);

    ui::modal_backdrop(&t, panel)
        .key("command-bar-backdrop")
        .on_escape(|s: &mut AppState, _| s.command_bar_open = false)
}

fn collect_entries(
    s: &AppState,
    t: &Theme,
    active_filter: &str,
    query: &str,
) -> Vec<CommandEntry> {
    let mut out = Vec::new();
    let allow = |cat: &str| active_filter == "all" || active_filter == cat;
    let matches_q = |title: &str, subtitle: &str| {
        if query.is_empty() {
            return true;
        }
        title.to_lowercase().contains(query) || subtitle.to_lowercase().contains(query)
    };

    // Pages
    if allow("pages") {
        if matches_q("home", "/home dashboard") {
            out.push(CommandEntry {
                key: "cmd-route-home".to_string(),
                category: "pages",
                title: "home".to_string(),
                subtitle: "main dashboard".to_string(),
                status_color: None,
                action: ResultAction::Navigate {
                    route: Route::Home,
                    page_id: None,
                },
            });
        }
        for page in &s.pages {
            let title = page.name.trim().to_lowercase();
            let slug = if page.slug.trim().is_empty() {
                page.id.clone()
            } else {
                page.slug.clone()
            };
            let subtitle = format!("/{slug}");
            if matches_q(&title, &subtitle) {
                out.push(CommandEntry {
                    key: format!("cmd-page-{}", page.id),
                    category: "pages",
                    title: if title.is_empty() {
                        "untitled page".to_string()
                    } else {
                        title
                    },
                    subtitle,
                    status_color: None,
                    action: ResultAction::Navigate {
                        route: Route::Page(slug),
                        page_id: Some(page.id.clone()),
                    },
                });
            }
        }
    }

    // Links
    if allow("links") {
        if matches_q("links", "/links all bookmarks") {
            out.push(CommandEntry {
                key: "cmd-route-links".to_string(),
                category: "links",
                title: "links".to_string(),
                subtitle: "all saved links".to_string(),
                status_color: None,
                action: ResultAction::Navigate {
                    route: Route::Links,
                    page_id: None,
                },
            });
        }
        for link in &s.links {
            let title = link.title.trim().to_lowercase();
            let subtitle = link.url.trim().to_lowercase();
            if matches_q(&title, &subtitle) || matches_q(&link.description, "") {
                out.push(CommandEntry {
                    key: format!("cmd-link-{}", link.id),
                    category: "links",
                    title: if title.is_empty() {
                        subtitle.clone()
                    } else {
                        title
                    },
                    subtitle,
                    status_color: None,
                    action: ResultAction::Navigate {
                        route: Route::Links,
                        page_id: None,
                    },
                });
            }
        }
    }

    // News
    if allow("news") {
        if matches_q("news", "/apps/news reader feeds") {
            out.push(CommandEntry {
                key: "cmd-route-news".to_string(),
                category: "news",
                title: "news".to_string(),
                subtitle: "rss reader and feeds".to_string(),
                status_color: None,
                action: ResultAction::Navigate {
                    route: Route::News,
                    page_id: None,
                },
            });
        }
        for article in &s.news_articles {
            let title = article.title.trim().to_lowercase();
            let subtitle = article.feed_title.trim().to_lowercase();
            if matches_q(&title, &subtitle) || matches_q(&article.summary, "") {
                let target = if article.feed_id.is_empty() {
                    Route::News
                } else {
                    Route::NewsFeed(article.feed_id.clone())
                };
                out.push(CommandEntry {
                    key: format!("cmd-news-{}", article.id),
                    category: "news",
                    title,
                    subtitle,
                    status_color: None,
                    action: ResultAction::Navigate {
                        route: target,
                        page_id: None,
                    },
                });
            }
        }
    }

    // Monitoring
    if allow("monitoring") {
        if matches_q("monitoring", "/apps/monitoring hosts checks") {
            out.push(CommandEntry {
                key: "cmd-route-monitoring".to_string(),
                category: "monitoring",
                title: "monitoring".to_string(),
                subtitle: "hosts and uptime checks".to_string(),
                status_color: None,
                action: ResultAction::Navigate {
                    route: Route::Monitoring,
                    page_id: None,
                },
            });
        }
        if matches_q("notifications", "/apps/monitoring/notifications alerts") {
            out.push(CommandEntry {
                key: "cmd-route-notifications".to_string(),
                category: "monitoring",
                title: "notifications".to_string(),
                subtitle: format!("{} unread", s.unread_notifications),
                status_color: if s.unread_notifications > 0 {
                    Some(t.primary)
                } else {
                    None
                },
                action: ResultAction::Navigate {
                    route: Route::MonitoringNotifications,
                    page_id: None,
                },
            });
        }
        for host in &s.monitoring_hosts {
            let title = host.name.trim().to_lowercase();
            let subtitle = host.hostname.trim().to_lowercase();
            if matches_q(&title, &subtitle) {
                let status_lower = host.status.to_lowercase();
                let color = if status_lower == "online" || status_lower == "up" {
                    t.ok
                } else if status_lower == "degraded" || status_lower == "warn" {
                    t.warn
                } else {
                    t.danger
                };
                out.push(CommandEntry {
                    key: format!("cmd-host-{}", host.id),
                    category: "monitoring",
                    title,
                    subtitle: if subtitle.is_empty() {
                        status_lower
                    } else {
                        subtitle
                    },
                    status_color: Some(color),
                    action: ResultAction::Navigate {
                        route: Route::MonitoringHost(host.id.clone()),
                        page_id: None,
                    },
                });
            }
        }
    }

    // Views
    if allow("views") {
        if matches_q("views", "/apps/views saved resource views") {
            out.push(CommandEntry {
                key: "cmd-route-views".to_string(),
                category: "views",
                title: "views".to_string(),
                subtitle: "saved resource views".to_string(),
                status_color: None,
                action: ResultAction::Navigate {
                    route: Route::Views,
                    page_id: None,
                },
            });
        }
        for v in &s.views {
            let title = v.name.trim().to_lowercase();
            let subtitle = if !v.description.trim().is_empty() {
                v.description.trim().to_lowercase()
            } else {
                v.resource_type.trim().to_lowercase()
            };
            if matches_q(&title, &subtitle) {
                out.push(CommandEntry {
                    key: format!("cmd-view-{}", v.id),
                    category: "views",
                    title,
                    subtitle,
                    status_color: None,
                    action: ResultAction::Navigate {
                        route: Route::Views,
                        page_id: None,
                    },
                });
            }
        }
    }

    // Settings
    if allow("settings") {
        let settings_routes = [
            ("general", "instance and general preferences", Route::SettingsGeneral),
            ("account", "profile, security, and sign out", Route::SettingsAccount),
            ("appearance", "theme, wallpaper, and layout", Route::SettingsAppearance),
            ("pages", "manage dashboard pages", Route::SettingsPages),
            ("activities", "live activity log and retention", Route::SettingsActivities),
            ("integrations", "yaml and sdk integrations", Route::SettingsIntegrations),
            ("search", "search providers and command bar", Route::SettingsSearch),
            ("screensaver", "idle frame and display settings", Route::SettingsScreensaver),
            ("apps", "enabled dashwise apps", Route::SettingsApps),
        ];
        for (label, subtitle, route) in settings_routes {
            if matches_q(label, subtitle) || matches_q("settings", "") {
                out.push(CommandEntry {
                    key: format!("cmd-settings-{label}"),
                    category: "settings",
                    title: format!("settings / {label}"),
                    subtitle: subtitle.to_string(),
                    status_color: None,
                    action: ResultAction::Navigate {
                        route,
                        page_id: None,
                    },
                });
            }
        }
    }

    // Shortcuts
    if allow("shortcuts") {
        for sc in &s.shortcuts {
            let title = sc.label.trim().to_lowercase();
            let subtitle = if !sc.url.trim().is_empty() {
                sc.url.trim().to_lowercase()
            } else {
                sc.group.trim().to_lowercase()
            };
            if matches_q(&title, &subtitle) {
                out.push(CommandEntry {
                    key: format!("cmd-shortcut-{}", sc.id),
                    category: "shortcuts",
                    title,
                    subtitle: subtitle.clone(),
                    status_color: None,
                    action: ResultAction::OpenShortcut {
                        label: sc.label.clone(),
                        url: sc.url.clone(),
                    },
                });
            }
        }
    }

    // Quick actions
    if allow("actions") {
        let actions = [
            (
                "cmd-action-theme",
                if s.dark {
                    "switch to light mode"
                } else {
                    "switch to dark mode"
                },
                "toggle dashboard color theme",
                ResultAction::ToggleTheme,
            ),
            (
                "cmd-action-edit",
                if s.edit_mode {
                    "exit edit mode"
                } else {
                    "enter edit mode"
                },
                "toggle dashboard widget layout editing",
                ResultAction::ToggleEditMode,
            ),
            (
                "cmd-action-sidebar",
                if s.sidebar_collapsed {
                    "expand sidebar"
                } else {
                    "collapse sidebar"
                },
                "toggle navigation rail width",
                ResultAction::ToggleSidebar,
            ),
            (
                "cmd-action-refresh",
                "refresh data",
                "reload pages, links, and monitoring status",
                ResultAction::RefreshData,
            ),
        ];
        for (key, title, subtitle, action) in actions {
            if matches_q(title, subtitle) {
                out.push(CommandEntry {
                    key: key.to_string(),
                    category: "actions",
                    title: title.to_string(),
                    subtitle: subtitle.to_string(),
                    status_color: None,
                    action,
                });
            }
        }
    }

    out
}

fn result_row(t: &Theme, entry: CommandEntry) -> El {
    let action = entry.action;
    let mut left_icon = category_icon(entry.category, 15.0, t.text_muted);
    if let Some(color) = entry.status_color {
        left_icon = row()
            .center_y()
            .gap(6.0)
            .child(ui::status_dot(color, 7.0))
            .child(left_icon);
    }

    row()
        .key(entry.key)
        .role("button")
        .focusable(true)
        .w_full()
        .h(44.0)
        .px(12.0)
        .center_y()
        .gap(10.0)
        .radius(theme::RADIUS_MD)
        .fill(Color::TRANSPARENT)
        .hover_fill(t.surface_hover)
        .border(1.0, Color::TRANSPARENT)
        .hover_border(t.border)
        .on_press(move |s: &mut AppState, tx: &mut rune::Tx| {
            execute_action(s, tx, action.clone());
        })
        .child(left_icon)
        .child(
            col()
                .grow(1.0)
                .shrink()
                .gap(1.0)
                .child(text(entry.title).font(theme::FONT_LABEL).color(t.text))
                .child(
                    text(entry.subtitle)
                        .font(theme::FONT_CAPTION)
                        .color(t.text_subtle),
                ),
        )
        .child(ui::pill(t, entry.category, false))
}

fn execute_action(s: &mut AppState, tx: &mut rune::Tx, action: ResultAction) {
    match action {
        ResultAction::Navigate { route, page_id } => {
            if let Some(id) = page_id {
                s.active_page_id = id;
            }
            s.set_route(route, tx);
        }
        ResultAction::ToggleTheme => {
            s.dark = !s.dark;
            s.show_toast(
                if s.dark {
                    "dark mode enabled"
                } else {
                    "light mode enabled"
                },
                false,
            );
        }
        ResultAction::ToggleEditMode => {
            s.edit_mode = !s.edit_mode;
            s.show_toast(
                if s.edit_mode {
                    "edit mode enabled"
                } else {
                    "edit mode disabled"
                },
                false,
            );
        }
        ResultAction::ToggleSidebar => {
            s.sidebar_collapsed = !s.sidebar_collapsed;
        }
        ResultAction::RefreshData => {
            s.show_toast("refreshing workspace data", false);
            #[cfg(target_arch = "wasm32")]
            if let Some(handle) = s.handle.clone() {
                let h_pages = handle.clone();
                crate::net::spawn_local(async move {
                    if let Ok(pages) = crate::api::get_pages().await {
                        h_pages.update_if(move |s, _| {
                            s.pages = pages;
                            true
                        });
                    }
                });
                let h_links = handle.clone();
                crate::net::spawn_local(async move {
                    if let Ok(links) = crate::api::get_links().await {
                        h_links.update_if(move |s, _| {
                            s.links = links;
                            true
                        });
                    }
                });
                let h_hosts = handle.clone();
                crate::net::spawn_local(async move {
                    if let Ok(hosts) = crate::api::get_monitoring_hosts().await {
                        h_hosts.update_if(move |s, _| {
                            s.monitoring_hosts = hosts;
                            true
                        });
                    }
                });
            }
        }
        ResultAction::OpenShortcut { label, url } => {
            if !url.trim().is_empty() {
                s.show_toast(format!("shortcut: {}", label.to_lowercase()), false);
            }
            s.set_route(Route::Links, tx);
        }
    }
    s.command_bar_open = false;
}

fn category_icon(category: &str, size: f32, color: Color) -> El {
    match category {
        "pages" => icons::folder(size, color),
        "links" => icons::link(size, color),
        "news" => icons::news(size, color),
        "monitoring" => icons::activity(size, color),
        "views" => icons::grid(size, color),
        "settings" => icons::settings(size, color),
        "shortcuts" => icons::external_link(size, color),
        "actions" => icons::sparkles(size, color),
        _ => icons::search(size, color),
    }
}
