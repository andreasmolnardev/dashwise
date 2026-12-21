//! Saved Views app (`/apps/views`).
//!
//! Displays saved view selectors from `s.views`, resource type filter pills,
//! and a frosted-glass resource table/list over `s.resources`.

use std::cell::RefCell;
use std::collections::BTreeMap;

use rune::{Color, Cx, El, col, el, row, text, text_input};

use crate::icons;
use crate::state::{AppState, ResourceItem, SavedView};
use crate::theme::{self, Theme};
use crate::ui;

thread_local! {
    static SELECTED_VIEW_ID: RefCell<String> = const { RefCell::new(String::new()) };
    static SELECTED_TYPE: RefCell<String> = const { RefCell::new(String::new()) };
}

fn status_color(t: &Theme, item: &ResourceItem) -> Color {
    let raw = item
        .data
        .get("status")
        .or_else(|| item.data.get("state"))
        .or_else(|| item.data.get("health"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_lowercase();

    match raw.as_str() {
        "ok" | "up" | "online" | "healthy" | "running" | "active" => t.ok,
        "warn" | "warning" | "degraded" | "paused" | "pending" => t.warn,
        "down" | "error" | "offline" | "failed" | "critical" | "stopped" => t.danger,
        _ => t.info,
    }
}

fn metadata_tags(item: &ResourceItem) -> Vec<String> {
    let mut tags = Vec::new();
    if let Some(arr) = item.data.get("tags").and_then(|v| v.as_array()) {
        for v in arr.iter().take(2) {
            if let Some(s) = v.as_str() {
                if !s.trim().is_empty() {
                    tags.push(s.to_lowercase());
                }
            }
        }
    }
    if tags.is_empty() {
        if let Some(obj) = item.data.as_object() {
            for (k, v) in obj.iter() {
                if matches!(k.as_str(), "status" | "state" | "health" | "tags") {
                    continue;
                }
                if let Some(s) = v.as_str() {
                    if !s.trim().is_empty() && s.len() <= 20 {
                        tags.push(format!("{}: {}", k.to_lowercase(), s.to_lowercase()));
                        if tags.len() >= 2 {
                            break;
                        }
                    }
                } else if let Some(n) = v.as_i64() {
                    tags.push(format!("{}: {n}", k.to_lowercase()));
                    if tags.len() >= 2 {
                        break;
                    }
                }
            }
        }
    }
    tags
}

fn matches_query(item: &ResourceItem, query: &str) -> bool {
    if query.is_empty() {
        return true;
    }
    let q = query.to_lowercase();
    item.title.to_lowercase().contains(&q)
        || item.subtitle.to_lowercase().contains(&q)
        || item.kind.to_lowercase().contains(&q)
        || item.source.to_lowercase().contains(&q)
        || item.url.to_lowercase().contains(&q)
}

pub fn view(s: &AppState, _cx: &mut Cx<AppState>) -> El {
    let t = Theme::resolve(s.dark);
    let selected_view_id = SELECTED_VIEW_ID.with(|c| c.borrow().clone());
    let selected_type = SELECTED_TYPE.with(|c| c.borrow().clone());
    let query = s.search_query.text.trim().to_string();

    let active_view: Option<&SavedView> = if selected_view_id.is_empty() {
        None
    } else {
        s.views.iter().find(|v| v.id == selected_view_id)
    };

    // Collect distinct resource types and counts.
    let mut type_counts: BTreeMap<String, usize> = BTreeMap::new();
    for item in &s.resources {
        let k = if item.kind.trim().is_empty() {
            "other".to_string()
        } else {
            item.kind.to_lowercase()
        };
        *type_counts.entry(k).or_insert(0) += 1;
    }

    let effective_type = if !selected_type.is_empty() {
        selected_type.as_str()
    } else if let Some(v) = active_view {
        v.resource_type.trim()
    } else {
        ""
    };

    let filtered: Vec<&ResourceItem> = s
        .resources
        .iter()
        .filter(|item| {
            if effective_type.is_empty() {
                true
            } else {
                let kind = if item.kind.trim().is_empty() {
                    "other"
                } else {
                    item.kind.as_str()
                };
                kind.eq_ignore_ascii_case(effective_type)
            }
        })
        .filter(|item| matches_query(item, &query))
        .collect();

    let has_filters = !selected_view_id.is_empty() || !selected_type.is_empty() || !query.is_empty();

    col()
        .key("views-app")
        .w_full()
        .h_full()
        .min_h(0.0)
        .gap(theme::SPACE_MD)
        .child(build_header(&t, s, active_view, filtered.len(), has_filters))
        .child(build_views_strip(&t, &s.views, &selected_view_id, s.resources.len()))
        .child(build_type_pills(&t, &type_counts, effective_type, s.resources.len()))
        .child(if filtered.is_empty() {
            build_empty_state(&t, has_filters, active_view)
        } else {
            build_resource_table(&t, &filtered)
        })
}

fn build_header(
    t: &Theme,
    s: &AppState,
    active_view: Option<&SavedView>,
    shown: usize,
    has_filters: bool,
) -> El {
    let title = active_view
        .map(|v| v.name.to_lowercase())
        .unwrap_or_else(|| "views".to_string());
    let subtitle = active_view
        .filter(|v| !v.description.trim().is_empty())
        .map(|v| v.description.clone())
        .unwrap_or_else(|| "saved resource queries across integrations".to_string());

    let search_input = text_input(&s.search_query, theme::FONT_BODY)
        .key("views-search-input")
        .label("search resources")
        .placeholder("filter resources...", t.text_subtle)
        .color(t.text)
        .on_edit(|s: &mut AppState| &mut s.search_query);

    let search_box = row()
        .w(260.0)
        .h(34.0)
        .px(10.0)
        .center_y()
        .gap(6.0)
        .radius(theme::RADIUS_MD)
        .fill(t.input_bg)
        .border(1.0, t.input_border)
        .backdrop_blur(theme::BLUR_LITE)
        .child(icons::search(13.0, t.text_subtle))
        .child(search_input.grow(1.0));

    let mut actions = row().center_y().gap(theme::SPACE_XS).child(search_box);

    if has_filters {
        actions = actions.child(
            ui::btn_ghost(t, "reset")
                .key("views-reset-filters")
                .on_press(|s: &mut AppState| {
                    SELECTED_VIEW_ID.with(|c| c.borrow_mut().clear());
                    SELECTED_TYPE.with(|c| c.borrow_mut().clear());
                    s.search_query = rune::TextEdit::new("");
                }),
        );
    }

    actions = actions.child(
        ui::btn_ghost(t, "refresh")
            .key("views-refresh")
            .on_press(|s: &mut AppState| {
                s.show_toast("resources synced", false);
            }),
    );

    row()
        .key("views-header")
        .w_full()
        .center_y()
        .justify_between()
        .gap(theme::SPACE_MD)
        .child(
            col()
                .gap(2.0)
                .child(
                    row()
                        .center_y()
                        .gap(theme::SPACE_SM)
                        .child(icons::layers(16.0, t.primary))
                        .child(ui::section_title(t, title))
                        .child(ui::pill(t, format!("{shown} items"), false)),
                )
                .child(
                    text(subtitle)
                        .font(theme::FONT_CAPTION)
                        .color(t.text_muted),
                ),
        )
        .child(actions)
}

fn build_views_strip(
    t: &Theme,
    views: &[SavedView],
    selected_view_id: &str,
    total_resources: usize,
) -> El {
    let all_active = selected_view_id.is_empty();
    let mut strip = row()
        .key("views-selector-strip")
        .w_full()
        .flex_wrap()
        .gap(theme::SPACE_SM)
        .child(view_chip(
            t,
            "views-chip-all",
            "all resources",
            "all",
            total_resources,
            all_active,
            String::new(),
        ));

    for v in views {
        let active = selected_view_id == v.id;
        let kind_label = if v.resource_type.trim().is_empty() {
            "mixed".to_string()
        } else {
            v.resource_type.to_lowercase()
        };
        strip = strip.child(view_chip(
            t,
            format!("views-chip-{}", v.id),
            v.name.to_lowercase(),
            &kind_label,
            v.count,
            active,
            v.id.clone(),
        ));
    }

    strip
}

fn view_chip(
    t: &Theme,
    key: impl Into<String>,
    label: impl Into<String>,
    kind_label: &str,
    count: usize,
    active: bool,
    view_id: String,
) -> El {
    let fill = if active { t.surface_active } else { t.surface };
    let border = if active {
        t.primary.alpha(0.55)
    } else {
        t.border
    };
    let fg = if active { t.primary } else { t.text };

    row()
        .key(key.into())
        .role("button")
        .focusable(true)
        .h(40.0)
        .px(12.0)
        .center_y()
        .gap(8.0)
        .radius(theme::RADIUS_MD)
        .fill(fill)
        .hover_fill(t.surface_hover)
        .border(1.0, border)
        .backdrop_blur(theme::BLUR_LITE)
        .on_press(move |_s: &mut AppState| {
            SELECTED_VIEW_ID.with(|c| *c.borrow_mut() = view_id.clone());
            SELECTED_TYPE.with(|c| c.borrow_mut().clear());
        })
        .child(text(label.into()).font(theme::FONT_LABEL).color(fg))
        .child(
            text(kind_label.to_string())
                .font(theme::FONT_MONO_SM)
                .color(t.text_subtle),
        )
        .child(
            text(count.to_string())
                .font(theme::FONT_MONO_SM)
                .color(if active { t.primary } else { t.text_muted }),
        )
}

fn build_type_pills(
    t: &Theme,
    type_counts: &BTreeMap<String, usize>,
    effective_type: &str,
    total_resources: usize,
) -> El {
    if type_counts.is_empty() {
        return el().h(0.0);
    }

    let mut pills = row()
        .key("views-type-pills")
        .w_full()
        .flex_wrap()
        .gap(theme::SPACE_XS)
        .child(
            el().key("views-type-all")
                .role("button")
                .focusable(true)
                .on_press(|_s: &mut AppState| {
                    SELECTED_TYPE.with(|c| c.borrow_mut().clear());
                })
                .child(ui::pill(
                    t,
                    format!("all ({total_resources})"),
                    effective_type.is_empty(),
                )),
        );

    for (kind, count) in type_counts {
        let kind_owned = kind.clone();
        let active = effective_type.eq_ignore_ascii_case(kind);
        pills = pills.child(
            el().key(format!("views-type-{kind}"))
                .role("button")
                .focusable(true)
                .on_press(move |_s: &mut AppState| {
                    SELECTED_TYPE.with(|c| *c.borrow_mut() = kind_owned.clone());
                })
                .child(ui::pill(t, format!("{kind} ({count})"), active)),
        );
    }

    pills
}

fn build_resource_table(t: &Theme, items: &[&ResourceItem]) -> El {
    let header = row()
        .w_full()
        .px(theme::SPACE_MD)
        .py(10.0)
        .center_y()
        .gap(theme::SPACE_MD)
        .border_sides([0.0, 0.0, 1.0, 0.0], t.border)
        .child(
            text("resource")
                .font(theme::FONT_LABEL)
                .color(t.text_muted)
                .grow(2.2),
        )
        .child(
            text("type")
                .font(theme::FONT_LABEL)
                .color(t.text_muted)
                .w(110.0),
        )
        .child(
            text("source")
                .font(theme::FONT_LABEL)
                .color(t.text_muted)
                .w(120.0),
        )
        .child(
            text("metadata")
                .font(theme::FONT_LABEL)
                .color(t.text_muted)
                .w(180.0),
        )
        .child(
            text("updated")
                .font(theme::FONT_LABEL)
                .color(t.text_muted)
                .w(110.0),
        );

    let mut table = ui::frosted_panel(t)
        .key("views-resource-table")
        .w_full()
        .padding(0.0)
        .gap(0.0)
        .child(header);

    for (idx, item) in items.iter().enumerate() {
        let dot_color = status_color(t, item);
        let tags = metadata_tags(item);
        let kind_label = if item.kind.trim().is_empty() {
            "other".to_string()
        } else {
            item.kind.to_lowercase()
        };
        let source_label = if item.source.trim().is_empty() {
            "dashwise".to_string()
        } else {
            item.source.to_lowercase()
        };
        let updated_label = if item.updated_at.trim().is_empty() {
            "—".to_string()
        } else {
            item.updated_at.clone()
        };
        let open_url = item.url.clone();

        let mut tags_row = row().w(180.0).flex_wrap().gap(4.0).shrink();
        for tag in tags {
            tags_row = tags_row.child(ui::pill(t, tag, false));
        }

        let mut r = row()
            .key(format!("resource-row-{}", item.id))
            .role("button")
            .focusable(true)
            .w_full()
            .px(theme::SPACE_MD)
            .py(11.0)
            .center_y()
            .gap(theme::SPACE_MD)
            .hover_fill(t.surface_hover)
            .on_press(move |s: &mut AppState| {
                if !open_url.is_empty() {
                    s.show_toast(format!("resource: {open_url}"), false);
                }
            })
            .child(
                row()
                    .grow(2.2)
                    .shrink()
                    .center_y()
                    .gap(theme::SPACE_SM)
                    .child(ui::status_dot(dot_color, 8.0))
                    .child(
                        col()
                            .grow(1.0)
                            .shrink()
                            .gap(2.0)
                            .child(
                                text(item.title.clone())
                                    .font(theme::FONT_LABEL)
                                    .color(t.text)
                                    .max_lines(1),
                            )
                            .child(
                                text(if item.subtitle.trim().is_empty() {
                                    item.url.clone()
                                } else {
                                    item.subtitle.clone()
                                })
                                .font(theme::FONT_CAPTION)
                                .color(t.text_muted)
                                .max_lines(1),
                            ),
                    ),
            )
            .child(
                row()
                    .w(110.0)
                    .shrink()
                    .child(ui::pill(t, kind_label, false)),
            )
            .child(
                text(source_label)
                    .font(theme::FONT_MONO_SM)
                    .color(t.text_muted)
                    .w(120.0)
                    .max_lines(1),
            )
            .child(tags_row)
            .child(
                text(updated_label)
                    .font(theme::FONT_MONO_SM)
                    .color(t.text_subtle)
                    .w(110.0)
                    .max_lines(1),
            );

        if idx > 0 {
            r = r.border_sides([1.0, 0.0, 0.0, 0.0], t.border);
        }

        table = table.child(r);
    }

    table
}

fn build_empty_state(t: &Theme, has_filters: bool, active_view: Option<&SavedView>) -> El {
    let (title, subtitle) = if has_filters {
        (
            "no matching resources",
            "adjust your search query, view selection, or type filter",
        )
    } else if active_view.is_some() {
        (
            "this saved view is empty",
            "no resources currently match this saved view query",
        )
    } else {
        (
            "no resources loaded",
            "saved views query /api/v1/resources once integrations are connected",
        )
    };

    let mut state = ui::empty_state(t, title, subtitle)
        .key("views-empty-state")
        .gap(theme::SPACE_MD);

    if has_filters {
        state = state.child(
            ui::btn_ghost(t, "reset filters")
                .key("views-empty-reset")
                .on_press(|s: &mut AppState| {
                    SELECTED_VIEW_ID.with(|c| c.borrow_mut().clear());
                    SELECTED_TYPE.with(|c| c.borrow_mut().clear());
                    s.search_query = rune::TextEdit::new("");
                }),
        );
    }

    state
}
