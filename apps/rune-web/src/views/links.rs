//! Links app view (`/links`, `/links/:folder`, `/apps/links`, `/apps/links/:folder`).
//!
//! Frosted-glass split layout with group sidebar, search & pill filters,
//! grid/list toggle, inline add-link drawer, and rich empty states.

use std::cell::Cell;

use rune::{Color, Cx, El, col, el, row, text, text_input};

use crate::icons;
use crate::router::Route;
use crate::state::{AppState, LinkGroup, LinkItem};
use crate::theme::{self, Theme};
use crate::ui;

const FAVORITES_ID: &str = "favorites";

thread_local! {
    static ADD_DRAWER_OPEN: Cell<bool> = const { Cell::new(false) };
    static LIST_MODE: Cell<bool> = const { Cell::new(false) };
}

fn active_folder_and_scope(route: &Route) -> (&str, bool) {
    match route {
        Route::LinksFolder(id) => (id.as_str(), false),
        Route::AppsLinks => ("", true),
        Route::AppsLinksFolder(id) => (id.as_str(), true),
        _ => ("", false),
    }
}

fn route_for_folder(folder_id: &str, apps_scope: bool) -> Route {
    if folder_id.is_empty() {
        if apps_scope {
            Route::AppsLinks
        } else {
            Route::Links
        }
    } else if apps_scope {
        Route::AppsLinksFolder(folder_id.to_string())
    } else {
        Route::LinksFolder(folder_id.to_string())
    }
}

fn extract_host(url: &str) -> String {
    let trimmed = url.trim();
    let without_scheme = trimmed
        .strip_prefix("https://")
        .or_else(|| trimmed.strip_prefix("http://"))
        .unwrap_or(trimmed);
    let host = without_scheme
        .split('/')
        .next()
        .unwrap_or(without_scheme)
        .split('?')
        .next()
        .unwrap_or(without_scheme);
    host.strip_prefix("www.").unwrap_or(host).to_string()
}

fn monogram(title: &str, host: &str) -> String {
    let source = if !title.trim().is_empty() {
        title.trim()
    } else {
        host.trim()
    };
    source
        .chars()
        .find(|c| c.is_alphanumeric())
        .map(|c| c.to_lowercase().to_string())
        .unwrap_or_else(|| "?".to_string())
}

fn accent_for_seed(t: &Theme, seed: &str) -> Color {
    let hash: usize = seed.bytes().fold(0usize, |acc, b| acc.wrapping_add(b as usize));
    match hash % 4 {
        0 => t.primary,
        1 => t.ok,
        2 => t.warn,
        _ => t.info,
    }
}

fn group_count(links: &[LinkItem], group: &LinkGroup) -> usize {
    if group.count > 0 {
        group.count
    } else {
        links.iter().filter(|l| l.group_id == group.id).count()
    }
}

fn matches_query(link: &LinkItem, query: &str) -> bool {
    if query.is_empty() {
        return true;
    }
    let q = query.to_lowercase();
    link.title.to_lowercase().contains(&q)
        || link.url.to_lowercase().contains(&q)
        || link.description.to_lowercase().contains(&q)
        || link.tags.iter().any(|tag| tag.to_lowercase().contains(&q))
}

