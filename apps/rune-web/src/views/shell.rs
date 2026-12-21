use rune::{Color, Cx, El, ScrollSpec, col, row, spacer, text};

use crate::icons;
use crate::router::Route;
use crate::state::AppState;
use crate::storage;
use crate::theme::{self, Theme};
use crate::ui;

const PRIMARY_NAV: &[(&str, &str, Route)] = &[
    ("home", "home", Route::Home),
    ("links", "links", Route::Links),
    ("news", "news", Route::News),
    ("monitoring", "monitoring", Route::Monitoring),
    ("views", "views", Route::Views),
];

pub fn view(s: &AppState, _cx: &mut Cx<AppState>, content: El) -> El {
    let t = Theme::resolve(s.dark);
    let collapsed = s.sidebar_collapsed;

    let sidebar = build_sidebar(s, &t, collapsed);
    let topbar = build_topbar(s, &t);

    row()
        .w_full()
        .h_full()
        .fill(t.bg)
        .child(sidebar)
        .child(
            col()
                .grow(1.0)
                .shrink()
                .h_full()
                .min_h(0.0)
                .child(topbar)
                .child(
                    col()
                        .key("shell-content")
                        .grow(1.0)
                        .shrink()
                        .w_full()
                        .min_h(0.0)
                        .scroll(ScrollSpec::default())
                        .padding(theme::SPACE_LG)
                        .child(content),
                ),
        )
}

