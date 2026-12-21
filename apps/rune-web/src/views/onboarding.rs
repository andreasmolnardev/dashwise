//! Multi-step frosted onboarding flow for initial workspace setup.
//!
//! Stores the active step inside `s.selected_nav` (`"onboarding:0"`..`"onboarding:3"`)
//! since `Route::Onboarding.nav_key()` is empty and `set_route(Route::Home, tx)`
//! resets it cleanly on finish.

use rune::{Cx, El, col, el, row, text, text_input};

use crate::icons;
use crate::router::Route;
use crate::state::AppState;
use crate::theme::{self, Theme};
use crate::ui;

const STEPS: [&str; 4] = ["welcome", "workspace", "theme", "finish"];

fn current_step(s: &AppState) -> usize {
    s.selected_nav
        .strip_prefix("onboarding:")
        .and_then(|n| n.parse::<usize>().ok())
        .filter(|&n| n < STEPS.len())
        .unwrap_or(0)
}

pub fn view(s: &AppState, _cx: &mut Cx<AppState>) -> El {
    let t = Theme::resolve(s.dark);
    let step = current_step(s);

    let step_content = match step {
        0 => step_welcome(s, &t),
        1 => step_workspace(s, &t),
        2 => step_theme(s, &t),
        _ => step_finish(s, &t),
    };

    let card = ui::frosted_panel(&t)
        .key("onboarding-card")
        .w(480.0)
        .max_w(480.0)
        .padding(theme::SPACE_XL)
        .gap(theme::SPACE_LG)
        .fill(t.surface_elevated)
        .border(1.0, t.border_strong)
        .child(stepper_bar(&t, step))
        .child(step_content)
        .child(footer_nav(&t, step));

    col()
        .key("onboarding-root")
        .w_full()
        .h_full()
        .center()
        .fill(t.bg)
        .child(
            el().size(520.0, 520.0)
                .radius(260.0)
                .fill(t.bg_accent_top)
                .absolute(180.0, -160.0),
        )
        .child(
            el().size(440.0, 440.0)
                .radius(220.0)
                .fill(t.primary.alpha(if t.dark { 0.06 } else { 0.09 }))
                .absolute(-100.0, 280.0),
        )
        .child(card)
}

fn stepper_bar(t: &Theme, active_step: usize) -> El {
    let mut bar = row()
        .key("onboarding-stepper")
        .w_full()
        .center_y()
        .gap(theme::SPACE_SM);

    for (idx, label) in STEPS.iter().enumerate() {
        let is_active = idx == active_step;
        let is_done = idx < active_step;
        let dot_color = if is_active || is_done {
            t.primary
        } else {
            t.border_strong
        };
        let fg = if is_active {
            t.text
        } else if is_done {
            t.text_muted
        } else {
            t.text_subtle
        };

        bar = bar.child(
            row()
                .key(format!("onboarding-step-{idx}"))
                .role("button")
                .focusable(true)
                .h(26.0)
                .px(10.0)
                .center_y()
                .gap(6.0)
                .radius(theme::RADIUS_PILL)
                .fill(if is_active {
                    t.surface_active
                } else {
                    t.surface
                })
                .border(
                    1.0,
                    if is_active {
                        t.primary.alpha(0.5)
                    } else {
                        t.border
                    },
                )
                .on_press(move |s: &mut AppState| {
                    s.selected_nav = format!("onboarding:{idx}");
                })
                .child(ui::status_dot(dot_color, 6.0))
                .child(text(*label).font(theme::FONT_CAPTION).color(fg)),
        );
    }

    bar
}