pub fn view(s: &AppState, _cx: &mut Cx<AppState>) -> El {
    let t = Theme::resolve(s.dark);
    let (active_folder, apps_scope) = active_folder_and_scope(&s.route);
    let drawer_open = ADD_DRAWER_OPEN.with(Cell::get);
    let list_mode = LIST_MODE.with(Cell::get);
    let query = s.search_query.text.trim().to_string();

    let total_count = s.links.len();
    let favorites_count = s.links.iter().filter(|l| l.pinned).count();

    let filtered: Vec<&LinkItem> = s
        .links
        .iter()
        .filter(|l| match active_folder {
            "" => true,
            FAVORITES_ID => l.pinned,
            gid => l.group_id == gid,
        })
        .filter(|l| matches_query(l, &query))
        .collect();

    let active_title = match active_folder {
        "" => "all links".to_string(),
        FAVORITES_ID => "favorites".to_string(),
        gid => s
            .link_groups
            .iter()
            .find(|g| g.id == gid)
            .map(|g| g.name.to_lowercase())
            .unwrap_or_else(|| gid.to_lowercase()),
    };

    let sidebar = build_sidebar(&t, s, active_folder, apps_scope, total_count, favorites_count);

    let mut main = col()
        .key("links-main")
        .grow(1.0)
        .shrink()
        .h_full()
        .min_h(0.0)
        .gap(theme::SPACE_MD)
        .child(build_header(
            &t,
            &active_title,
            filtered.len(),
            total_count,
            list_mode,
            drawer_open,
        ))
        .child(build_search_and_pills(&t, s, active_folder, apps_scope, !query.is_empty()));

    if drawer_open {
        main = main.child(build_add_drawer(&t, s, active_folder));
    }

    let content = if filtered.is_empty() {
        build_empty_state(&t, active_folder, apps_scope, !query.is_empty())
    } else if list_mode {
        build_list_view(&t, &filtered)
    } else {
        build_grid_view(&t, &filtered)
    };

    main = main.child(content);

    row()
        .key("links-view")
        .w_full()
        .h_full()
        .min_h(0.0)
        .gap(theme::SPACE_LG)
        .child(sidebar)
        .child(main)
}

fn build_sidebar(
    t: &Theme,
    s: &AppState,
    active_folder: &str,
    apps_scope: bool,
    total_count: usize,
    favorites_count: usize,
) -> El {
    let mut panel = ui::frosted_panel(t)
        .key("links-sidebar")
        .w(224.0)
        .h_full()
        .min_h(0.0)
        .shrink()
        .gap(theme::SPACE_XS)
        .padding(theme::SPACE_MD)
        .child(
            row()
                .w_full()
                .h(30.0)
                .px(8.0)
                .center_y()
                .justify_between()
                .child(
                    row()
                        .center_y()
                        .gap(6.0)
                        .child(icons::folder(14.0, t.primary))
                        .child(text("groups").font(theme::FONT_HEADING).color(t.text)),
                )
                .child(
                    text(s.link_groups.len().to_string())
                        .font(theme::FONT_MONO_SM)
                        .color(t.text_subtle),
                ),
        )
        .child(sidebar_item(
            t,
            "links-nav-all",
            "all links",
            total_count,
            active_folder.is_empty(),
            icons::link(14.0, if active_folder.is_empty() { t.primary } else { t.text_muted }),
            route_for_folder("", apps_scope),
        ))
        .child(sidebar_item(
            t,
            "links-nav-favorites",
            "favorites",
            favorites_count,
            active_folder == FAVORITES_ID,
            icons::bookmark(
                14.0,
                if active_folder == FAVORITES_ID {
                    t.primary
                } else {
                    t.text_muted
                },
            ),
            route_for_folder(FAVORITES_ID, apps_scope),
        ));

    if !s.link_groups.is_empty() {
        panel = panel.child(el().w_full().h(1.0).fill(t.border));
        for group in &s.link_groups {
            let is_active = active_folder == group.id;
            let count = group_count(&s.links, group);
            let fg = if is_active { t.primary } else { t.text_muted };
            panel = panel.child(sidebar_item(
                t,
                format!("links-nav-{}", group.id),
                group.name.to_lowercase(),
                count,
                is_active,
                icons::folder(14.0, fg),
                route_for_folder(&group.id, apps_scope),
            ));
        }
    }

    panel = panel.child(el().grow(1.0)).child(
        ui::btn_ghost(t, "+ add link")
            .key("links-sidebar-add")
            .w_full()
            .on_press(|_s: &mut AppState| {
                ADD_DRAWER_OPEN.with(|c| c.set(!c.get()));
            }),
    );

    panel
}

fn sidebar_item(
    t: &Theme,
    key: impl Into<String>,
    label: impl Into<String>,
    count: usize,
    active: bool,
    icon: El,
    target: Route,
) -> El {
    let fill = if active {
        t.surface_active
    } else {
        Color::TRANSPARENT
    };
    let fg = if active { t.primary } else { t.text_muted };
    let border = if active {
        t.primary.alpha(0.35)
    } else {
        Color::TRANSPARENT
    };

    row()
        .key(key.into())
        .role("button")
        .focusable(true)
        .w_full()
        .h(34.0)
        .px(10.0)
        .center_y()
        .justify_between()
        .radius(theme::RADIUS_MD)
        .fill(fill)
        .hover_fill(t.surface_hover)
        .border(1.0, border)
        .on_press(move |s: &mut AppState, tx: &mut rune::Tx| {
            s.set_route(target.clone(), tx);
        })
        .child(
            row()
                .center_y()
                .gap(8.0)
                .shrink()
                .child(icon)
                .child(text(label.into()).font(theme::FONT_LABEL).color(fg)),
        )
        .child(
            text(count.to_string())
                .font(theme::FONT_MONO_SM)
                .color(if active { t.primary } else { t.text_subtle }),
        )
}

