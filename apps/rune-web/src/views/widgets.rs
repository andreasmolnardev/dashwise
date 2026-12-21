//! Reusable Dashwise frosted-glass widget cards.
//!
//! Follows `design.md`: subtle translucent surfaces, hairline borders, crisp radius,
//! and strictly no capitalized text or wide letter-spacing on UI labels.

use rune::{Color, Cx, El, col, el, row, spacer, text};

use crate::icons;
use crate::router::Route;
use crate::state::{AppState, WidgetItem};
use crate::theme::{self, Theme};
use crate::ui;

/// Standalone widgets overview route/view.
pub fn view(s: &AppState, _cx: &mut Cx<AppState>) -> El {
    let t = Theme::resolve(s.dark);
    if s.widgets.is_empty() {
        return ui::empty_state(
            &t,
            "no widgets configured",
            "switch to edit mode on the dashboard to add your first widget",
        );
    }

    let mut out = col()
        .key("widgets-overview")
        .w_full()
        .gap(theme::SPACE_LG)
        .child(
            row()
                .w_full()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(ui::section_title(&t, "widgets"))
                .child(ui::pill(&t, format!("{} total", s.widgets.len()), false)),
        );

    let mut iter = s.widgets.iter();
    loop {
        let mut r = row().w_full().gap(theme::SPACE_MD);
        let mut added = 0;
        for _ in 0..3 {
            if let Some(w) = iter.next() {
                r = r.child(render_widget_card(&t, w, Some(s), s.edit_mode).grow(1.0));
                added += 1;
            }
        }
        if added == 0 {
            break;
        }
        out = out.child(r);
    }

    out
}

/// Public widget renderer preserving the simple `(t, widget)` signature.
pub fn render_widget(t: &Theme, widget: &WidgetItem) -> El {
    render_widget_card(t, widget, None, false)
}

/// Full frosted widget card renderer with optional live `AppState` data and edit-mode controls.
pub fn render_widget_card(
    t: &Theme,
    widget: &WidgetItem,
    state: Option<&AppState>,
    edit_mode: bool,
) -> El {
    let kind_norm = widget.kind.trim().to_ascii_lowercase();
    let title = if widget.title.trim().is_empty() {
        default_widget_title(&kind_norm).to_string()
    } else {
        widget.title.to_ascii_lowercase()
    };

    let (accent, icon_el) = widget_accent_and_icon(t, &kind_norm);
    let badge_label = widget_kind_label(&kind_norm);

    let header = row()
        .w_full()
        .center_y()
        .gap(theme::SPACE_SM)
        .child(icon_el)
        .child(text(title).font(theme::FONT_HEADING).color(t.text))
        .child(spacer())
        .child(ui::pill(t, badge_label, false));

    let body = match kind_norm.as_str() {
        "links" | "bookmarks" => body_links(t, widget, state),
        "monitoring" | "status" => body_monitoring(t, widget, state),
        "news" | "feed" => body_news(t, widget, state),
        "calendar" | "events" => body_calendar(t, widget),
        "clock" | "time" => body_clock(t, widget),
        "weather" => body_weather(t, widget),
        "notes" => body_notes(t, widget),
        "resources" => body_resources(t, widget, state),
        "notifications" => body_notifications(t, widget, state),
        "shortcuts" => body_shortcuts(t, widget, state),
        _ => body_generic(t, widget, accent),
    };

    let mut card = ui::frosted_card(t)
        .key(format!("widget-{}", widget.id))
        .min_w(220.0)
        .gap(theme::SPACE_MD)
        .child(header)
        .child(body);

    if edit_mode {
        let wid = widget.id.clone();
        let wid_cfg = widget.id.clone();
        let wid_left = widget.id.clone();
        let wid_right = widget.id.clone();

        let actions = row()
            .w_full()
            .center_y()
            .gap(theme::SPACE_XS)
            .pt(theme::SPACE_XS)
            .border_sides([1.0, 0.0, 0.0, 0.0], t.border)
            .child(ui::status_dot(t.primary, 6.0))
            .child(
                text(format!("span {}", widget.span.max(1)))
                    .font(theme::FONT_CAPTION)
                    .color(t.text_subtle),
            )
            .child(spacer())
            .child(
                el().role("button")
                    .focusable(true)
                    .size(24.0, 24.0)
                    .center()
                    .radius(theme::RADIUS_SM)
                    .hover_fill(t.surface_hover)
                    .border(1.0, t.border)
                    .child(icons::chevron_left(13.0, t.text_muted))
                    .on_press(move |s: &mut AppState| move_widget(s, &wid_left, -1)),
            )
            .child(
                el().role("button")
                    .focusable(true)
                    .size(24.0, 24.0)
                    .center()
                    .radius(theme::RADIUS_SM)
                    .hover_fill(t.surface_hover)
                    .border(1.0, t.border)
                    .child(icons::chevron_right(13.0, t.text_muted))
                    .on_press(move |s: &mut AppState| move_widget(s, &wid_right, 1)),
            )
            .child(
                el().role("button")
                    .focusable(true)
                    .size(24.0, 24.0)
                    .center()
                    .radius(theme::RADIUS_SM)
                    .hover_fill(t.surface_hover)
                    .border(1.0, t.border)
                    .child(icons::edit(12.0, t.text_muted))
                    .on_press(move |s: &mut AppState| {
                        s.show_toast(format!("configure widget {wid_cfg}"), false);
                    }),
            )
            .child(
                el().role("button")
                    .focusable(true)
                    .size(24.0, 24.0)
                    .center()
                    .radius(theme::RADIUS_SM)
                    .hover_fill(t.danger_bg)
                    .border(1.0, t.danger.alpha(0.35))
                    .child(icons::trash(12.0, t.danger))
                    .on_press(move |s: &mut AppState| {
                        s.widgets.retain(|w| w.id != wid);
                        s.show_toast("widget removed", false);
                    }),
            );

        card = card.border(1.0, t.primary.alpha(0.45)).child(actions);
    }

    card
}

