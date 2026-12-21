//! Minimal full-bleed embedded smart-frame / kiosk view with a subtle return pill.

use rune::{Cx, El, col, el, row, text};

use crate::icons;
use crate::router::Route;
use crate::state::AppState;
use crate::theme::{self, Theme};
use crate::ui;

pub fn view(s: &AppState, _cx: &mut Cx<AppState>) -> El {
    let t = Theme::resolve(s.dark);

    let active_page_name = s
        .pages
        .iter()
        .find(|p| p.id == s.active_page_id)
        .map(|p| p.name.to_lowercase())
        .filter(|n| !n.is_empty())
        .unwrap_or_else(|| {
            if s.app_config.instance_name.trim().is_empty() {
                "home".to_string()
            } else {
                s.app_config.instance_name.trim().to_lowercase()
            }
        });

    let status_color = if s.ws_connected { t.ok } else { t.text_subtle };
    let status_label = if s.ws_connected {
        "live"
    } else {
        "standby"
    };

    let center_display = col()
        .key("frame-center")
        .center()
        .gap(theme::SPACE_SM)
        .child(
            row()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(icons::layers(22.0, t.primary))
                .child(
                    text(active_page_name)
                        .font(theme::FONT_DISPLAY)
                        .color(t.text),
                ),
        )
        .child(
            row()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(ui::status_dot(status_color, 7.0))
                .child(
                    text(status_label)
                        .font(theme::FONT_LABEL)
                        .color(t.text_muted),
                )
                .child(text("·").font(theme::FONT_LABEL).color(t.text_subtle))
                .child(
                    text(format!(
                        "{} widgets · {} links",
                        s.widgets.len(),
                        s.links.len()
                    ))
                    .font(theme::FONT_MONO_SM)
                    .color(t.text_subtle),
                ),
        );

    let return_pill = row()
        .key("frame-return-pill")
        .role("button")
        .focusable(true)
        .h(34.0)
        .px(14.0)
        .center_y()
        .gap(theme::SPACE_SM)
        .radius(theme::RADIUS_PILL)
        .fill(t.surface)
        .hover_fill(t.surface_hover)
        .border(1.0, t.border)
        .backdrop_blur(theme::BLUR_LITE)
        .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
            s.set_route(Route::Home, tx);
        })
        .child(icons::chevron_left(14.0, t.text_muted))
        .child(
            text("return to dashboard")
                .font(theme::FONT_LABEL)
                .color(t.text),
        );

    col()
        .key("frame-root")
        .w_full()
        .h_full()
        .fill(t.bg)
        .child(
            el().size(640.0, 640.0)
                .radius(320.0)
                .fill(t.bg_accent_top)
                .absolute(280.0, -200.0),
        )
        .child(
            col()
                .grow(1.0)
                .w_full()
                .center()
                .child(center_display),
        )
        .child(
            row()
                .w_full()
                .padding(theme::SPACE_LG)
                .center_y()
                .child(return_pill)
                .child(el().grow(1.0))
                .child(
                    text("frame mode")
                        .font(theme::FONT_CAPTION)
                        .color(t.text_subtle),
                ),
        )
}
