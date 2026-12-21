//! Dashwise web frontend powered by Rune.

#![forbid(unsafe_code)]

pub mod api;
pub mod icons;
pub mod net;
pub mod router;
pub mod state;
pub mod storage;
pub mod theme;
pub mod ui;
pub mod views;
pub mod ws;

use rune::{App, AppSpec, Cx, El, KeyEvent, Tx, col, row, text};

use crate::router::Route;
use crate::state::AppState;
use crate::theme::Theme;

/// Root view dispatching routes, shell chrome, command bar, and toast overlays.
pub fn root_view(s: &AppState, cx: &mut Cx<AppState>) -> El {
    let t = Theme::resolve(s.dark);

    let main_el = match &s.route {
        Route::Auth | Route::AuthLogin | Route::AuthSignup | Route::AuthSsoCallback => col()
            .w_full()
            .h_full()
            .center()
            .fill(t.bg)
            .child(views::auth::view(s, cx)),
        Route::Onboarding => col()
            .w_full()
            .h_full()
            .center()
            .fill(t.bg)
            .padding(theme::SPACE_XL)
            .child(views::onboarding::view(s, cx)),
        Route::Frame => col()
            .w_full()
            .h_full()
            .fill(t.bg)
            .child(views::frame::view(s, cx)),
        _ => {
            let page_content = match &s.route {
                Route::Home | Route::Page(_) => views::dashboard::view(s, cx),
                Route::Links
                | Route::LinksFolder(_)
                | Route::AppsLinks
                | Route::AppsLinksFolder(_) => views::links::view(s, cx),
                Route::News | Route::NewsFeed(_) => views::news::view(s, cx),
                Route::Monitoring
                | Route::MonitoringHost(_)
                | Route::MonitoringDetail(_)
                | Route::MonitoringSdkResource { .. } => views::monitoring::view(s, cx),
                Route::MonitoringNotifications => views::notifications::view(s, cx),
                Route::Views => views::views_app::view(s, cx),
                r if r.is_settings_route() => views::settings::view(s, cx),
                _ => views::dashboard::view(s, cx),
            };
            views::shell::view(s, cx, page_content)
        }
    };

    let mut root = col().key("app-root").w_full().h_full().child(main_el);

    if s.command_bar_open {
        root = root.child(
            col()
                .key("command-bar-layer")
                .absolute(0.0, 0.0)
                .w_full()
                .h_full()
                .child(views::command_bar::view(s, cx)),
        );
    }

    if let Some(toast) = &s.toast {
        let accent = if toast.is_error { t.danger } else { t.ok };
        root = root.child(
            row()
                .key("toast-banner")
                .absolute(16.0, 16.0)
                .px(14.0)
                .py(10.0)
                .center_y()
                .gap(8.0)
                .radius(theme::RADIUS_MD)
                .fill(t.surface_elevated)
                .border(1.0, accent.alpha(0.55))
                .backdrop_blur(theme::BLUR_PANEL)
                .child(ui::status_dot(accent, 7.0))
                .child(text(toast.message.clone()).font(theme::FONT_LABEL).color(t.text))
                .child(
                    ui::btn_ghost(&t, "dismiss")
                        .h(24.0)
                        .px(8.0)
                        .on_press(|s: &mut AppState| s.clear_toast()),
                ),
        );
    }

    root
}

fn on_global_key(s: &mut AppState, ev: &KeyEvent, _tx: &mut Tx) -> bool {
    if ev.is_command('k') {
        s.command_bar_open = !s.command_bar_open;
        return true;
    }
    if s.command_bar_open && matches!(ev.key, rune::Key::Escape) {
        s.command_bar_open = false;
        return true;
    }
    false
}

fn on_url_change(s: &mut AppState, url: &str, _tx: &mut Tx) {
    let route = Route::parse(url);
    s.selected_nav = route.nav_key().to_string();
    s.route = route;
}

fn restore_session_from_storage(s: &mut AppState) {
    s.session_id = storage::ensure_session_id();
    s.token = storage::get_local(storage::KEY_TOKEN).filter(|t| !t.is_empty());
    if let Some(raw_user) = storage::get_local(storage::KEY_USER) {
        if let Ok(user) = serde_json::from_str::<state::UserInfo>(&raw_user) {
            if user.theme.as_deref() == Some("light") {
                s.dark = false;
            }
            s.user = Some(user);
        }
    }
}