fn build_header(
    t: &Theme,
    title: &str,
    shown: usize,
    total: usize,
    list_mode: bool,
    drawer_open: bool,
) -> El {
    let count_text = if shown == total {
        format!("{total} links")
    } else {
        format!("{shown} of {total}")
    };

    row()
        .key("links-header")
        .w_full()
        .center_y()
        .justify_between()
        .gap(theme::SPACE_MD)
        .child(
            row()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(ui::section_title(t, title))
                .child(ui::pill(t, count_text, false)),
        )
        .child(
            row()
                .center_y()
                .gap(theme::SPACE_XS)
                .child(
                    el().key("links-mode-grid")
                        .role("button")
                        .focusable(true)
                        .on_press(|_s: &mut AppState| LIST_MODE.with(|c| c.set(false)))
                        .child(ui::pill(t, "grid", !list_mode)),
                )
                .child(
                    el().key("links-mode-list")
                        .role("button")
                        .focusable(true)
                        .on_press(|_s: &mut AppState| LIST_MODE.with(|c| c.set(true)))
                        .child(ui::pill(t, "list", list_mode)),
                )
                .child(
                    ui::btn_primary(t, if drawer_open { "close form" } else { "+ add link" })
                        .key("links-add-toggle")
                        .on_press(|_s: &mut AppState| {
                            ADD_DRAWER_OPEN.with(|c| c.set(!c.get()));
                        }),
                ),
        )
}

fn build_search_and_pills(
    t: &Theme,
    s: &AppState,
    active_folder: &str,
    apps_scope: bool,
    has_query: bool,
) -> El {
    let search_input = text_input(&s.search_query, theme::FONT_BODY)
        .key("links-search-input")
        .label("filter links")
        .placeholder("filter links by title, host, or tag...", t.text_subtle)
        .color(t.text)
        .on_edit(|s: &mut AppState| &mut s.search_query);

    let mut search_bar = row()
        .w_full()
        .center_y()
        .gap(theme::SPACE_SM)
        .child(icons::search(14.0, t.text_subtle))
        .child(search_input.grow(1.0));

    if has_query {
        search_bar = search_bar.child(
            el().key("links-search-clear")
                .role("button")
                .focusable(true)
                .px(6.0)
                .py(2.0)
                .radius(theme::RADIUS_SM)
                .hover_fill(t.surface_hover)
                .on_press(|s: &mut AppState| {
                    s.search_query = rune::TextEdit::new("");
                })
                .child(icons::x(13.0, t.text_muted)),
        );
    }

    let search_box = row()
        .w_full()
        .h(38.0)
        .px(12.0)
        .center_y()
        .radius(theme::RADIUS_MD)
        .fill(t.input_bg)
        .border(1.0, t.input_border)
        .backdrop_blur(theme::BLUR_LITE)
        .child(search_bar);

    let mut pills = row()
        .key("links-group-pills")
        .w_full()
        .flex_wrap()
        .gap(theme::SPACE_XS)
        .child(
            el().key("links-pill-all")
                .role("button")
                .focusable(true)
                .on_press(move |s: &mut AppState, tx: &mut rune::Tx| {
                    s.set_route(route_for_folder("", apps_scope), tx);
                })
                .child(ui::pill(t, "all", active_folder.is_empty())),
        )
        .child(
            el().key("links-pill-favorites")
                .role("button")
                .focusable(true)
                .on_press(move |s: &mut AppState, tx: &mut rune::Tx| {
                    s.set_route(route_for_folder(FAVORITES_ID, apps_scope), tx);
                })
                .child(ui::pill(t, "favorites", active_folder == FAVORITES_ID)),
        );

    for group in &s.link_groups {
        let gid = group.id.clone();
        let active = active_folder == group.id;
        pills = pills.child(
            el().key(format!("links-pill-{}", group.id))
                .role("button")
                .focusable(true)
                .on_press(move |s: &mut AppState, tx: &mut rune::Tx| {
                    s.set_route(route_for_folder(&gid, apps_scope), tx);
                })
                .child(ui::pill(t, group.name.to_lowercase(), active)),
        );
    }

    col()
        .w_full()
        .gap(theme::SPACE_SM)
        .child(search_box)
        .child(pills)
}

