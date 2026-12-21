//! Reusable Dashwise frosted-glass UI primitives.
//!
//! Respects `design.md`: subtle translucent surfaces, hairline borders, crisp radius,
//! and strictly no capitalized/wide-tracked UI labels.

use rune::{Color, El, col, el, row, text};

use crate::icons;
use crate::theme::{self, Theme};

/// Frosted glass container panel (`backdrop_blur` on GPU, graceful translucent fallback on CPU).
pub fn frosted_panel(t: &Theme) -> El {
    col()
        .radius(theme::RADIUS_LG)
        .fill(t.surface)
        .border(1.0, t.border)
        .backdrop_blur(theme::BLUR_PANEL)
        .shadow(4.0, 14.0, t.shadow)
        .padding(theme::SPACE_LG)
}

/// Interactive frosted card with subtle hover brighten.
pub fn frosted_card(t: &Theme) -> El {
    col()
        .radius(theme::RADIUS_MD)
        .fill(t.surface)
        .hover_fill(t.surface_hover)
        .border(1.0, t.border)
        .hover_border(t.border_strong)
        .backdrop_blur(theme::BLUR_LITE)
        .padding(theme::SPACE_MD)
        .gap(theme::SPACE_XS)
}

/// Primary accent button.
pub fn btn_primary(t: &Theme, label: impl Into<String>) -> El {
    el().role("button")
        .focusable(true)
        .h(34.0)
        .px(14.0)
        .center()
        .radius(theme::RADIUS_MD)
        .fill(t.primary)
        .hover_fill(t.primary_hover)
        .press_fill(t.primary_hover)
        .child(text(label.into()).font(theme::FONT_LABEL).color(t.primary_fg))
}

/// Ghost / subtle frosted button.
pub fn btn_ghost(t: &Theme, label: impl Into<String>) -> El {
    el().role("button")
        .focusable(true)
        .h(34.0)
        .px(12.0)
        .center()
        .radius(theme::RADIUS_MD)
        .fill(Color::TRANSPARENT)
        .hover_fill(t.surface_hover)
        .press_fill(t.surface_active)
        .border(1.0, t.border)
        .child(text(label.into()).font(theme::FONT_LABEL).color(t.text))
}

/// Destructive action button.
pub fn btn_danger(t: &Theme, label: impl Into<String>) -> El {
    el().role("button")
        .focusable(true)
        .h(34.0)
        .px(12.0)
        .center()
        .radius(theme::RADIUS_MD)
        .fill(t.danger_bg)
        .hover_fill(t.danger.alpha(0.28))
        .border(1.0, t.danger.alpha(0.45))
        .child(text(label.into()).font(theme::FONT_LABEL).color(t.danger))
}

/// Compact pill badge / filter chip.
pub fn pill(t: &Theme, label: impl Into<String>, active: bool) -> El {
    let fill = if active { t.surface_active } else { t.surface };
    let border = if active { t.primary.alpha(0.55) } else { t.border };
    let fg = if active { t.primary } else { t.text_muted };
    el().h(24.0)
        .px(10.0)
        .center()
        .radius(theme::RADIUS_PILL)
        .fill(fill)
        .border(1.0, border)
        .child(text(label.into()).font(theme::FONT_CAPTION).color(fg))
}

/// Small colored status dot.
pub fn status_dot(color: Color, size: f32) -> El {
    el().size(size, size).radius(size * 0.5).fill(color).shrink()
}

/// Section title (sentence/lowercase, no wide tracking).
pub fn section_title(t: &Theme, title: impl Into<String>) -> El {
    text(title.into())
        .font(theme::FONT_HEADING)
        .color(t.text)
}

/// Centered empty state with optional subtitle.
pub fn empty_state(t: &Theme, title: impl Into<String>, subtitle: impl Into<String>) -> El {
    col()
        .w_full()
        .padding(theme::SPACE_XL)
        .center()
        .gap(theme::SPACE_SM)
        .radius(theme::RADIUS_MD)
        .fill(t.surface)
        .border(1.0, t.border)
        .child(icons::sparkles(20.0, t.text_subtle))
        .child(text(title.into()).font(theme::FONT_HEADING).color(t.text))
        .child(
            text(subtitle.into())
                .font(theme::FONT_BODY)
                .color(t.text_muted),
        )
}

/// Compact numeric metric tile with mono value.
pub fn stat_tile(t: &Theme, label: impl Into<String>, value: impl Into<String>, accent: Color) -> El {
    frosted_card(t)
        .grow(1.0)
        .min_w(140.0)
        .gap(6.0)
        .child(
            row()
                .w_full()
                .center_y()
                .gap(6.0)
                .child(status_dot(accent, 7.0))
                .child(text(label.into()).font(theme::FONT_CAPTION).color(t.text_muted)),
        )
        .child(text(value.into()).font(theme::FONT_TITLE).color(t.text))
}

/// Wraps a Rune `text_input` inside a consistent frosted input box.
pub fn input_box(t: &Theme, input: El) -> El {
    row()
        .w_full()
        .h(38.0)
        .px(12.0)
        .center_y()
        .radius(theme::RADIUS_MD)
        .fill(t.input_bg)
        .border(1.0, t.input_border)
        .child(input.grow(1.0))
}

/// Full-viewport frosted scrim backdrop for modals and command bar.
pub fn modal_backdrop(t: &Theme, content: El) -> El {
    col()
        .w_full()
        .h_full()
        .center()
        .fill(t.scrim)
        .backdrop_blur(theme::BLUR_MODAL)
        .padding(theme::SPACE_XL)
        .child(content)
}

/// Simple visual toggle switch control.
pub fn toggle_switch(t: &Theme, on: bool) -> El {
    let track = if on { t.primary } else { t.surface_hover };
    let knob_x = if on { 18.0 } else { 2.0 };
    el().role("switch")
        .focusable(true)
        .checked(on)
        .size(38.0, 22.0)
        .radius(11.0)
        .fill(track)
        .border(1.0, t.border)
        .child(
            el().size(16.0, 16.0)
                .radius(8.0)
                .fill(Color::WHITE)
                .absolute(knob_x, 2.0),
        )
}