#[cfg(target_arch = "wasm32")]
fn bootstrap_network(handle: rune::AppHandle<AppState>) {
    // 1. Fetch public app config.
    let h_cfg = handle.clone();
    net::spawn_local(async move {
        if let Ok(cfg) = api::get_app_config().await {
            h_cfg.update_if(move |s, _| {
                s.app_config = cfg;
                true
            });
        }
    });

    // 2. If authenticated, validate session, fetch core data, and open activity WS.
    if storage::get_local(storage::KEY_TOKEN)
        .filter(|t| !t.is_empty())
        .is_some()
    {
        let h_me = handle.clone();
        net::spawn_local(async move {
            match api::get_me().await {
                Ok(user) => {
                    if let Ok(raw) = serde_json::to_string(&user) {
                        storage::set_local(storage::KEY_USER, &raw);
                    }
                    h_me.update_if(move |s, _| {
                        s.user = Some(user);
                        true
                    });
                }
                Err(err) if err.is_unauthorized() => {
                    storage::remove_local(storage::KEY_TOKEN);
                    storage::remove_local(storage::KEY_USER);
                    h_me.update_if(|s, tx| {
                        s.token = None;
                        s.user = None;
                        s.set_route(Route::AuthLogin, tx);
                        true
                    });
                }
                Err(_) => {}
            }
        });

        let h_pages = handle.clone();
        net::spawn_local(async move {
            if let Ok(pages) = api::get_pages().await {
                h_pages.update_if(move |s, _| {
                    if s.active_page_id.is_empty() {
                        if let Some(first) = pages.first() {
                            s.active_page_id = first.id.clone();
                        }
                    }
                    s.pages = pages;
                    true
                });
            }
        });

        let h_links = handle.clone();
        net::spawn_local(async move {
            if let Ok(links) = api::get_links().await {
                h_links.update_if(move |s, _| {
                    s.links = links;
                    true
                });
            }
        });

        ws::connect_activity(handle);
    }
}

/// Application entry point for both `wasm32` browsers and native desktop/headless runs.
#[cfg_attr(target_arch = "wasm32", wasm_bindgen::prelude::wasm_bindgen(start))]
pub fn start() {
    let mut spec = AppSpec::without_init("dashwise", (1280.0, 800.0), root_view);
    spec.min_size = Some((480.0, 420.0));
    spec.on_key = Some(on_global_key);

    let app = App::new(spec).on_url_change(on_url_change);
    let handle = app.handle();
    #[cfg(target_arch = "wasm32")]
    let init_handle = handle.clone();

    app.init(move || {
        let mut s = AppState::default();
        restore_session_from_storage(&mut s);
        #[cfg(target_arch = "wasm32")]
        {
            s.handle = Some(init_handle);
            if let Some(url) = rune::web::current_url() {
                let route = Route::parse(&url);
                s.selected_nav = route.nav_key().to_string();
                s.route = route;
            }
        }
        s
    })
    .on_ready(move |_| {
        #[cfg(target_arch = "wasm32")]
        bootstrap_network(handle.clone());
        #[cfg(not(target_arch = "wasm32"))]
        let _ = &handle;
    })
    .run();
}

#[cfg(test)]
mod tests {
    use super::*;
    use rune::{Env, Runtime};

    #[test]
    fn headless_runtime_renders_initial_frame_and_toggles_theme() {
        let env = Env {
            system_dark: true,
            scale: 1.0,
        };
        let mut rt = Runtime::new(AppState::default(), root_view, (1280.0, 800.0), env);
        rt.frame(0.0);
        assert!(rt.find("app-root").is_some());
        assert!(rt.find("shell-sidebar").is_some());
        assert!(rt.state.dark);

        let (x, y) = rt.find("toggle-theme").expect("theme toggle button exists");
        rt.pointer_down(x, y);
        rt.pointer_up(x, y);
        rt.frame(1.0 / 60.0);
        assert!(!rt.state.dark);
    }

    #[test]
    fn command_bar_opens_and_closes() {
        let env = Env {
            system_dark: true,
            scale: 1.0,
        };
        let mut rt = Runtime::new(AppState::default(), root_view, (1280.0, 800.0), env);
        rt.frame(0.0);
        assert!(!rt.state.command_bar_open);

        let (x, y) = rt.find("open-command-bar").expect("open command bar button");
        rt.pointer_down(x, y);
        rt.pointer_up(x, y);
        rt.frame(1.0 / 60.0);
        assert!(rt.state.command_bar_open);
        assert!(rt.find("command-bar-panel").is_some());
    }
}