fn build_add_drawer(t: &Theme, s: &AppState, active_folder: &str) -> El {
    let target_group = if active_folder == FAVORITES_ID {
        String::new()
    } else {
        active_folder.to_string()
    };
    let pin_new = active_folder == FAVORITES_ID;

    let title_input = text_input(&s.link_title_input, theme::FONT_BODY)
        .key("add-link-title")
        .label("link title")
        .placeholder("title (optional, defaults to host)", t.text_subtle)
        .color(t.text)
        .on_edit(|s: &mut AppState| &mut s.link_title_input);

    let url_input = text_input(&s.link_url_input, theme::FONT_BODY)
        .key("add-link-url")
        .label("link url")
        .placeholder("https://example.local", t.text_subtle)
        .color(t.text)
        .on_edit(|s: &mut AppState| &mut s.link_url_input);

    let desc_input = text_input(&s.link_desc_input, theme::FONT_BODY)
        .key("add-link-desc")
        .label("link description")
        .placeholder("short description (optional)", t.text_subtle)
        .color(t.text)
        .on_edit(|s: &mut AppState| &mut s.link_desc_input);

    ui::frosted_panel(t)
        .key("links-add-drawer")
        .w_full()
        .gap(theme::SPACE_SM)
        .border(1.0, t.primary.alpha(0.38))
        .child(
            row()
                .w_full()
                .center_y()
                .justify_between()
                .child(
                    row()
                        .center_y()
                        .gap(6.0)
                        .child(icons::plus(14.0, t.primary))
                        .child(text("add link").font(theme::FONT_HEADING).color(t.text)),
                )
                .child(
                    el().key("links-add-drawer-close")
                        .role("button")
                        .focusable(true)
                        .px(6.0)
                        .py(4.0)
                        .radius(theme::RADIUS_SM)
                        .hover_fill(t.surface_hover)
                        .on_press(|_s: &mut AppState| {
                            ADD_DRAWER_OPEN.with(|c| c.set(false));
                        })
                        .child(icons::x(14.0, t.text_muted)),
                ),
        )
        .child(
            row()
                .w_full()
                .gap(theme::SPACE_SM)
                .child(ui::input_box(t, title_input).grow(1.0))
                .child(ui::input_box(t, url_input).grow(1.5)),
        )
        .child(ui::input_box(t, desc_input))
        .child(
            row()
                .w_full()
                .justify_end()
                .gap(theme::SPACE_SM)
                .child(
                    ui::btn_ghost(t, "cancel")
                        .key("add-link-cancel")
                        .on_press(|_s: &mut AppState| {
                            ADD_DRAWER_OPEN.with(|c| c.set(false));
                        }),
                )
                .child(
                    ui::btn_primary(t, "save link")
                        .key("add-link-save")
                        .on_press(move |s: &mut AppState| {
                            let raw_url = s.link_url_input.text.trim().to_string();
                            if raw_url.is_empty() {
                                s.show_toast("enter a valid url", true);
                                return;
                            }
                            let url = if raw_url.contains("://") {
                                raw_url
                            } else {
                                format!("https://{raw_url}")
                            };
                            let host = extract_host(&url);
                            let raw_title = s.link_title_input.text.trim().to_string();
                            let title = if raw_title.is_empty() {
                                host.clone()
                            } else {
                                raw_title
                            };
                            let desc = s.link_desc_input.text.trim().to_string();
                            let id = format!("local-{}", s.links.len() + 1);
                            s.links.push(LinkItem {
                                id,
                                title: title.clone(),
                                url,
                                description: desc,
                                icon: String::new(),
                                group_id: target_group.clone(),
                                tags: Vec::new(),
                                pinned: pin_new,
                            });
                            s.link_title_input = rune::TextEdit::new("");
                            s.link_url_input = rune::TextEdit::new("");
                            s.link_desc_input = rune::TextEdit::new("");
                            ADD_DRAWER_OPEN.with(|c| c.set(false));
                            s.show_toast(format!("saved link {title}"), false);
                        }),
                ),
        )
}