fn step_welcome(s: &AppState, t: &Theme) -> El {
    let version = if s.app_config.version.trim().is_empty() {
        "local instance".to_string()
    } else {
        s.app_config.version.trim().to_lowercase()
    };

    col()
        .key("onboarding-welcome")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(
            row()
                .center_y()
                .gap(theme::SPACE_MD)
                .child(
                    el().size(44.0, 44.0)
                        .center()
                        .radius(theme::RADIUS_MD)
                        .fill(t.surface_active)
                        .border(1.0, t.primary.alpha(0.35))
                        .child(icons::sparkles(22.0, t.primary)),
                )
                .child(
                    col()
                        .gap(2.0)
                        .child(
                            text("welcome to dashwise")
                                .font(theme::FONT_TITLE)
                                .color(t.text),
                        )
                        .child(
                            text(version)
                                .font(theme::FONT_MONO_SM)
                                .color(t.text_subtle),
                        ),
                ),
        )
        .child(
            text("a calm, frosted command center for your homelab links, feeds, views, and live monitoring.")
                .font(theme::FONT_BODY)
                .color(t.text_muted),
        )
        .child(
            row()
                .w_full()
                .gap(theme::SPACE_SM)
                .child(
                    ui::frosted_card(t)
                        .grow(1.0)
                        .child(icons::link(16.0, t.primary))
                        .child(text("links").font(theme::FONT_LABEL).color(t.text))
                        .child(
                            text("organize bookmarks")
                                .font(theme::FONT_CAPTION)
                                .color(t.text_muted),
                        ),
                )
                .child(
                    ui::frosted_card(t)
                        .grow(1.0)
                        .child(icons::activity(16.0, t.ok))
                        .child(text("monitoring").font(theme::FONT_LABEL).color(t.text))
                        .child(
                            text("watch host health")
                                .font(theme::FONT_CAPTION)
                                .color(t.text_muted),
                        ),
                ),
        )
}

fn step_workspace(s: &AppState, t: &Theme) -> El {
    let preview = if s.settings_input_a.text.trim().is_empty() {
        if s.app_config.instance_name.trim().is_empty() {
            "dashwise".to_string()
        } else {
            s.app_config.instance_name.trim().to_lowercase()
        }
    } else {
        s.settings_input_a.text.trim().to_lowercase()
    };

    let input = text_input(&s.settings_input_a, theme::FONT_BODY)
        .key("onboarding-workspace-input")
        .label("workspace name")
        .placeholder("homelab", t.text_subtle)
        .color(t.text)
        .on_edit(|s: &mut AppState| &mut s.settings_input_a);

    col()
        .key("onboarding-workspace")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(
            col()
                .gap(4.0)
                .child(
                    text("name your workspace")
                        .font(theme::FONT_TITLE)
                        .color(t.text),
                )
                .child(
                    text("this label appears in your sidebar and browser title.")
                        .font(theme::FONT_BODY)
                        .color(t.text_muted),
                ),
        )
        .child(
            col()
                .gap(6.0)
                .child(
                    text("workspace name")
                        .font(theme::FONT_LABEL)
                        .color(t.text_muted),
                )
                .child(ui::input_box(t, input)),
        )
        .child(
            row()
                .w_full()
                .px(theme::SPACE_MD)
                .py(theme::SPACE_SM)
                .center_y()
                .gap(theme::SPACE_SM)
                .radius(theme::RADIUS_MD)
                .fill(t.surface)
                .border(1.0, t.border)
                .child(icons::layers(15.0, t.primary))
                .child(text(preview).font(theme::FONT_LABEL).color(t.text)),
        )
}

fn step_theme(s: &AppState, t: &Theme) -> El {
    let dark_selected = s.dark;
    let light_selected = !s.dark;

    col()
        .key("onboarding-theme")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(
            col()
                .gap(4.0)
                .child(
                    text("choose your appearance")
                        .font(theme::FONT_TITLE)
                        .color(t.text),
                )
                .child(
                    text("you can switch between dark and light frosted surfaces anytime.")
                        .font(theme::FONT_BODY)
                        .color(t.text_muted),
                ),
        )
        .child(
            row()
                .w_full()
                .gap(theme::SPACE_MD)
                .child(theme_option_card(
                    t,
                    "onboarding-theme-dark",
                    "dark",
                    "deep slate glass",
                    true,
                    dark_selected,
                ))
                .child(theme_option_card(
                    t,
                    "onboarding-theme-light",
                    "light",
                    "bright airy glass",
                    false,
                    light_selected,
                )),
        )
}