fn build_sidebar(s: &AppState, t: &Theme, collapsed: bool) -> El {
    let brand_title = if s.app_config.title.trim().is_empty() {
        "dashwise".to_string()
    } else {
        s.app_config.title.trim().to_lowercase()
    };

    let collapse_btn = el_icon_btn(
        t,
        "sidebar-toggle",
        if collapsed {
            icons::chevron_right(14.0, t.text_muted)
        } else {
            icons::chevron_left(14.0, t.text_muted)
        },
        if collapsed {
            "expand sidebar"
        } else {
            "collapse sidebar"
        },
    )
    .on_press(|s: &mut AppState| {
        s.sidebar_collapsed = !s.sidebar_collapsed;
    });

    let header = if collapsed {
        col()
            .w_full()
            .center()
            .gap(theme::SPACE_SM)
            .pb(theme::SPACE_SM)
            .border_sides([0.0, 0.0, 1.0, 0.0], t.border)
            .child(icons::layers(18.0, t.primary))
            .child(collapse_btn)
    } else {
        row()
            .w_full()
            .h(40.0)
            .px(6.0)
            .center_y()
            .gap(8.0)
            .border_sides([0.0, 0.0, 1.0, 0.0], t.border)
            .child(icons::layers(16.0, t.primary))
            .child(
                text(brand_title)
                    .font(theme::FONT_HEADING)
                    .color(t.text),
            )
            .child(spacer())
            .child(collapse_btn)
    };

    let mut nav_group = col().w_full().gap(2.0).pt(theme::SPACE_SM);
    for (key, label, target) in PRIMARY_NAV {
        let active = s.route.nav_key() == *key;
        let target_clone = target.clone();
        nav_group = nav_group.child(nav_item(
            t,
            collapsed,
            format!("nav-{key}"),
            label,
            nav_icon(key, 15.0, if active { t.primary } else { t.text_muted }),
            active,
            None,
            move |s: &mut AppState, tx: &mut rune::Tx| {
                s.set_route(target_clone.clone(), tx);
            },
        ));
    }

    let mut sidebar = col()
        .key("shell-sidebar")
        .w(if collapsed { 60.0 } else { 224.0 })
        .h_full()
        .shrink()
        .padding(theme::SPACE_SM)
        .gap(theme::SPACE_XS)
        .fill(t.surface)
        .border_sides([0.0, 1.0, 0.0, 0.0], t.border)
        .backdrop_blur(theme::BLUR_PANEL)
        .child(header)
        .child(nav_group);

    // Quick-access dashboard pages group.
    if !collapsed && !s.pages.is_empty() {
        let mut pages_group = col()
            .key("sidebar-pages")
            .w_full()
            .gap(2.0)
            .pt(theme::SPACE_MD)
            .child(
                row()
                    .w_full()
                    .px(10.0)
                    .pb(4.0)
                    .child(
                        text("pages")
                            .font(theme::FONT_CAPTION)
                            .color(t.text_subtle),
                    ),
            );

        for page in s.pages.iter().take(8) {
            let slug = if page.slug.trim().is_empty() {
                page.id.clone()
            } else {
                page.slug.clone()
            };
            let page_id = page.id.clone();
            let page_label = page.name.trim().to_lowercase();
            let active = matches!(&s.route, Route::Page(cur) if cur == &slug)
                || (s.route == Route::Home && !s.active_page_id.is_empty() && s.active_page_id == page.id);
            let target = if slug.is_empty() {
                Route::Home
            } else {
                Route::Page(slug.clone())
            };
            let fg = if active { t.primary } else { t.text_muted };

            pages_group = pages_group.child(nav_item(
                t,
                false,
                format!("nav-page-{page_id}"),
                if page_label.is_empty() {
                    "untitled"
                } else {
                    &page_label
                },
                icons::folder(14.0, fg),
                active,
                None,
                move |s: &mut AppState, tx: &mut rune::Tx| {
                    s.active_page_id = page_id.clone();
                    s.set_route(target.clone(), tx);
                },
            ));
        }

        sidebar = sidebar.child(pages_group);
    }

    sidebar = sidebar.child(spacer());

    // Footer controls group.
    let settings_active = s.route.is_settings_route();
    let notif_active = s.route == Route::MonitoringNotifications;
    let unread_badge = if s.unread_notifications > 0 {
        Some(if s.unread_notifications > 99 {
            "99+".to_string()
        } else {
            s.unread_notifications.to_string()
        })
    } else {
        None
    };

    let mut footer = col()
        .key("sidebar-footer")
        .w_full()
        .gap(2.0)
        .pt(theme::SPACE_SM)
        .border_sides([1.0, 0.0, 0.0, 0.0], t.border)
        .child(nav_item(
            t,
            collapsed,
            "nav-settings",
            "settings",
            icons::settings(
                15.0,
                if settings_active {
                    t.primary
                } else {
                    t.text_muted
                },
            ),
            settings_active,
            None,
            |s: &mut AppState, tx: &mut rune::Tx| {
                s.set_route(Route::SettingsGeneral, tx);
            },
        ))
        .child(nav_item(
            t,
            collapsed,
            "nav-notifications",
            "notifications",
            icons::bell(
                15.0,
                if notif_active {
                    t.primary
                } else {
                    t.text_muted
                },
            ),
            notif_active,
            unread_badge,
            |s: &mut AppState, tx: &mut rune::Tx| {
                s.set_route(Route::MonitoringNotifications, tx);
            },
        ))
        .child(nav_item(
            t,
            collapsed,
            "toggle-theme",
            if s.dark { "light mode" } else { "dark mode" },
            if s.dark {
                icons::sun(15.0, t.text_muted)
            } else {
                icons::moon(15.0, t.text_muted)
            },
            false,
            None,
            |s: &mut AppState, _| {
                s.dark = !s.dark;
            },
        ));

    footer = footer.child(build_user_footer(s, t, collapsed));
    sidebar.child(footer)
}

fn build_user_footer(s: &AppState, t: &Theme, collapsed: bool) -> El {
    let display_name = s
        .user
        .as_ref()
        .map(|u| {
            if !u.name.trim().is_empty() {
                u.name.trim().to_lowercase()
            } else if !u.email.trim().is_empty() {
                u.email.trim().to_lowercase()
            } else {
                "account".to_string()
            }
        })
        .unwrap_or_else(|| "guest".to_string());

    if collapsed {
        return row()
            .key("sidebar-user")
            .role("button")
            .focusable(true)
            .w_full()
            .h(34.0)
            .center()
            .radius(theme::RADIUS_MD)
            .hover_fill(t.surface_hover)
            .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
                if s.is_authenticated() {
                    logout_user(s, tx);
                } else {
                    s.set_route(Route::AuthLogin, tx);
                }
            })
            .child(if s.is_authenticated() {
                icons::logout(15.0, t.text_muted)
            } else {
                icons::user(15.0, t.text_muted)
            });
    }

    let mut r = row()
        .key("sidebar-user")
        .w_full()
        .h(38.0)
        .px(10.0)
        .mt(4.0)
        .center_y()
        .gap(8.0)
        .radius(theme::RADIUS_MD)
        .fill(t.surface)
        .border(1.0, t.border)
        .child(icons::user(14.0, t.text_muted))
        .child(
            text(display_name)
                .font(theme::FONT_CAPTION)
                .color(t.text),
        )
        .child(spacer());

    if s.is_authenticated() {
        r = r.child(
            el_icon_btn(
                t,
                "sidebar-logout",
                icons::logout(14.0, t.text_muted),
                "sign out",
            )
            .on_press(logout_user),
        );
    } else {
        r = r.child(
            rune::el()
                .key("sidebar-login")
                .role("button")
                .focusable(true)
                .px(8.0)
                .h(24.0)
                .center()
                .radius(theme::RADIUS_SM)
                .hover_fill(t.surface_hover)
                .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
                    s.set_route(Route::AuthLogin, tx);
                })
                .child(text("sign in").font(theme::FONT_CAPTION).color(t.primary)),
        );
    }

    r
}