fn build_grid_view(t: &Theme, links: &[&LinkItem]) -> El {
    let mut grid = row()
        .key("links-grid")
        .w_full()
        .flex_wrap()
        .gap(theme::SPACE_MD);

    for item in links {
        grid = grid.child(build_link_card(t, item));
    }
    grid
}

fn build_link_card(t: &Theme, item: &LinkItem) -> El {
    let host = extract_host(&item.url);
    let accent = accent_for_seed(t, &host);
    let badge_label = monogram(&item.title, &host);
    let pin_id = item.id.clone();
    let open_url = item.url.clone();

    let mut card = ui::frosted_card(t)
        .key(format!("link-card-{}", item.id))
        .role("button")
        .focusable(true)
        .w(268.0)
        .min_w(220.0)
        .max_w(380.0)
        .grow(1.0)
        .gap(theme::SPACE_SM)
        .on_press(move |s: &mut AppState| {
            s.show_toast(format!("link: {open_url}"), false);
        })
        .child(
            row()
                .w_full()
                .center_y()
                .justify_between()
                .gap(theme::SPACE_SM)
                .child(
                    row()
                        .center_y()
                        .gap(theme::SPACE_SM)
                        .grow(1.0)
                        .shrink()
                        .child(
                            el().size(36.0, 36.0)
                                .center()
                                .radius(theme::RADIUS_MD)
                                .fill(accent.alpha(0.16))
                                .border(1.0, accent.alpha(0.32))
                                .shrink()
                                .child(
                                    text(badge_label)
                                        .font(theme::FONT_HEADING)
                                        .color(accent),
                                ),
                        )
                        .child(
                            col()
                                .grow(1.0)
                                .shrink()
                                .gap(2.0)
                                .child(
                                    text(item.title.clone())
                                        .font(theme::FONT_HEADING)
                                        .color(t.text)
                                        .max_lines(1),
                                )
                                .child(
                                    text(host)
                                        .font(theme::FONT_MONO_SM)
                                        .color(t.text_muted)
                                        .max_lines(1),
                                ),
                        ),
                )
                .child(
                    el().key(format!("link-pin-{}", item.id))
                        .role("button")
                        .focusable(true)
                        .size(28.0, 28.0)
                        .center()
                        .radius(theme::RADIUS_SM)
                        .hover_fill(t.surface_hover)
                        .on_press(move |s: &mut AppState| {
                            if let Some(link) = s.links.iter_mut().find(|l| l.id == pin_id) {
                                link.pinned = !link.pinned;
                            }
                        })
                        .child(icons::bookmark(
                            14.0,
                            if item.pinned { t.warn } else { t.text_subtle },
                        )),
                ),
        );

    if !item.description.trim().is_empty() {
        card = card.child(
            text(item.description.clone())
                .font(theme::FONT_BODY)
                .color(t.text_muted)
                .max_lines(2),
        );
    }

    let mut footer = row()
        .w_full()
        .center_y()
        .justify_between()
        .gap(theme::SPACE_XS);

    let mut tags_row = row().flex_wrap().gap(4.0).grow(1.0).shrink();
    for tag in item.tags.iter().take(3) {
        tags_row = tags_row.child(ui::pill(t, tag.to_lowercase(), false));
    }
    if item.tags.len() > 3 {
        tags_row = tags_row.child(ui::pill(t, format!("+{}", item.tags.len() - 3), false));
    }
    if item.pinned && item.tags.is_empty() {
        tags_row = tags_row.child(ui::pill(t, "favorite", true));
    }

    footer = footer
        .child(tags_row)
        .child(icons::external_link(13.0, t.text_subtle));

    card.child(footer)
}

