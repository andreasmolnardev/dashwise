use std::cell::Cell;

use rune::{Color, Cx, El, ScrollSpec, col, el, row, spacer, text};

use crate::icons;
use crate::state::{AppState, NotificationItem};
use crate::theme::{self, Theme};
use crate::ui;

thread_local! {
    static UNREAD_ONLY: Cell<bool> = const { Cell::new(false) };
}

fn format_timestamp(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    if let Some((date, rest)) = trimmed.split_once('T') {
        let time: String = rest.chars().take(5).collect();
        if time.len() == 5 && time.contains(':') {
            return format!("{date} · {time}");
        }
        return date.to_string();
    }
    trimmed.chars().take(19).collect()
}

fn severity_style(t: &Theme, severity: &str) -> (String, Color) {
    let normalized = severity.trim().to_lowercase();
    match normalized.as_str() {
        "error" | "critical" | "alert" | "down" => (
            if normalized.is_empty() {
                "error".to_string()
            } else {
                normalized
            },
            t.danger,
        ),
        "warn" | "warning" | "degraded" => (normalized, t.warn),
        "ok" | "success" | "resolved" | "up" => (normalized, t.ok),
        "info" | "" => ("info".to_string(), t.info),
        other => (other.to_string(), t.primary),
    }
}

fn severity_pill(label: String, accent: Color) -> El {
    el().h(22.0)
        .px(9.0)
        .center()
        .radius(theme::RADIUS_PILL)
        .fill(accent.alpha(0.16))
        .border(1.0, accent.alpha(0.42))
        .child(text(label).font(theme::FONT_CAPTION).color(accent))
}

fn mark_one_read(s: &mut AppState, id: &str) {
    if let Some(item) = s.notifications.iter_mut().find(|n| n.id == id) {
        if !item.read {
            item.read = true;
            s.unread_notifications = s.unread_notifications.saturating_sub(1);
        }
    }
}

fn mark_all_read(s: &mut AppState) {
    let mut changed = 0usize;
    for item in &mut s.notifications {
        if !item.read {
            item.read = true;
            changed += 1;
        }
    }
    s.unread_notifications = 0;
    if changed > 0 {
        s.show_toast(format!("marked {changed} notifications read"), false);
    } else {
        s.show_toast("all notifications already read", false);
    }
}

fn notification_card(t: &Theme, item: &NotificationItem) -> El {
    let (sev_label, sev_color) = severity_style(t, &item.severity);
    let ts = format_timestamp(&item.created_at);

    let fill = if item.read {
        t.surface
    } else {
        t.surface_elevated
    };
    let border = if item.read {
        t.border
    } else {
        t.border_strong
    };

    let mut top_meta = row().w_full().center_y().gap(theme::SPACE_SM);
    if !item.read {
        top_meta = top_meta.child(ui::status_dot(t.primary, 7.0));
    }
    top_meta = top_meta.child(severity_pill(sev_label, sev_color));

    if !item.source.trim().is_empty() {
        top_meta = top_meta.child(ui::pill(t, item.source.to_lowercase(), false));
    }

    top_meta = top_meta.child(spacer());
    if !ts.is_empty() {
        top_meta = top_meta.child(text(ts).font(theme::FONT_MONO_SM).color(t.text_subtle));
    }

    let title = if item.title.trim().is_empty() {
        "notification".to_string()
    } else {
        item.title.clone()
    };

    let mut card = col()
        .key(format!("notification-{}", item.id))
        .role("button")
        .focusable(true)
        .w_full()
        .radius(theme::RADIUS_MD)
        .fill(fill)
        .hover_fill(t.surface_hover)
        .border(1.0, border)
        .hover_border(t.border_strong)
        .backdrop_blur(theme::BLUR_LITE)
        .padding(theme::SPACE_MD)
        .gap(6.0)
        .child(top_meta)
        .child(
            text(title)
                .font(theme::FONT_HEADING)
                .color(if item.read { t.text_muted } else { t.text })
                .wrap(),
        );

    if !item.message.trim().is_empty() {
        card = card.child(
            text(item.message.trim().to_string())
                .font(theme::FONT_BODY)
                .color(t.text_muted)
                .wrap(),
        );
    }

    let status_footer = row()
        .w_full()
        .center_y()
        .child(spacer())
        .child(if item.read {
            row()
                .center_y()
                .gap(4.0)
                .child(icons::check(11.0, t.text_subtle))
                .child(text("read").font(theme::FONT_CAPTION).color(t.text_subtle))
        } else {
            row().center_y().gap(4.0).child(
                text("click to mark read")
                    .font(theme::FONT_CAPTION)
                    .color(t.primary),
            )
        });

    card.child(status_footer)
}

pub fn view(s: &AppState, _cx: &mut Cx<AppState>) -> El {
    let t = Theme::resolve(s.dark);
    let unread_only = UNREAD_ONLY.with(|c| c.get());
    let total_count = s.notifications.len();
    let unread_count = s.unread_notifications;

    let visible: Vec<&NotificationItem> = s
        .notifications
        .iter()
        .filter(|n| !unread_only || !n.read)
        .collect();

    let all_filter = row()
        .key("notifications-filter-all")
        .role("button")
        .focusable(true)
        .on_press(|_s: &mut AppState| {
            UNREAD_ONLY.with(|c| c.set(false));
        })
        .child(ui::pill(
            &t,
            format!("all · {total_count}"),
            !unread_only,
        ));

    let unread_filter = row()
        .key("notifications-filter-unread")
        .role("button")
        .focusable(true)
        .on_press(|_s: &mut AppState| {
            UNREAD_ONLY.with(|c| c.set(true));
        })
        .child(ui::pill(
            &t,
            format!("unread · {unread_count}"),
            unread_only,
        ));

    let mark_all_btn = ui::btn_ghost(&t, "mark all read")
        .key("notifications-mark-all-read")
        .h(32.0)
        .px(12.0)
        .gap(6.0)
        .border(
            1.0,
            if unread_count > 0 {
                t.primary.alpha(0.45)
            } else {
                t.border
            },
        )
        .on_press(|s: &mut AppState| {
            mark_all_read(s);
        });

    let header = row()
        .key("notifications-header")
        .w_full()
        .center_y()
        .gap(theme::SPACE_SM)
        .child(icons::bell(18.0, t.primary))
        .child(text("notifications").font(theme::FONT_TITLE).color(t.text))
        .child(ui::pill(
            &t,
            format!("{unread_count} unread"),
            unread_count > 0,
        ))
        .child(spacer())
        .child(all_filter)
        .child(unread_filter)
        .child(mark_all_btn);

    let mut list = col()
        .key("notifications-list")
        .w_full()
        .grow(1.0)
        .min_h(0.0)
        .scroll(ScrollSpec::default())
        .gap(theme::SPACE_SM);

    if visible.is_empty() {
        let (title, subtitle) = if unread_only {
            ("all caught up", "no unread notifications right now")
        } else {
            (
                "no notifications",
                "alerts and system updates will appear here",
            )
        };
        list = list.child(ui::empty_state(&t, title, subtitle));
    } else {
        for item in visible {
            let id = item.id.clone();
            let card = notification_card(&t, item).on_press(move |s: &mut AppState| {
                mark_one_read(s, &id);
            });
            list = list.child(card);
        }
    }

    col()
        .key("notifications-view")
        .w_full()
        .h_full()
        .min_h(0.0)
        .gap(theme::SPACE_MD)
        .child(header)
        .child(list)
}