fn build_topbar(s: &AppState, t: &Theme) -> El {
    let title = route_title(s);
    let is_dashboard = matches!(s.route, Route::Home | Route::Page(_));

    let search_trigger = row()
        .key("open-command-bar")
        .role("button")
        .focusable(true)
        .h(34.0)
        .px(12.0)
        .center_y()
        .gap(10.0)
        .radius(theme::RADIUS_PILL)
        .fill(t.input_bg)
        .hover_fill(t.surface_hover)
        .border(1.0, t.border)
        .hover_border(t.border_strong)
        .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
            s.command_bar_open = true;
            tx.focus("command-bar-input", false);
        })
        .child(icons::search(14.0, t.text_muted))
        .child(
            text("search...")
                .font(theme::FONT_LABEL)
                .color(t.text_muted),
        )
        .child(
            rune::el()
                .h(20.0)
                .px(6.0)
                .center()
                .radius(theme::RADIUS_SM)
                .fill(t.surface)
                .border(1.0, t.border)
                .child(
                    text("cmd+k")
                        .font(theme::FONT_MONO_SM)
                        .color(t.text_subtle),
                ),
        );

    let ws_dot_color = if s.ws_connected { t.ok } else { t.text_subtle };
    let ws_label = if s.ws_connected { "live" } else { "offline" };

    let mut bar = row()
        .key("shell-topbar")
        .w_full()
        .h(52.0)
        .shrink()
        .px(theme::SPACE_LG)
        .center_y()
        .gap(theme::SPACE_SM)
        .fill(t.surface)
        .border_sides([0.0, 0.0, 1.0, 0.0], t.border)
        .backdrop_blur(theme::BLUR_LITE)
        .child(text(title).font(theme::FONT_HEADING).color(t.text))
        .child(spacer())
        .child(search_trigger);

    if is_dashboard {
        let label = if s.edit_mode { "done" } else { "edit" };
        let edit_btn = if s.edit_mode {
            ui::btn_primary(t, label)
        } else {
            ui::btn_ghost(t, label)
        };
        bar = bar.child(
            edit_btn
                .key("toggle-edit-mode")
                .h(32.0)
                .px(12.0)
                .on_press(|s: &mut AppState| {
                    s.edit_mode = !s.edit_mode;
                }),
        );
    }

    bar.child(
        row()
            .key("ws-status")
            .h(26.0)
            .px(10.0)
            .center_y()
            .gap(6.0)
            .radius(theme::RADIUS_PILL)
            .fill(t.surface)
            .border(1.0, t.border)
            .child(ui::status_dot(ws_dot_color, 7.0))
            .child(
                text(ws_label)
                    .font(theme::FONT_CAPTION)
                    .color(t.text_muted),
            ),
    )
}