fn move_widget(s: &mut AppState, id: &str, delta: isize) {
    if let Some(pos) = s.widgets.iter().position(|w| w.id == id) {
        let target = pos as isize + delta;
        if target >= 0 && (target as usize) < s.widgets.len() {
            s.widgets.swap(pos, target as usize);
            for (idx, w) in s.widgets.iter_mut().enumerate() {
                w.order = idx as i32;
            }
        }
    }
}

fn default_widget_title(kind: &str) -> &'static str {
    match kind {
        "links" | "bookmarks" => "quick links",
        "monitoring" | "status" => "system status",
        "news" | "feed" => "latest news",
        "calendar" | "events" => "calendar",
        "clock" | "time" => "clock",
        "weather" => "weather",
        "notes" => "notes",
        "resources" => "resources",
        "notifications" => "notifications",
        "shortcuts" => "shortcuts",
        "yaml" => "yaml widget",
        "sdk" | "integration" => "integration",
        _ => "widget",
    }
}

fn widget_kind_label(kind: &str) -> String {
    match kind {
        "" => "widget".to_string(),
        "bookmarks" => "links".to_string(),
        "status" => "monitoring".to_string(),
        "feed" => "news".to_string(),
        "events" => "calendar".to_string(),
        "time" => "clock".to_string(),
        other => other.to_string(),
    }
}

fn widget_accent_and_icon(t: &Theme, kind: &str) -> (Color, El) {
    match kind {
        "links" | "bookmarks" => (t.primary, icons::link(15.0, t.primary)),
        "monitoring" | "status" => (t.ok, icons::activity(15.0, t.ok)),
        "news" | "feed" => (t.info, icons::news(15.0, t.info)),
        "calendar" | "events" => (t.primary, icons::clock(15.0, t.primary)),
        "clock" | "time" => (t.secondary, icons::clock(15.0, t.secondary)),
        "weather" => (t.warn, icons::sun(15.0, t.warn)),
        "notes" => (t.secondary, icons::edit(15.0, t.secondary)),
        "resources" => (t.info, icons::layers(15.0, t.info)),
        "notifications" => (t.warn, icons::bell(15.0, t.warn)),
        "shortcuts" => (t.primary, icons::sparkles(15.0, t.primary)),
        "yaml" | "sdk" | "integration" => (t.info, icons::terminal(15.0, t.info)),
        _ => (t.text_muted, icons::grid(15.0, t.text_muted)),
    }
}