fn build_list_view(t: &Theme, links: &[&LinkItem]) -> El {
    let mut list = ui::frosted_panel(t)
        .key("links-list")
        .w_full()
        .padding(0.0)
        .gap(0.0);

    for (idx, item) in links.iter().enumerate() {
        let host = extract_host(&item.url);
        let accent = accent_for_seed(t, &host);
        let badge_label = monogram(&item.title, &host);
        let pin_id = item.id.clone();
        let open_url = item.url.clone();

        let mut r = row()
            .key(format!("link-row-{}", item.id))
            .role("button")
            .focusable(true)
            .w_full()
            .px(theme::SPACE_MD)
            .py(10.0)
            .center_y()
            .justify_between()
            .gap(theme::SPACE_MD)
            .hover_fill(t.surface_hover)
            .on_press(move |s: &mut AppState| {
                s.show_toast(format!("link: {open_url}"), false);
            });

        if idx > 0 {
            r = r.border_sides([1.0, 0.0, 0.0, 0.0], t.border);
        }

        let mut tags_row = row().center_y().gap(4.0).shrink();
        for tag in item.tags.iter().take(2) {
            tags_row = tags_row.child(ui::pill(t, tag.to_lowercase(), false));
        }

        r = r
            .child(
                row()
                    .center_y()
                    .gap(theme::SPACE_SM)
                    .grow(1.0)
                    .shrink()
                    .child(
                        el().size(30.0, 30.0)
                            .center()
                            .radius(theme::RADIUS_SM)
                            .fill(accent.alpha(0.16))
                            .border(1.0, accent.alpha(0.32))
                            .shrink()
                            .child(text(badge_label).font(theme::FONT_LABEL).color(accent)),
                    )
                    .child(
                        col()
                            .grow(1.0)
                            .shrink()
                            .gap(1.0)
                            .child(
                                text(item.title.clone())
                                    .font(theme::FONT_LABEL)
                                    .color(t.text)
                                    .max_lines(1),
                            )
                            .child(
                                text(if item.description.is_empty() {
                                    host.clone()
                                } else {
                                    format!("{host} · {}", item.description)
                                })
                                .font(theme::FONT_CAPTION)
                                .color(t.text_muted)
                                .max_lines(1),
                            ),
                    ),
            )
            .child(tags_row)
            .child(
                row()
                    .center_y()
                    .gap(6.0)
                    .shrink()
                    .child(
                        el().key(format!("link-row-pin-{}", item.id))
                            .role("button")
                            .focusable(true)
                            .size(26.0, 26.0)
                            .center()
                            .radius(theme::RADIUS_SM)
                            .hover_fill(t.surface_hover)
                            .on_press(move |s: &mut AppState| {
                                if let Some(link) = s.links.iter_mut().find(|l| l.id == pin_id) {
                                    link.pinned = !link.pinned;
                                }
                            })
                            .child(icons::bookmark(
                                13.0,
                                if item.pinned { t.warn } else { t.text_subtle },
                            )),
                    )
                    .child(icons::external_link(13.0, t.text_subtle)),
            );

        list = list.child(r);
    }

    list
}

fn build_empty_state(t: &Theme, active_folder: &str, apps_scope: bool, has_query: bool) -> El {
    let (title, subtitle) = if has_query {
        (
            "no matching links",
            "try clearing the search filter or switching groups",
        )
    } else if active_folder == FAVORITES_ID {
        (
            "no favorites yet",
            "bookmark any link card to pin it here for quick access",
        )
    } else if !active_folder.is_empty() {
        (
            "this group is empty",
            "add a new link to populate this group",
        )
    } else {
        (
            "no links saved yet",
            "add your first bookmark or connect an integration to get started",
        )
    };

    let mut actions = row().center_y().gap(theme::SPACE_SM);
    if has_query {
        actions = actions.child(
            ui::btn_ghost(t, "clear filter")
                .key("links-empty-clear")
                .on_press(|s: &mut AppState| {
                    s.search_query = rune::TextEdit::new("");
                }),
        );
    } else if !active_folder.is_empty() {
        actions = actions.child(
            ui::btn_ghost(t, "view all links")
                .key("links-empty-all")
                .on_press(move |s: &mut AppState, tx: &mut rune::Tx| {
                    s.set_route(route_for_folder("", apps_scope), tx);
                }),
        );
    }
    actions = actions.child(
        ui::btn_primary(t, "+ add link")
            .key("links-empty-add")
            .on_press(|_s: &mut AppState| {
                ADD_DRAWER_OPEN.with(|c| c.set(true));
            }),
    );

    ui::empty_state(t, title, subtitle)
        .key("links-empty-state")
        .gap(theme::SPACE_MD)
        .child(actions)
}