fn theme_option_card(
    t: &Theme,
    key: &'static str,
    title: &'static str,
    subtitle: &'static str,
    dark_value: bool,
    selected: bool,
) -> El {
    let border = if selected {
        t.primary
    } else {
        t.border
    };
    let fill = if selected {
        t.surface_active
    } else {
        t.surface
    };

    col()
        .key(key)
        .role("button")
        .focusable(true)
        .grow(1.0)
        .padding(theme::SPACE_LG)
        .gap(theme::SPACE_SM)
        .radius(theme::RADIUS_MD)
        .fill(fill)
        .hover_fill(t.surface_hover)
        .border(1.0, border)
        .on_press(move |s: &mut AppState| {
            s.dark = dark_value;
        })
        .child(
            row()
                .w_full()
                .center_y()
                .child(if dark_value {
                    icons::moon(18.0, if selected { t.primary } else { t.text_muted })
                } else {
                    icons::sun(18.0, if selected { t.primary } else { t.text_muted })
                })
                .child(el().grow(1.0))
                .child(if selected {
                    icons::check(15.0, t.primary)
                } else {
                    el().size(15.0, 15.0)
                }),
        )
        .child(text(title).font(theme::FONT_HEADING).color(t.text))
        .child(text(subtitle).font(theme::FONT_CAPTION).color(t.text_muted))
}

fn step_finish(s: &AppState, t: &Theme) -> El {
    let workspace = if s.settings_input_a.text.trim().is_empty() {
        if s.app_config.instance_name.trim().is_empty() {
            "dashwise".to_string()
        } else {
            s.app_config.instance_name.trim().to_lowercase()
        }
    } else {
        s.settings_input_a.text.trim().to_lowercase()
    };

    let mode = if s.dark { "dark" } else { "light" };

    col()
        .key("onboarding-finish")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(
            row()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(icons::check(20.0, t.ok))
                .child(
                    text("all set")
                        .font(theme::FONT_TITLE)
                        .color(t.text),
                ),
        )
        .child(
            text("your workspace preferences are ready. jump straight into your dashboard.")
                .font(theme::FONT_BODY)
                .color(t.text_muted),
        )
        .child(
            ui::frosted_card(t)
                .w_full()
                .gap(theme::SPACE_SM)
                .child(
                    row()
                        .w_full()
                        .center_y()
                        .child(text("workspace").font(theme::FONT_CAPTION).color(t.text_muted))
                        .child(el().grow(1.0))
                        .child(text(workspace).font(theme::FONT_LABEL).color(t.text)),
                )
                .child(
                    row()
                        .w_full()
                        .center_y()
                        .child(text("appearance").font(theme::FONT_CAPTION).color(t.text_muted))
                        .child(el().grow(1.0))
                        .child(text(mode).font(theme::FONT_LABEL).color(t.text)),
                ),
        )
}

fn footer_nav(t: &Theme, step: usize) -> El {
    let mut row_el = row()
        .w_full()
        .pt(theme::SPACE_SM)
        .border_sides([1.0, 0.0, 0.0, 0.0], t.border)
        .center_y()
        .gap(theme::SPACE_SM);

    if step > 0 {
        let prev = step - 1;
        row_el = row_el.child(
            ui::btn_ghost(t, "back")
                .key("onboarding-back")
                .on_press(move |s: &mut AppState| {
                    s.selected_nav = format!("onboarding:{prev}");
                }),
        );
    }

    row_el = row_el.child(el().grow(1.0));

    if step + 1 < STEPS.len() {
        let next = step + 1;
        row_el = row_el.child(
            ui::btn_primary(t, "continue")
                .key("onboarding-next")
                .on_press(move |s: &mut AppState| {
                    s.selected_nav = format!("onboarding:{next}");
                }),
        );
    } else {
        row_el = row_el.child(
            ui::btn_primary(t, "open dashboard")
                .key("onboarding-finish-btn")
                .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
                    let custom_name = s.settings_input_a.text.trim().to_lowercase();
                    if !custom_name.is_empty() {
                        s.app_config.instance_name = custom_name;
                    }
                    s.show_toast("workspace ready", false);
                    s.set_route(Route::Home, tx);
                }),
        );
    }

    row_el
}
