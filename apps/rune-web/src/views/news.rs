use std::cell::RefCell;

use rune::{Cx, El, ScrollSpec, Tx, col, el, hairline, row, spacer, text};

use crate::icons;
use crate::router::Route;
use crate::state::{AppState, NewsArticle, NewsFeed};
use crate::theme::{self, Theme};
use crate::ui;

#[derive(Default)]
struct NewsLocalState {
    selected_article_id: Option<String>,
    saved_mode: bool,
}

thread_local! {
    static LOCAL: RefCell<NewsLocalState> = RefCell::new(NewsLocalState::default());
}

fn active_feed_filter(route: &Route) -> (Option<String>, bool) {
    match route {
        Route::NewsFeed(id) if id == "saved" => (None, true),
        Route::NewsFeed(id) => (Some(id.clone()), false),
        _ => {
            let saved = LOCAL.with(|st| st.borrow().saved_mode);
            (None, saved)
        }
    }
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

fn extract_host(url: &str) -> String {
    let trimmed = url.trim();
    let after_scheme = trimmed
        .find("://")
        .map(|i| &trimmed[i + 3..])
        .unwrap_or(trimmed);
    let host = after_scheme
        .split('/')
        .next()
        .unwrap_or(after_scheme)
        .trim_start_matches("www.");
    if host.is_empty() {
        "source".to_string()
    } else {
        host.to_string()
    }
}

fn collect_saved_articles(s: &AppState) -> Vec<NewsArticle> {
    let mut out: Vec<NewsArticle> = s.saved_articles.clone();
    for article in &s.news_articles {
        if article.saved && !out.iter().any(|existing| existing.id == article.id) {
            out.push(article.clone());
        }
    }
    out
}

fn filtered_articles(s: &AppState, feed_id: Option<&str>, saved_mode: bool) -> Vec<NewsArticle> {
    if saved_mode {
        return collect_saved_articles(s);
    }
    match feed_id {
        Some(fid) => s
            .news_articles
            .iter()
            .filter(|a| a.feed_id == fid)
            .cloned()
            .collect(),
        None => s.news_articles.clone(),
    }
}

fn total_unread_count(s: &AppState) -> usize {
    let feed_sum: usize = s.news_feeds.iter().map(|f| f.unread_count).sum();
    if feed_sum > 0 {
        feed_sum
    } else {
        s.news_articles.iter().filter(|a| !a.read).count()
    }
}

fn adjust_feed_unread(feeds: &mut [NewsFeed], feed_id: &str, delta: isize) {
    if let Some(feed) = feeds.iter_mut().find(|f| f.id == feed_id) {
        if delta < 0 {
            feed.unread_count = feed.unread_count.saturating_sub(delta.unsigned_abs());
        } else {
            feed.unread_count = feed.unread_count.saturating_add(delta as usize);
        }
    }
}

fn mark_article_read(s: &mut AppState, article_id: &str, read: bool) {
    let mut changed_feed: Option<String> = None;
    if let Some(a) = s.news_articles.iter_mut().find(|a| a.id == article_id) {
        if a.read != read {
            a.read = read;
            changed_feed = Some(a.feed_id.clone());
        }
    }
    if let Some(a) = s.saved_articles.iter_mut().find(|a| a.id == article_id) {
        a.read = read;
    }
    if let Some(fid) = changed_feed {
        adjust_feed_unread(&mut s.news_feeds, &fid, if read { -1 } else { 1 });
    }
}

fn toggle_article_saved(s: &mut AppState, article_id: &str) {
    let mut toggled_to: Option<bool> = None;
    let mut snapshot: Option<NewsArticle> = None;

    if let Some(a) = s.news_articles.iter_mut().find(|a| a.id == article_id) {
        a.saved = !a.saved;
        toggled_to = Some(a.saved);
        snapshot = Some(a.clone());
    }

    match toggled_to {
        Some(true) => {
            if let Some(item) = snapshot {
                if !s.saved_articles.iter().any(|x| x.id == item.id) {
                    s.saved_articles.insert(0, item);
                }
            }
            s.show_toast("article saved", false);
        }
        Some(false) => {
            s.saved_articles.retain(|x| x.id != article_id);
            s.show_toast("removed from saved", false);
        }
        None => {
            if let Some(idx) = s.saved_articles.iter().position(|x| x.id == article_id) {
                s.saved_articles.remove(idx);
                s.show_toast("removed from saved", false);
            }
        }
    }
}

fn trigger_refresh(s: &mut AppState) {
    #[cfg(target_arch = "wasm32")]
    {
        if let Some(handle) = s.handle.clone() {
            s.loading = true;
            let feed_filter = match &s.route {
                Route::NewsFeed(id) if id != "saved" => Some(id.clone()),
                _ => None,
            };
            crate::net::spawn_local(async move {
                let feeds_res = crate::api::get_news_feeds().await;
                let articles_res = crate::api::get_news_articles(feed_filter.as_deref()).await;
                handle.update_if(move |state, _| {
                    state.loading = false;
                    let mut had_err = false;
                    match feeds_res {
                        Ok(feeds) => state.news_feeds = feeds,
                        Err(_) => had_err = true,
                    }
                    match articles_res {
                        Ok(articles) => state.news_articles = articles,
                        Err(_) => had_err = true,
                    }
                    if had_err {
                        state.show_toast("failed to refresh news feeds", true);
                    } else {
                        state.show_toast("news feeds refreshed", false);
                    }
                    true
                });
            });
            return;
        }
    }
    s.show_toast("news feeds refreshed", false);
}

fn sidebar_item(
    t: &Theme,
    key: String,
    label: String,
    count: usize,
    active: bool,
    icon_el: El,
) -> El {
    let fill = if active {
        t.surface_active
    } else {
        rune::Color::TRANSPARENT
    };
    let fg = if active { t.primary } else { t.text_muted };
    let border = if active {
        t.primary.alpha(0.35)
    } else {
        rune::Color::TRANSPARENT
    };

    let mut item = row()
        .key(key)
        .role("button")
        .focusable(true)
        .w_full()
        .h(34.0)
        .px(10.0)
        .center_y()
        .gap(8.0)
        .radius(theme::RADIUS_MD)
        .fill(fill)
        .hover_fill(t.surface_hover)
        .border(1.0, border)
        .child(icon_el)
        .child(
            text(label)
                .font(theme::FONT_LABEL)
                .color(if active { t.primary } else { t.text })
                .max_lines(1)
                .grow(1.0)
                .shrink(),
        );

    if count > 0 {
        item = item.child(
            el().h(20.0)
                .px(7.0)
                .center()
                .radius(theme::RADIUS_PILL)
                .fill(if active {
                    t.primary.alpha(0.18)
                } else {
                    t.surface_hover
                })
                .child(
                    text(count.to_string())
                        .font(theme::FONT_MONO_SM)
                        .color(fg),
                ),
        );
    }

    item
}

fn article_card(t: &Theme, article: &NewsArticle, selected: bool) -> El {
    let fill = if selected {
        t.surface_active
    } else if article.read {
        t.surface
    } else {
        t.surface_elevated
    };
    let border = if selected {
        t.primary.alpha(0.55)
    } else if article.read {
        t.border
    } else {
        t.border_strong
    };

    let feed_label = if article.feed_title.trim().is_empty() {
        "feed".to_string()
    } else {
        article.feed_title.to_lowercase()
    };
    let ts = format_timestamp(&article.published_at);
    let title_color = if article.read && !selected {
        t.text_muted
    } else {
        t.text
    };

    let mut meta = row()
        .w_full()
        .center_y()
        .gap(theme::SPACE_SM)
        .child(ui::pill(t, feed_label, false))
        .child(spacer());

    if !ts.is_empty() {
        meta = meta.child(text(ts).font(theme::FONT_MONO_SM).color(t.text_subtle));
    }

    let mut status_row = row().w_full().center_y().gap(6.0);
    if !article.read {
        status_row = status_row
            .child(ui::status_dot(t.primary, 6.0))
            .child(text("unread").font(theme::FONT_CAPTION).color(t.primary));
    } else {
        status_row = status_row.child(text("read").font(theme::FONT_CAPTION).color(t.text_subtle));
    }
    status_row = status_row.child(spacer());
    if article.saved {
        status_row = status_row.child(icons::bookmark(12.0, t.primary));
    }

    let mut card = col()
        .key(format!("news-article-{}", article.id))
        .role("button")
        .focusable(true)
        .w_full()
        .radius(theme::RADIUS_MD)
        .fill(fill)
        .hover_fill(if selected {
            t.surface_active
        } else {
            t.surface_hover
        })
        .border(1.0, border)
        .hover_border(if selected {
            t.primary.alpha(0.65)
        } else {
            t.border_strong
        })
        .backdrop_blur(theme::BLUR_LITE)
        .padding(theme::SPACE_MD)
        .gap(6.0)
        .child(meta)
        .child(
            text(if article.title.trim().is_empty() {
                "untitled article".to_string()
            } else {
                article.title.clone()
            })
            .font(theme::FONT_HEADING)
            .color(title_color)
            .wrap()
            .max_lines(2),
        );

    if !article.summary.trim().is_empty() {
        card = card.child(
            text(article.summary.trim().to_string())
                .font(theme::FONT_CAPTION)
                .color(t.text_muted)
                .wrap()
                .max_lines(2),
        );
    }

    card.child(status_row)
}

fn reader_pane(t: &Theme, article: Option<&NewsArticle>) -> El {
    let Some(article) = article else {
        return ui::frosted_panel(t)
            .key("news-reader-empty")
            .grow(1.4)
            .min_w(300.0)
            .h_full()
            .min_h(0.0)
            .center()
            .child(
                col()
                    .center()
                    .gap(theme::SPACE_SM)
                    .child(icons::news(24.0, t.text_subtle))
                    .child(
                        text("select an article")
                            .font(theme::FONT_HEADING)
                            .color(t.text),
                    )
                    .child(
                        text("choose an item from the list to read its summary")
                            .font(theme::FONT_BODY)
                            .color(t.text_muted),
                    ),
            );
    };

    let source_label = if article.feed_title.trim().is_empty() {
        extract_host(&article.url)
    } else {
        article.feed_title.to_lowercase()
    };
    let ts = format_timestamp(&article.published_at);
    let article_id_save = article.id.clone();
    let article_id_read = article.id.clone();
    let was_read = article.read;

    let save_btn = ui::btn_ghost(t, if article.saved { "saved" } else { "save" })
        .key("news-toggle-save")
        .h(30.0)
        .px(10.0)
        .gap(6.0)
        .border(
            1.0,
            if article.saved {
                t.primary.alpha(0.55)
            } else {
                t.border
            },
        )
        .fill(if article.saved {
            t.surface_active
        } else {
            rune::Color::TRANSPARENT
        })
        .on_press(move |s: &mut AppState| {
            toggle_article_saved(s, &article_id_save);
        });

    let read_btn = ui::btn_ghost(t, if was_read { "mark unread" } else { "mark read" })
        .key("news-toggle-read")
        .h(30.0)
        .px(10.0)
        .on_press(move |s: &mut AppState| {
            mark_article_read(s, &article_id_read, !was_read);
        });

    let mut header_bar = row()
        .w_full()
        .center_y()
        .gap(theme::SPACE_SM)
        .child(ui::pill(t, source_label.clone(), true));

    if !ts.is_empty() {
        header_bar = header_bar.child(text(ts).font(theme::FONT_MONO_SM).color(t.text_subtle));
    }

    header_bar = header_bar.child(spacer()).child(save_btn).child(read_btn);

    let body_text = if article.summary.trim().is_empty() {
        "no summary available for this article.".to_string()
    } else {
        article.summary.trim().to_string()
    };

    let mut pane = ui::frosted_panel(t)
        .key("news-reader-pane")
        .grow(1.4)
        .min_w(300.0)
        .h_full()
        .min_h(0.0)
        .gap(theme::SPACE_MD)
        .child(header_bar)
        .child(
            text(if article.title.trim().is_empty() {
                "untitled article".to_string()
            } else {
                article.title.clone()
            })
            .font(theme::FONT_TITLE)
            .color(t.text)
            .wrap(),
        )
        .child(hairline(t.border))
        .child(
            col()
                .w_full()
                .grow(1.0)
                .min_h(0.0)
                .scroll(ScrollSpec::default())
                .gap(theme::SPACE_MD)
                .child(text(body_text).font(theme::FONT_BODY).color(t.text_muted).wrap()),
        );

    if !article.url.trim().is_empty() {
        let url_to_open = article.url.clone();
        let host = extract_host(&article.url);
        let link_pill = row()
            .key("news-open-link")
            .role("button")
            .focusable(true)
            .h(32.0)
            .px(12.0)
            .center_y()
            .gap(8.0)
            .radius(theme::RADIUS_PILL)
            .fill(t.surface)
            .hover_fill(t.surface_hover)
            .border(1.0, t.border)
            .hover_border(t.primary.alpha(0.55))
            .on_press(move |_s: &mut AppState, tx: &mut Tx| {
                let _ = tx.open_url(&url_to_open);
            })
            .child(icons::external_link(13.0, t.primary))
            .child(
                text(format!("open on {host}"))
                    .font(theme::FONT_LABEL)
                    .color(t.text),
            );

        pane = pane.child(
            row()
                .w_full()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(link_pill)
                .child(spacer()),
        );
    }

    pane
}

pub fn view(s: &AppState, _cx: &mut Cx<AppState>) -> El {
    let t = Theme::resolve(s.dark);
    let (active_feed_id, saved_mode) = active_feed_filter(&s.route);
    let articles = filtered_articles(s, active_feed_id.as_deref(), saved_mode);
    let total_unread = total_unread_count(s);
    let saved_count = collect_saved_articles(s).len();

    let selected_id = LOCAL.with(|st| st.borrow().selected_article_id.clone());
    let selected_article = selected_id
        .as_deref()
        .and_then(|id| articles.iter().find(|a| a.id == id))
        .or_else(|| articles.first());

    let heading_label = if saved_mode {
        "saved articles".to_string()
    } else if let Some(fid) = active_feed_id.as_deref() {
        s.news_feeds
            .iter()
            .find(|f| f.id == fid)
            .map(|f| f.title.to_lowercase())
            .unwrap_or_else(|| "news".to_string())
    } else {
        "news".to_string()
    };

    let header = row()
        .key("news-header")
        .w_full()
        .center_y()
        .gap(theme::SPACE_SM)
        .child(icons::news(18.0, t.primary))
        .child(text(heading_label).font(theme::FONT_TITLE).color(t.text))
        .child(ui::pill(
            &t,
            format!("{total_unread} unread"),
            total_unread > 0,
        ))
        .child(spacer())
        .child(
            row()
                .key("news-refresh")
                .role("button")
                .focusable(true)
                .h(32.0)
                .px(12.0)
                .center_y()
                .gap(6.0)
                .radius(theme::RADIUS_MD)
                .fill(t.surface)
                .hover_fill(t.surface_hover)
                .border(1.0, t.border)
                .on_press(|s: &mut AppState| {
                    trigger_refresh(s);
                })
                .child(icons::refresh(13.0, t.text_muted))
                .child(
                    text(if s.loading { "refreshing..." } else { "refresh" })
                        .font(theme::FONT_LABEL)
                        .color(t.text),
                ),
        );

    let all_active = active_feed_id.is_none() && !saved_mode;
    let mut feed_list = col()
        .w_full()
        .grow(1.0)
        .min_h(0.0)
        .scroll(ScrollSpec::default())
        .gap(2.0);

    if s.news_feeds.is_empty() {
        feed_list = feed_list.child(
            col()
                .w_full()
                .padding(theme::SPACE_SM)
                .child(
                    text("no feeds added yet")
                        .font(theme::FONT_CAPTION)
                        .color(t.text_subtle),
                ),
        );
    } else {
        for feed in &s.news_feeds {
            let active = active_feed_id.as_deref() == Some(feed.id.as_str());
            let target_id = feed.id.clone();
            let feed_label = if feed.title.trim().is_empty() {
                feed.id.to_lowercase()
            } else {
                feed.title.to_lowercase()
            };
            let item = sidebar_item(
                &t,
                format!("news-feed-{}", feed.id),
                feed_label,
                feed.unread_count,
                active,
                icons::news(14.0, if active { t.primary } else { t.text_muted }),
            )
            .on_press(move |s: &mut AppState, tx: &mut Tx| {
                LOCAL.with(|st| {
                    st.borrow_mut().saved_mode = false;
                });
                s.set_route(Route::NewsFeed(target_id.clone()), tx);
            });
            feed_list = feed_list.child(item);
        }
    }

    let sidebar = ui::frosted_panel(&t)
        .key("news-sidebar")
        .w(212.0)
        .shrink()
        .h_full()
        .min_h(0.0)
        .padding(theme::SPACE_SM)
        .gap(theme::SPACE_XS)
        .child(
            sidebar_item(
                &t,
                "news-feed-all".to_string(),
                "all".to_string(),
                total_unread,
                all_active,
                icons::layers(14.0, if all_active { t.primary } else { t.text_muted }),
            )
            .on_press(|s: &mut AppState, tx: &mut Tx| {
                LOCAL.with(|st| {
                    st.borrow_mut().saved_mode = false;
                });
                s.set_route(Route::News, tx);
            }),
        )
        .child(
            sidebar_item(
                &t,
                "news-feed-saved".to_string(),
                "saved".to_string(),
                saved_count,
                saved_mode,
                icons::bookmark(14.0, if saved_mode { t.primary } else { t.text_muted }),
            )
            .on_press(|s: &mut AppState, tx: &mut Tx| {
                LOCAL.with(|st| {
                    st.borrow_mut().saved_mode = true;
                });
                s.set_route(Route::NewsFeed("saved".to_string()), tx);
            }),
        )
        .child(hairline(t.border))
        .child(
            row()
                .w_full()
                .px(8.0)
                .py(2.0)
                .child(text("feeds").font(theme::FONT_CAPTION).color(t.text_subtle)),
        )
        .child(feed_list);

    let mut list_col = col()
        .key("news-article-list")
        .grow(1.0)
        .min_w(260.0)
        .max_w(420.0)
        .h_full()
        .min_h(0.0)
        .scroll(ScrollSpec::default())
        .gap(theme::SPACE_SM);

    if articles.is_empty() {
        let empty_title = if saved_mode {
            "no saved articles"
        } else {
            "no articles"
        };
        let empty_sub = if saved_mode {
            "bookmark articles while reading to keep them here"
        } else {
            "refresh feeds or select another source"
        };
        list_col = list_col.child(ui::empty_state(&t, empty_title, empty_sub));
    } else {
        let active_sel_id = selected_article.map(|a| a.id.as_str());
        for article in &articles {
            let is_selected = active_sel_id == Some(article.id.as_str());
            let id_for_click = article.id.clone();
            let card = article_card(&t, article, is_selected).on_press(move |s: &mut AppState| {
                LOCAL.with(|st| {
                    st.borrow_mut().selected_article_id = Some(id_for_click.clone());
                });
                mark_article_read(s, &id_for_click, true);
            });
            list_col = list_col.child(card);
        }
    }

    let reader = reader_pane(&t, selected_article);

    col()
        .key("news-view")
        .w_full()
        .h_full()
        .min_h(0.0)
        .gap(theme::SPACE_MD)
        .child(header)
        .child(
            row()
                .w_full()
                .grow(1.0)
                .min_h(0.0)
                .gap(theme::SPACE_MD)
                .child(sidebar)
                .child(list_col)
                .child(reader),
        )
}