fn cfg_str<'a>(widget: &'a WidgetItem, key: &str) -> Option<&'a str> {
    widget.config.get(key).and_then(|v| v.as_str()).filter(|s| !s.is_empty())
}

fn cfg_usize(widget: &WidgetItem, key: &str, default: usize) -> usize {
    widget
        .config
        .get(key)
        .and_then(|v| v.as_u64())
        .map(|n| n as usize)
        .unwrap_or(default)
}

fn widget_empty(t: &Theme, message: &str) -> El {
    row()
        .w_full()
        .py(theme::SPACE_SM)
        .center_y()
        .gap(theme::SPACE_XS)
        .child(icons::sparkles(13.0, t.text_subtle))
        .child(text(message.to_string()).font(theme::FONT_CAPTION).color(t.text_subtle))
}

fn widget_footer_link(t: &Theme, label: &'static str, target: Route) -> El {
    row()
        .role("button")
        .focusable(true)
        .pt(theme::SPACE_XS)
        .center_y()
        .gap(4.0)
        .on_press(move |s: &mut AppState, tx: &mut rune::Tx| {
            s.set_route(target.clone(), tx);
        })
        .child(text(label).font(theme::FONT_CAPTION).color(t.primary))
        .child(icons::chevron_right(12.0, t.primary))
}