#[allow(clippy::too_many_arguments)]
fn nav_item<F>(
    t: &Theme,
    collapsed: bool,
    key: impl rune::IntoMemoKey,
    label: &str,
    icon_el: El,
    active: bool,
    badge: Option<String>,
    on_press: F,
) -> El
where
    F: Fn(&mut AppState, &mut rune::Tx) + 'static,
{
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

    let mut r = row()
        .key(key)
        .role("button")
        .focusable(true)
        .w_full()
        .h(34.0)
        .px(if collapsed { 0.0 } else { 10.0 })
        .center_y()
        .gap(10.0)
        .radius(theme::RADIUS_MD)
        .fill(fill)
        .hover_fill(if active {
            t.surface_active
        } else {
            t.surface_hover
        })
        .border(1.0, border)
        .on_press(on_press);

    if collapsed {
        r = r.center().child(icon_el);
        return r;
    }

    r = r
        .child(icon_el)
        .child(text(label.to_string()).font(theme::FONT_LABEL).color(fg));

    if let Some(count) = badge {
        r = r.child(spacer()).child(
            rune::el()
                .h(18.0)
                .px(6.0)
                .center()
                .radius(theme::RADIUS_PILL)
                .fill(t.primary.alpha(0.22))
                .border(1.0, t.primary.alpha(0.45))
                .child(text(count).font(theme::FONT_MONO_SM).color(t.primary)),
        );
    }

    r
}

fn el_icon_btn(t: &Theme, key: impl rune::IntoMemoKey, icon_el: El, label: &'static str) -> El {
    rune::el()
        .key(key)
        .role("button")
        .label(label)
        .focusable(true)
        .size(26.0, 26.0)
        .center()
        .shrink()
        .radius(theme::RADIUS_SM)
        .fill(Color::TRANSPARENT)
        .hover_fill(t.surface_hover)
        .child(icon_el)
}

fn logout_user(s: &mut AppState, tx: &mut rune::Tx) {
    storage::remove_local(storage::KEY_TOKEN);
    storage::remove_local(storage::KEY_USER);
    s.token = None;
    s.user = None;
    s.ws_connected = false;
    s.show_toast("signed out", false);
    s.set_route(Route::AuthLogin, tx);
}

fn route_title(s: &AppState) -> String {
    match &s.route {
        Route::Home => "home".to_string(),
        Route::Page(slug) => s
            .pages
            .iter()
            .find(|p| p.slug == *slug || p.id == *slug)
            .map(|p| p.name.trim().to_lowercase())
            .filter(|n| !n.is_empty())
            .unwrap_or_else(|| slug.to_lowercase()),
        Route::Links | Route::AppsLinks => "links".to_string(),
        Route::LinksFolder(id) | Route::AppsLinksFolder(id) => {
            format!("links / {}", id.to_lowercase())
        }
        Route::News => "news".to_string(),
        Route::NewsFeed(id) => format!("news / {}", id.to_lowercase()),
        Route::Monitoring => "monitoring".to_string(),
        Route::MonitoringNotifications => "notifications".to_string(),
        Route::MonitoringHost(id) => s
            .monitoring_hosts
            .iter()
            .find(|h| h.id == *id)
            .map(|h| format!("host / {}", h.name.to_lowercase()))
            .unwrap_or_else(|| format!("host / {}", id.to_lowercase())),
        Route::MonitoringDetail(id) => format!("monitor / {}", id.to_lowercase()),
        Route::MonitoringSdkResource { collection_id, .. } => {
            format!("monitoring / {}", collection_id.to_lowercase())
        }
        Route::Views => "views".to_string(),
        Route::Settings | Route::SettingsGeneral => "settings / general".to_string(),
        Route::SettingsAccount => "settings / account".to_string(),
        Route::SettingsAppearance => "settings / appearance".to_string(),
        Route::SettingsPages => "settings / pages".to_string(),
        Route::SettingsActivities => "settings / activities".to_string(),
        Route::SettingsIntegrations => "settings / integrations".to_string(),
        Route::SettingsSearch => "settings / search".to_string(),
        Route::SettingsScreensaver => "settings / screensaver".to_string(),
        Route::SettingsApps => "settings / apps".to_string(),
        Route::Auth | Route::AuthLogin => "sign in".to_string(),
        Route::AuthSignup => "sign up".to_string(),
        Route::AuthSsoCallback => "sso callback".to_string(),
        Route::Onboarding => "onboarding".to_string(),
        Route::Frame => "frame".to_string(),
    }
}

fn nav_icon(key: &str, size: f32, color: Color) -> El {
    match key {
        "home" => icons::home(size, color),
        "links" => icons::link(size, color),
        "news" => icons::news(size, color),
        "monitoring" => icons::activity(size, color),
        "views" => icons::grid(size, color),
        "settings" => icons::settings(size, color),
        _ => icons::sparkles(size, color),
    }
}