fn body_links(t: &Theme, widget: &WidgetItem, state: Option<&AppState>) -> El {
    let limit = cfg_usize(widget, "limit", 5);
    let group_filter = cfg_str(widget, "group_id");
    let mut list = col().w_full().gap(theme::SPACE_XS);
    let mut count = 0;

    if let Some(s) = state {
        for link in s
            .links
            .iter()
            .filter(|l| group_filter.is_none_or(|g| l.group_id == g))
            .take(limit)
        {
            count += 1;
            list = list.child(
                row()
                    .w_full()
                    .px(8.0)
                    .py(6.0)
                    .center_y()
                    .gap(8.0)
                    .radius(theme::RADIUS_SM)
                    .hover_fill(t.surface_hover)
                    .child(icons::bookmark(13.0, t.primary))
                    .child(
                        col()
                            .grow(1.0)
                            .gap(1.0)
                            .child(
                                text(link.title.to_ascii_lowercase())
                                    .font(theme::FONT_LABEL)
                                    .color(t.text),
                            )
                            .child(
                                text(link.url.to_ascii_lowercase())
                                    .font(theme::FONT_CAPTION)
                                    .color(t.text_subtle),
                            ),
                    )
                    .child(icons::external_link(12.0, t.text_subtle)),
            );
        }
    }

    if count == 0 {
        if let Some(items) = widget.config.get("items").and_then(|v| v.as_array()) {
            for item in items.iter().take(limit) {
                let label = item
                    .get("title")
                    .or_else(|| item.get("label"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("link")
                    .to_ascii_lowercase();
                let url = item
                    .get("url")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_ascii_lowercase();
                count += 1;
                list = list.child(
                    row()
                        .w_full()
                        .px(8.0)
                        .py(6.0)
                        .center_y()
                        .gap(8.0)
                        .radius(theme::RADIUS_SM)
                        .hover_fill(t.surface_hover)
                        .child(icons::bookmark(13.0, t.primary))
                        .child(
                            col()
                                .grow(1.0)
                                .gap(1.0)
                                .child(text(label).font(theme::FONT_LABEL).color(t.text))
                                .child(text(url).font(theme::FONT_CAPTION).color(t.text_subtle)),
                        ),
                );
            }
        }
    }

    if count == 0 {
        return col()
            .w_full()
            .gap(theme::SPACE_XS)
            .child(widget_empty(t, "no links added yet"))
            .child(widget_footer_link(t, "open links", Route::Links));
    }

    list.child(widget_footer_link(t, "view all links", Route::Links))
}

fn body_monitoring(t: &Theme, widget: &WidgetItem, state: Option<&AppState>) -> El {
    let mut rows = col().w_full().gap(theme::SPACE_XS);
    let mut count = 0;

    if let Some(s) = state {
        for host in s.monitoring_hosts.iter().take(4) {
            count += 1;
            let dot_color = status_color(t, &host.status);
            rows = rows.child(
                row()
                    .w_full()
                    .px(8.0)
                    .py(6.0)
                    .center_y()
                    .gap(8.0)
                    .radius(theme::RADIUS_SM)
                    .hover_fill(t.surface_hover)
                    .child(ui::status_dot(dot_color, 7.0))
                    .child(
                        text(host.name.to_ascii_lowercase())
                            .font(theme::FONT_LABEL)
                            .color(t.text),
                    )
                    .child(spacer())
                    .child(
                        text(format!("cpu {:.0}%", host.cpu_percent))
                            .font(theme::FONT_MONO_SM)
                            .color(t.text_muted),
                    ),
            );
        }

        if count == 0 {
            for check in s.monitoring_checks.iter().take(4) {
                count += 1;
                let dot_color = status_color(t, &check.status);
                rows = rows.child(
                    row()
                        .w_full()
                        .px(8.0)
                        .py(6.0)
                        .center_y()
                        .gap(8.0)
                        .radius(theme::RADIUS_SM)
                        .hover_fill(t.surface_hover)
                        .child(ui::status_dot(dot_color, 7.0))
                        .child(
                            text(check.name.to_ascii_lowercase())
                                .font(theme::FONT_LABEL)
                                .color(t.text),
                        )
                        .child(spacer())
                        .child(
                            text(format!("{}ms", check.latency_ms))
                                .font(theme::FONT_MONO_SM)
                                .color(t.text_muted),
                        ),
                );
            }
        }
    }

    if count == 0 {
        if let Some(items) = widget.config.get("items").and_then(|v| v.as_array()) {
            for item in items.iter().take(4) {
                let name = item
                    .get("name")
                    .and_then(|v| v.as_str())
                    .unwrap_or("service")
                    .to_ascii_lowercase();
                let status = item.get("status").and_then(|v| v.as_str()).unwrap_or("up");
                let metric = item
                    .get("metric")
                    .and_then(|v| v.as_str())
                    .unwrap_or(status)
                    .to_ascii_lowercase();
                count += 1;
                rows = rows.child(
                    row()
                        .w_full()
                        .px(8.0)
                        .py(6.0)
                        .center_y()
                        .gap(8.0)
                        .radius(theme::RADIUS_SM)
                        .child(ui::status_dot(status_color(t, status), 7.0))
                        .child(text(name).font(theme::FONT_LABEL).color(t.text))
                        .child(spacer())
                        .child(text(metric).font(theme::FONT_MONO_SM).color(t.text_muted)),
                );
            }
        }
    }

    if count == 0 {
        return col()
            .w_full()
            .gap(theme::SPACE_XS)
            .child(widget_empty(t, "no hosts or checks reporting"))
            .child(widget_footer_link(t, "open monitoring", Route::Monitoring));
    }

    rows.child(widget_footer_link(t, "open monitoring", Route::Monitoring))
}

fn body_news(t: &Theme, widget: &WidgetItem, state: Option<&AppState>) -> El {
    let limit = cfg_usize(widget, "limit", 4);
    let mut list = col().w_full().gap(theme::SPACE_XS);
    let mut count = 0;

    if let Some(s) = state {
        for article in s.news_articles.iter().take(limit) {
            count += 1;
            list = list.child(
                col()
                    .w_full()
                    .px(8.0)
                    .py(6.0)
                    .gap(2.0)
                    .radius(theme::RADIUS_SM)
                    .hover_fill(t.surface_hover)
                    .child(
                        text(article.title.to_ascii_lowercase())
                            .font(theme::FONT_LABEL)
                            .color(if article.read { t.text_muted } else { t.text }),
                    )
                    .child(
                        text(format!(
                            "{} · {}",
                            article.feed_title.to_ascii_lowercase(),
                            article.published_at.to_ascii_lowercase()
                        ))
                        .font(theme::FONT_CAPTION)
                        .color(t.text_subtle),
                    ),
            );
        }
    }

    if count == 0 {
        if let Some(items) = widget.config.get("items").and_then(|v| v.as_array()) {
            for item in items.iter().take(limit) {
                let title = item
                    .get("title")
                    .and_then(|v| v.as_str())
                    .unwrap_or("headline")
                    .to_ascii_lowercase();
                let source = item
                    .get("source")
                    .and_then(|v| v.as_str())
                    .unwrap_or("feed")
                    .to_ascii_lowercase();
                count += 1;
                list = list.child(
                    col()
                        .w_full()
                        .px(8.0)
                        .py(6.0)
                        .gap(2.0)
                        .radius(theme::RADIUS_SM)
                        .child(text(title).font(theme::FONT_LABEL).color(t.text))
                        .child(text(source).font(theme::FONT_CAPTION).color(t.text_subtle)),
                );
            }
        }
    }

    if count == 0 {
        return col()
            .w_full()
            .gap(theme::SPACE_XS)
            .child(widget_empty(t, "no articles fetched yet"))
            .child(widget_footer_link(t, "open news", Route::News));
    }

    list.child(widget_footer_link(t, "read all news", Route::News))
}

fn body_calendar(t: &Theme, widget: &WidgetItem) -> El {
    let mut list = col().w_full().gap(theme::SPACE_XS);
    let mut count = 0;

    if let Some(events) = widget.config.get("events").and_then(|v| v.as_array()) {
        for ev in events.iter().take(4) {
            let title = ev
                .get("title")
                .and_then(|v| v.as_str())
                .unwrap_or("event")
                .to_ascii_lowercase();
            let time = ev
                .get("time")
                .and_then(|v| v.as_str())
                .unwrap_or("today")
                .to_ascii_lowercase();
            count += 1;
            list = list.child(
                row()
                    .w_full()
                    .px(8.0)
                    .py(6.0)
                    .center_y()
                    .gap(8.0)
                    .radius(theme::RADIUS_SM)
                    .hover_fill(t.surface_hover)
                    .child(ui::status_dot(t.primary, 6.0))
                    .child(text(title).font(theme::FONT_LABEL).color(t.text))
                    .child(spacer())
                    .child(text(time).font(theme::FONT_MONO_SM).color(t.text_muted)),
            );
        }
    }

    if count == 0 {
        return widget_empty(t, "no upcoming events today");
    }

    list
}

fn body_clock(t: &Theme, widget: &WidgetItem) -> El {
    let time_str = cfg_str(widget, "time")
        .unwrap_or("12:00")
        .to_ascii_lowercase();
    let date_str = cfg_str(widget, "date")
        .unwrap_or("local time")
        .to_ascii_lowercase();
    let tz_str = cfg_str(widget, "timezone")
        .unwrap_or("utc")
        .to_ascii_lowercase();

    col()
        .w_full()
        .py(theme::SPACE_SM)
        .gap(theme::SPACE_XS)
        .child(text(time_str).font(theme::FONT_DISPLAY).color(t.text))
        .child(
            row()
                .w_full()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(text(date_str).font(theme::FONT_CAPTION).color(t.text_muted))
                .child(ui::pill(t, tz_str, false)),
        )
}

fn body_weather(t: &Theme, widget: &WidgetItem) -> El {
    let temp = cfg_str(widget, "temp")
        .unwrap_or("21°c")
        .to_ascii_lowercase();
    let condition = cfg_str(widget, "condition")
        .unwrap_or("partly cloudy")
        .to_ascii_lowercase();
    let location = cfg_str(widget, "location")
        .unwrap_or("local")
        .to_ascii_lowercase();
    let range = cfg_str(widget, "range")
        .unwrap_or("h 24° · l 15°")
        .to_ascii_lowercase();

    col()
        .w_full()
        .py(theme::SPACE_XS)
        .gap(theme::SPACE_XS)
        .child(
            row()
                .w_full()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(icons::sun(22.0, t.warn))
                .child(text(temp).font(theme::FONT_DISPLAY).color(t.text)),
        )
        .child(text(condition).font(theme::FONT_BODY).color(t.text_muted))
        .child(
            row()
                .w_full()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(text(location).font(theme::FONT_CAPTION).color(t.text_subtle))
                .child(spacer())
                .child(text(range).font(theme::FONT_MONO_SM).color(t.text_subtle)),
        )
}

fn body_notes(t: &Theme, widget: &WidgetItem) -> El {
    if let Some(body) = cfg_str(widget, "text") {
        return text(body.to_ascii_lowercase())
            .font(theme::FONT_BODY)
            .color(t.text_muted);
    }

    if let Some(items) = widget.config.get("items").and_then(|v| v.as_array()) {
        if !items.is_empty() {
            let mut list = col().w_full().gap(theme::SPACE_XS);
            for item in items.iter().take(4) {
                if let Some(note) = item.as_str() {
                    list = list.child(
                        row()
                            .w_full()
                            .center_y()
                            .gap(6.0)
                            .child(ui::status_dot(t.secondary, 4.0))
                            .child(
                                text(note.to_ascii_lowercase())
                                    .font(theme::FONT_BODY)
                                    .color(t.text_muted),
                            ),
                    );
                }
            }
            return list;
        }
    }

    widget_empty(t, "no notes saved yet")
}

fn body_resources(t: &Theme, _widget: &WidgetItem, state: Option<&AppState>) -> El {
    let mut list = col().w_full().gap(theme::SPACE_XS);
    let mut count = 0;

    if let Some(s) = state {
        for res in s.resources.iter().take(4) {
            count += 1;
            list = list.child(
                row()
                    .w_full()
                    .px(8.0)
                    .py(6.0)
                    .center_y()
                    .gap(8.0)
                    .radius(theme::RADIUS_SM)
                    .hover_fill(t.surface_hover)
                    .child(icons::layers(13.0, t.info))
                    .child(
                        text(res.title.to_ascii_lowercase())
                            .font(theme::FONT_LABEL)
                            .color(t.text),
                    )
                    .child(spacer())
                    .child(ui::pill(t, res.kind.to_ascii_lowercase(), false)),
            );
        }
    }

    if count == 0 {
        return col()
            .w_full()
            .gap(theme::SPACE_XS)
            .child(widget_empty(t, "no resources indexed yet"))
            .child(widget_footer_link(t, "open views", Route::Views));
    }

    list.child(widget_footer_link(t, "browse views", Route::Views))
}

fn body_notifications(t: &Theme, _widget: &WidgetItem, state: Option<&AppState>) -> El {
    let mut list = col().w_full().gap(theme::SPACE_XS);
    let mut count = 0;

    if let Some(s) = state {
        for n in s.notifications.iter().take(4) {
            count += 1;
            let color = match n.severity.to_ascii_lowercase().as_str() {
                "error" | "critical" | "danger" => t.danger,
                "warn" | "warning" => t.warn,
                _ => t.info,
            };
            list = list.child(
                row()
                    .w_full()
                    .px(8.0)
                    .py(6.0)
                    .center_y()
                    .gap(8.0)
                    .radius(theme::RADIUS_SM)
                    .hover_fill(t.surface_hover)
                    .child(ui::status_dot(color, 6.0))
                    .child(
                        col()
                            .grow(1.0)
                            .gap(1.0)
                            .child(
                                text(n.title.to_ascii_lowercase())
                                    .font(theme::FONT_LABEL)
                                    .color(if n.read { t.text_muted } else { t.text }),
                            )
                            .child(
                                text(n.source.to_ascii_lowercase())
                                    .font(theme::FONT_CAPTION)
                                    .color(t.text_subtle),
                            ),
                    ),
            );
        }
    }

    if count == 0 {
        return col()
            .w_full()
            .gap(theme::SPACE_XS)
            .child(widget_empty(t, "all caught up"))
            .child(widget_footer_link(
                t,
                "notifications",
                Route::MonitoringNotifications,
            ));
    }

    list.child(widget_footer_link(
        t,
        "view notifications",
        Route::MonitoringNotifications,
    ))
}

fn body_shortcuts(t: &Theme, widget: &WidgetItem, state: Option<&AppState>) -> El {
    let mut items: Vec<(String, Route)> = Vec::new();

    if let Some(s) = state {
        for sc in s.shortcuts.iter().take(6) {
            items.push((sc.label.to_ascii_lowercase(), Route::Links));
        }
    }

    if items.is_empty() {
        if let Some(arr) = widget.config.get("items").and_then(|v| v.as_array()) {
            for item in arr.iter().take(6) {
                if let Some(label) = item.get("label").and_then(|v| v.as_str()) {
                    let target = match item.get("route").and_then(|v| v.as_str()) {
                        Some("monitoring") => Route::Monitoring,
                        Some("news") => Route::News,
                        Some("views") => Route::Views,
                        Some("settings") => Route::SettingsGeneral,
                        _ => Route::Links,
                    };
                    items.push((label.to_ascii_lowercase(), target));
                }
            }
        }
    }

    if items.is_empty() {
        return widget_empty(t, "no shortcuts configured");
    }

    let mut out = col().w_full().gap(theme::SPACE_XS);
    let mut iter = items.into_iter();
    loop {
        let mut r = row().w_full().gap(theme::SPACE_XS);
        let mut added = 0;
        for _ in 0..2 {
            if let Some((label, target)) = iter.next() {
                added += 1;
                r = r.child(
                    row()
                        .role("button")
                        .focusable(true)
                        .grow(1.0)
                        .h(32.0)
                        .px(10.0)
                        .center_y()
                        .gap(6.0)
                        .radius(theme::RADIUS_SM)
                        .fill(t.surface)
                        .hover_fill(t.surface_hover)
                        .border(1.0, t.border)
                        .on_press(move |s: &mut AppState, tx: &mut rune::Tx| {
                            s.set_route(target.clone(), tx);
                        })
                        .child(icons::sparkles(12.0, t.primary))
                        .child(text(label).font(theme::FONT_LABEL).color(t.text)),
                );
            }
        }
        if added == 0 {
            break;
        }
        out = out.child(r);
    }
    out
}

fn body_generic(t: &Theme, widget: &WidgetItem, accent: Color) -> El {
    let subtitle = cfg_str(widget, "subtitle")
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();
    let value = cfg_str(widget, "value").map(|s| s.to_ascii_lowercase());

    let mut out = col().w_full().gap(theme::SPACE_XS);

    if let Some(val) = value {
        out = out.child(
            row()
                .w_full()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(ui::status_dot(accent, 7.0))
                .child(text(val).font(theme::FONT_TITLE).color(t.text)),
        );
    }

    if !subtitle.is_empty() {
        out = out.child(text(subtitle).font(theme::FONT_BODY).color(t.text_muted));
    }

    if let Some(obj) = widget.config.as_object() {
        let mut shown = 0;
        for (k, v) in obj {
            if matches!(k.as_str(), "subtitle" | "value" | "items" | "events") || shown >= 3 {
                continue;
            }
            let rendered = match v {
                serde_json::Value::String(s) => s.to_ascii_lowercase(),
                serde_json::Value::Number(n) => n.to_string(),
                serde_json::Value::Bool(b) => b.to_string(),
                _ => continue,
            };
            shown += 1;
            out = out.child(
                row()
                    .w_full()
                    .center_y()
                    .child(
                        text(k.to_ascii_lowercase())
                            .font(theme::FONT_CAPTION)
                            .color(t.text_subtle),
                    )
                    .child(spacer())
                    .child(text(rendered).font(theme::FONT_MONO_SM).color(t.text_muted)),
            );
        }
    } else {
        out = out.child(widget_empty(t, "integration ready"));
    }

    out
}

fn status_color(t: &Theme, status: &str) -> Color {
    match status.to_ascii_lowercase().as_str() {
        "up" | "online" | "ok" | "healthy" => t.ok,
        "warn" | "warning" | "degraded" => t.warn,
        "down" | "offline" | "error" | "critical" => t.danger,
        _ => t.text_subtle,
    }
}
