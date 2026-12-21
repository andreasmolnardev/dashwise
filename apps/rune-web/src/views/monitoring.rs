use rune::{Color, Cx, El, Tx, col, el, row, text};

use crate::icons;
use crate::router::Route;
use crate::state::{
    AppState, HostLiveStats, MonitoringCheck, MonitoringHost, NotificationItem, ResourceItem,
    SdkInstance,
};
use crate::theme::{self, Theme};
use crate::ui;

const UPTIME_SEGMENTS: usize = 20;

pub fn view(s: &AppState, _cx: &mut Cx<AppState>) -> El {
    let t = Theme::resolve(s.dark);
    let body = match &s.route {
        Route::MonitoringHost(host_id) => host_detail_view(s, &t, host_id),
        Route::MonitoringDetail(monitor_id) => monitor_detail_view(s, &t, monitor_id),
        Route::MonitoringNotifications => notifications_view(s, &t),
        Route::MonitoringSdkResource {
            instance_id,
            collection_id,
            resource_id,
        } => sdk_resource_view(s, &t, instance_id, collection_id, resource_id),
        _ => overview_view(s, &t),
    };

    col()
        .key("monitoring-root")
        .w_full()
        .gap(theme::SPACE_LG)
        .child(body)
}

fn overview_view(s: &AppState, t: &Theme) -> El {
    let host_count = s.monitoring_hosts.len();
    let check_count = s.monitoring_checks.len();
    let subtitle = format!(
        "{host_count} hosts · {check_count} checks · {}",
        if s.ws_connected {
            "live telemetry"
        } else {
            "manual refresh"
        }
    );

    col()
        .key("monitoring-overview")
        .w_full()
        .gap(theme::SPACE_LG)
        .child(page_header(s, t, "monitoring", subtitle, None, true))
        .child(overview_metrics_strip(s, t))
        .child(hosts_section(s, t))
        .child(checks_section(s, t))
}

fn page_header(
    s: &AppState,
    t: &Theme,
    title: &str,
    subtitle: String,
    back_to: Option<(&str, Route)>,
    show_notifications: bool,
) -> El {
    let mut left = col().grow(1.0).shrink().gap(4.0);
    if let Some((back_label, target)) = back_to {
        left = left.child(row().child(back_pill(t, back_label, target)));
    }
    left = left
        .child(
            row()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(icons::activity(18.0, t.primary))
                .child(text(title.to_string()).font(theme::FONT_TITLE).color(t.text))
                .child(status_badge(
                    if s.ws_connected { "live" } else { "idle" },
                    if s.ws_connected { t.ok } else { t.text_subtle },
                )),
        )
        .child(text(subtitle).font(theme::FONT_CAPTION).color(t.text_muted));

    let mut actions = row().center_y().gap(theme::SPACE_SM).shrink();
    if show_notifications {
        let notif_label = if s.unread_notifications > 0 {
            format!("alerts ({})", s.unread_notifications)
        } else {
            "alerts".to_string()
        };
        actions = actions.child(
            ui::btn_ghost(t, notif_label)
                .key("monitoring-open-notifications")
                .h(32.0)
                .px(12.0)
                .gap(6.0)
                .on_press(|s: &mut AppState, tx: &mut Tx| {
                    s.set_route(Route::MonitoringNotifications, tx);
                })
                .child(icons::bell(13.0, t.text_muted)),
        );
    }
    actions = actions.child(refresh_button(s, t));

    row()
        .w_full()
        .center_y()
        .gap(theme::SPACE_MD)
        .child(left)
        .child(actions)
}

fn back_pill(t: &Theme, label: &str, target: Route) -> El {
    row()
        .key("monitoring-back-pill")
        .role("button")
        .focusable(true)
        .h(26.0)
        .px(10.0)
        .center_y()
        .gap(4.0)
        .radius(theme::RADIUS_PILL)
        .fill(t.surface)
        .hover_fill(t.surface_hover)
        .border(1.0, t.border)
        .hover_border(t.border_strong)
        .on_press(move |s: &mut AppState, tx: &mut Tx| {
            s.set_route(target.clone(), tx);
        })
        .child(icons::chevron_left(13.0, t.text_muted))
        .child(text(label.to_string()).font(theme::FONT_CAPTION).color(t.text_muted))
}

fn refresh_button(s: &AppState, t: &Theme) -> El {
    let label = if s.loading {
        "refreshing..."
    } else {
        "refresh"
    };
    row()
        .key("monitoring-refresh")
        .role("button")
        .focusable(true)
        .h(32.0)
        .px(12.0)
        .center_y()
        .gap(6.0)
        .radius(theme::RADIUS_MD)
        .fill(t.surface)
        .hover_fill(t.surface_hover)
        .press_fill(t.surface_active)
        .border(1.0, t.border)
        .hover_border(t.border_strong)
        .on_press(|s: &mut AppState| trigger_refresh(s))
        .child(icons::refresh(13.0, t.text_muted))
        .child(text(label).font(theme::FONT_LABEL).color(t.text))
}

fn trigger_refresh(s: &mut AppState) {
    s.loading = true;
    #[cfg(target_arch = "wasm32")]
    {
        if let Some(handle) = s.handle.clone() {
            crate::net::spawn_local(async move {
                let hosts_res = crate::api::get_monitoring_hosts().await;
                let checks_res = crate::api::get_monitoring_checks().await;
                handle.update_if(move |s, _| {
                    s.loading = false;
                    let mut had_err = None;
                    match hosts_res {
                        Ok(hosts) => s.monitoring_hosts = hosts,
                        Err(err) => had_err = Some(err.to_string()),
                    }
                    match checks_res {
                        Ok(checks) => s.monitoring_checks = checks,
                        Err(err) => {
                            if had_err.is_none() {
                                had_err = Some(err.to_string());
                            }
                        }
                    }
                    if let Some(msg) = had_err {
                        s.show_toast(format!("refresh failed: {msg}"), true);
                    } else {
                        s.show_toast("monitoring data refreshed", false);
                    }
                    true
                });
            });
            return;
        }
    }
    s.loading = false;
    s.show_toast("monitoring refreshed", false);
}

fn overview_metrics_strip(s: &AppState, t: &Theme) -> El {
    let hosts_total = s.monitoring_hosts.len();
    let checks_total = s.monitoring_checks.len();

    let healthy_hosts = s
        .monitoring_hosts
        .iter()
        .filter(|h| is_healthy(&h.status))
        .count();
    let healthy_checks = s
        .monitoring_checks
        .iter()
        .filter(|c| is_healthy(&c.status))
        .count();

    let issues_hosts = s
        .monitoring_hosts
        .iter()
        .filter(|h| is_degraded_or_down(&h.status))
        .count();
    let issues_checks = s
        .monitoring_checks
        .iter()
        .filter(|c| is_degraded_or_down(&c.status))
        .count();

    let total_issues = issues_hosts + issues_checks;
    let issue_accent = if total_issues == 0 {
        t.ok
    } else if s
        .monitoring_hosts
        .iter()
        .any(|h| is_down(&h.status))
        || s.monitoring_checks.iter().any(|c| is_down(&c.status))
    {
        t.danger
    } else {
        t.warn
    };

    row()
        .key("monitoring-metrics-strip")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(ui::stat_tile(t, "hosts", hosts_total.to_string(), t.info))
        .child(ui::stat_tile(
            t,
            "healthy",
            (healthy_hosts + healthy_checks).to_string(),
            t.ok,
        ))
        .child(ui::stat_tile(
            t,
            "degraded/down",
            total_issues.to_string(),
            issue_accent,
        ))
        .child(ui::stat_tile(t, "checks", checks_total.to_string(), t.primary))
}

fn hosts_section(s: &AppState, t: &Theme) -> El {
    let mut section = col().key("monitoring-hosts-section").w_full().gap(theme::SPACE_SM).child(
        row()
            .w_full()
            .center_y()
            .gap(theme::SPACE_SM)
            .child(icons::server(15.0, t.text_muted))
            .child(ui::section_title(t, "hosts"))
            .child(ui::pill(t, s.monitoring_hosts.len().to_string(), false)),
    );

    if s.monitoring_hosts.is_empty() {
        return section.child(ui::empty_state(
            t,
            "no monitored hosts",
            "connect a monitoring agent or host integration to stream live stats",
        ));
    }

    // Group hosts into balanced rows of 2 cards for predictable cross-platform layout.
    let mut idx = 0;
    while idx < s.monitoring_hosts.len() {
        let mut r = row().w_full().gap(theme::SPACE_MD);
        let first = &s.monitoring_hosts[idx];
        r = r.child(host_card(t, first, s.live_host_stats.get(&first.id)));
        if let Some(second) = s.monitoring_hosts.get(idx + 1) {
            r = r.child(host_card(t, second, s.live_host_stats.get(&second.id)));
        } else {
            r = r.child(el().grow(1.0).shrink());
        }
        section = section.child(r);
        idx += 2;
    }

    section
}

fn host_card(t: &Theme, host: &MonitoringHost, live: Option<&HostLiveStats>) -> El {
    let cpu = live.map(|l| l.cpu_percent).unwrap_or(host.cpu_percent);
    let mem = live.map(|l| l.memory_percent).unwrap_or(host.memory_percent);
    let disk = live.map(|l| l.disk_percent).unwrap_or(host.disk_percent);
    let st_color = status_color(t, &host.status);
    let display_name = if host.name.is_empty() {
        host.hostname.clone()
    } else {
        host.name.clone()
    };

    let mut info_parts = Vec::new();
    if !host.hostname.is_empty() {
        info_parts.push(host.hostname.clone());
    }
    if !host.os.is_empty() {
        info_parts.push(host.os.to_lowercase());
    }
    if host.uptime_secs > 0 {
        info_parts.push(format!("up {}", format_uptime(host.uptime_secs)));
    }
    let info_line = if info_parts.is_empty() {
        "host telemetry".to_string()
    } else {
        info_parts.join(" · ")
    };

    let target_id = host.id.clone();
    let mut header = row()
        .w_full()
        .center_y()
        .gap(theme::SPACE_SM)
        .child(ui::status_dot(st_color, 8.0))
        .child(
            text(display_name)
                .font(theme::FONT_HEADING)
                .color(t.text)
                .grow(1.0)
                .shrink(),
        );
    if live.is_some() {
        header = header.child(status_badge("live", t.ok));
    }
    header = header
        .child(status_badge(&status_label(&host.status), st_color))
        .child(icons::chevron_right(14.0, t.text_subtle));

    let mut card = ui::frosted_card(t)
        .key(format!("host-card-{}", host.id))
        .role("button")
        .focusable(true)
        .grow(1.0)
        .shrink()
        .min_w(240.0)
        .gap(theme::SPACE_SM)
        .on_press(move |s: &mut AppState, tx: &mut Tx| {
            s.set_route(Route::MonitoringHost(target_id.clone()), tx);
        })
        .child(header)
        .child(text(info_line).font(theme::FONT_MONO_SM).color(t.text_muted))
        .child(
            col()
                .w_full()
                .gap(6.0)
                .child(labeled_progress_row(t, "cpu", cpu, 6.0))
                .child(labeled_progress_row(t, "ram", mem, 6.0))
                .child(labeled_progress_row(t, "disk", disk, 6.0)),
        );

    if let Some(stats) = live {
        card = card.child(
            row()
                .w_full()
                .center_y()
                .gap(theme::SPACE_MD)
                .padding(4.0)
                .child(
                    text(format!("load {:.2}", stats.load_1m))
                        .font(theme::FONT_MONO_SM)
                        .color(t.text_subtle),
                )
                .child(
                    text(format!("rx {}", format_kbps(stats.net_rx_kbps)))
                        .font(theme::FONT_MONO_SM)
                        .color(t.text_subtle),
                )
                .child(
                    text(format!("tx {}", format_kbps(stats.net_tx_kbps)))
                        .font(theme::FONT_MONO_SM)
                        .color(t.text_subtle),
                ),
        );
    }

    card
}

fn checks_section(s: &AppState, t: &Theme) -> El {
    let section = col().key("monitoring-checks-section").w_full().gap(theme::SPACE_SM).child(
        row()
            .w_full()
            .center_y()
            .gap(theme::SPACE_SM)
            .child(icons::shield(15.0, t.text_muted))
            .child(ui::section_title(t, "checks"))
            .child(ui::pill(t, s.monitoring_checks.len().to_string(), false)),
    );

    if s.monitoring_checks.is_empty() {
        return section.child(ui::empty_state(
            t,
            "no service checks",
            "add http, tcp, or icmp checks to track availability and latency",
        ));
    }

    let mut table = ui::frosted_panel(t).w_full().padding(theme::SPACE_SM).gap(6.0);
    // Column header row
    table = table.child(
        row()
            .w_full()
            .px(10.0)
            .py(4.0)
            .center_y()
            .gap(theme::SPACE_MD)
            .child(
                text("service")
                    .font(theme::FONT_CAPTION)
                    .color(t.text_subtle)
                    .grow(1.2)
                    .shrink(),
            )
            .child(
                text("target")
                    .font(theme::FONT_CAPTION)
                    .color(t.text_subtle)
                    .grow(1.5)
                    .shrink(),
            )
            .child(
                text("latency")
                    .font(theme::FONT_CAPTION)
                    .color(t.text_subtle)
                    .w(78.0)
                    .shrink(),
            )
            .child(
                text("uptime")
                    .font(theme::FONT_CAPTION)
                    .color(t.text_subtle)
                    .w(156.0)
                    .shrink(),
            ),
    );

    for check in &s.monitoring_checks {
        table = table.child(check_row(t, check));
    }

    section.child(table)
}

fn check_row(t: &Theme, check: &MonitoringCheck) -> El {
    let st_color = status_color(t, &check.status);
    let latency_color = if is_down(&check.status) {
        t.danger
    } else if check.latency_ms >= 500 {
        t.warn
    } else {
        t.ok
    };
    let kind_label = if check.kind.is_empty() {
        "http".to_string()
    } else {
        check.kind.to_lowercase()
    };
    let target_id = check.id.clone();

    row()
        .key(format!("check-row-{}", check.id))
        .role("button")
        .focusable(true)
        .w_full()
        .px(10.0)
        .py(8.0)
        .center_y()
        .gap(theme::SPACE_MD)
        .radius(theme::RADIUS_SM)
        .fill(Color::TRANSPARENT)
        .hover_fill(t.surface_hover)
        .border(1.0, Color::TRANSPARENT)
        .hover_border(t.border)
        .on_press(move |s: &mut AppState, tx: &mut Tx| {
            s.set_route(Route::MonitoringDetail(target_id.clone()), tx);
        })
        .child(
            row()
                .grow(1.2)
                .shrink()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(ui::status_dot(st_color, 8.0))
                .child(
                    text(check.name.clone())
                        .font(theme::FONT_LABEL)
                        .color(t.text)
                        .shrink(),
                )
                .child(ui::pill(t, kind_label, false).h(20.0).px(8.0)),
        )
        .child(
            text(check.target.clone())
                .font(theme::FONT_MONO_SM)
                .color(t.text_muted)
                .grow(1.5)
                .shrink(),
        )
        .child(
            row()
                .w(78.0)
                .shrink()
                .child(status_badge(
                    &format!("{} ms", check.latency_ms),
                    latency_color,
                )),
        )
        .child(
            row()
                .w(156.0)
                .shrink()
                .center_y()
                .gap(8.0)
                .child(uptime_bar_strip(t, check.uptime_percent, &check.status, 14.0))
                .child(
                    text(format!("{:.1}%", clamp_pct(check.uptime_percent)))
                        .font(theme::FONT_MONO_SM)
                        .color(t.text_muted),
                ),
        )
}

fn host_detail_view(s: &AppState, t: &Theme, host_id: &str) -> El {
    let host = s.monitoring_hosts.iter().find(|h| h.id == host_id);
    let Some(host) = host else {
        return col()
            .key("monitoring-host-detail-missing")
            .w_full()
            .gap(theme::SPACE_LG)
            .child(page_header(
                s,
                t,
                "host detail",
                format!("host {host_id}"),
                Some(("monitoring", Route::Monitoring)),
                false,
            ))
            .child(ui::empty_state(
                t,
                format!("host \"{host_id}\" not found"),
                "return to monitoring overview or refresh to reload hosts",
            ));
    };

    let live = s.live_host_stats.get(&host.id);
    let cpu = live.map(|l| l.cpu_percent).unwrap_or(host.cpu_percent);
    let mem = live.map(|l| l.memory_percent).unwrap_or(host.memory_percent);
    let disk = live.map(|l| l.disk_percent).unwrap_or(host.disk_percent);
    let load_str = live
        .map(|l| format!("{:.2}", l.load_1m))
        .unwrap_or_else(|| "—".to_string());
    let title = if host.name.is_empty() {
        host.hostname.as_str()
    } else {
        host.name.as_str()
    };
    let subtitle = format!(
        "{} · {} · up {} · {}",
        host.hostname,
        if host.os.is_empty() {
            "unknown os".to_string()
        } else {
            host.os.to_lowercase()
        },
        format_uptime(host.uptime_secs),
        status_label(&host.status)
    );

    let metrics_row = row()
        .w_full()
        .gap(theme::SPACE_MD)
        .child(ui::stat_tile(
            t,
            "cpu",
            format!("{:.1}%", clamp_pct(cpu)),
            metric_color(t, cpu),
        ))
        .child(ui::stat_tile(
            t,
            "ram",
            format!("{:.1}%", clamp_pct(mem)),
            metric_color(t, mem),
        ))
        .child(ui::stat_tile(
            t,
            "disk",
            format!("{:.1}%", clamp_pct(disk)),
            metric_color(t, disk),
        ))
        .child(ui::stat_tile(t, "load (1m)", load_str, t.info));

    let mut telemetry_panel = ui::frosted_panel(t)
        .w_full()
        .gap(theme::SPACE_MD)
        .child(
            row()
                .w_full()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(icons::cpu(16.0, t.primary))
                .child(ui::section_title(t, "resource utilization"))
                .child(status_badge(
                    if live.is_some() {
                        "live stream"
                    } else {
                        "snapshot"
                    },
                    if live.is_some() { t.ok } else { t.text_subtle },
                )),
        )
        .child(labeled_progress_row(t, "cpu", cpu, 10.0))
        .child(labeled_progress_row(t, "ram", mem, 10.0))
        .child(labeled_progress_row(t, "disk", disk, 10.0));

    if let Some(stats) = live {
        telemetry_panel = telemetry_panel.child(
            row()
                .w_full()
                .gap(theme::SPACE_LG)
                .child(
                    text(format!("network rx: {}", format_kbps(stats.net_rx_kbps)))
                        .font(theme::FONT_MONO_SM)
                        .color(t.text_muted),
                )
                .child(
                    text(format!("network tx: {}", format_kbps(stats.net_tx_kbps)))
                        .font(theme::FONT_MONO_SM)
                        .color(t.text_muted),
                )
                .child(
                    text(format!("updated: {}", stats.timestamp))
                        .font(theme::FONT_MONO_SM)
                        .color(t.text_subtle),
                ),
        );
    }

    let related_checks: Vec<&MonitoringCheck> = s
        .monitoring_checks
        .iter()
        .filter(|c| {
            !host.hostname.is_empty() && c.target.contains(&host.hostname)
                || !host.name.is_empty() && c.target.contains(&host.name)
        })
        .collect();

    let mut checks_panel = ui::frosted_panel(t).w_full().gap(theme::SPACE_SM).child(
        row()
            .center_y()
            .gap(theme::SPACE_SM)
            .child(icons::shield(15.0, t.text_muted))
            .child(ui::section_title(t, "associated checks"))
            .child(ui::pill(t, related_checks.len().to_string(), false)),
    );
    if related_checks.is_empty() {
        checks_panel = checks_panel.child(
            text("no checks currently target this hostname")
                .font(theme::FONT_BODY)
                .color(t.text_muted),
        );
    } else {
        for check in related_checks {
            checks_panel = checks_panel.child(check_row(t, check));
        }
    }

    col()
        .key(format!("monitoring-host-detail-{}", host.id))
        .w_full()
        .gap(theme::SPACE_LG)
        .child(page_header(
            s,
            t,
            title,
            subtitle,
            Some(("monitoring", Route::Monitoring)),
            true,
        ))
        .child(metrics_row)
        .child(telemetry_panel)
        .child(checks_panel)
}

fn monitor_detail_view(s: &AppState, t: &Theme, monitor_id: &str) -> El {
    let check = s.monitoring_checks.iter().find(|c| c.id == monitor_id);
    let Some(check) = check else {
        return col()
            .key("monitoring-detail-missing")
            .w_full()
            .gap(theme::SPACE_LG)
            .child(page_header(
                s,
                t,
                "check detail",
                format!("monitor {monitor_id}"),
                Some(("monitoring", Route::Monitoring)),
                false,
            ))
            .child(ui::empty_state(
                t,
                format!("monitor \"{monitor_id}\" not found"),
                "return to monitoring overview or refresh to reload checks",
            ));
    };

    let st_color = status_color(t, &check.status);
    let kind = if check.kind.is_empty() {
        "http".to_string()
    } else {
        check.kind.to_lowercase()
    };
    let last_checked = if check.last_checked.is_empty() {
        "—".to_string()
    } else {
        check.last_checked.clone()
    };

    let metrics_row = row()
        .w_full()
        .gap(theme::SPACE_MD)
        .child(ui::stat_tile(
            t,
            "status",
            status_label(&check.status),
            st_color,
        ))
        .child(ui::stat_tile(
            t,
            "latency",
            format!("{} ms", check.latency_ms),
            if check.latency_ms >= 500 {
                t.warn
            } else {
                t.ok
            },
        ))
        .child(ui::stat_tile(
            t,
            "uptime",
            format!("{:.2}%", clamp_pct(check.uptime_percent)),
            t.primary,
        ))
        .child(ui::stat_tile(t, "kind", kind.clone(), t.info));

    let uptime_panel = ui::frosted_panel(t)
        .w_full()
        .gap(theme::SPACE_MD)
        .child(
            row()
                .w_full()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(icons::clock(15.0, t.text_muted))
                .child(ui::section_title(t, "availability strip"))
                .child(
                    text(format!("last checked: {last_checked}"))
                        .font(theme::FONT_MONO_SM)
                        .color(t.text_subtle),
                ),
        )
        .child(uptime_bar_strip(t, check.uptime_percent, &check.status, 28.0))
        .child(
            row()
                .w_full()
                .gap(theme::SPACE_MD)
                .child(
                    text(format!("target: {}", check.target))
                        .font(theme::FONT_MONO_SM)
                        .color(t.text_muted),
                )
                .child(status_badge(&kind, t.info)),
        );

    col()
        .key(format!("monitoring-detail-{}", check.id))
        .w_full()
        .gap(theme::SPACE_LG)
        .child(page_header(
            s,
            t,
            &check.name,
            check.target.clone(),
            Some(("monitoring", Route::Monitoring)),
            true,
        ))
        .child(metrics_row)
        .child(uptime_panel)
}

fn notifications_view(s: &AppState, t: &Theme) -> El {
    let rules = [
        ("host down", "alert when any host reports offline for > 2m", t.danger, true),
        ("high cpu usage", "warn when cpu exceeds 85% across 3 samples", t.warn, true),
        ("check latency spike", "notify when http latency exceeds 750 ms", t.info, true),
        ("disk capacity", "critical alert when disk usage exceeds 90%", t.danger, false),
    ];

    let mut rules_panel = ui::frosted_panel(t)
        .key("monitoring-notification-rules")
        .w_full()
        .gap(theme::SPACE_SM)
        .child(
            row()
                .w_full()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(icons::bell(15.0, t.primary))
                .child(ui::section_title(t, "notification rules"))
                .child(ui::pill(t, rules.len().to_string(), false)),
        );

    for (name, desc, accent, enabled) in rules {
        rules_panel = rules_panel.child(
            row()
                .w_full()
                .px(12.0)
                .py(10.0)
                .center_y()
                .gap(theme::SPACE_MD)
                .radius(theme::RADIUS_SM)
                .fill(t.surface)
                .border(1.0, t.border)
                .child(ui::status_dot(accent, 8.0))
                .child(
                    col()
                        .grow(1.0)
                        .shrink()
                        .gap(2.0)
                        .child(text(name).font(theme::FONT_LABEL).color(t.text))
                        .child(text(desc).font(theme::FONT_CAPTION).color(t.text_muted)),
                )
                .child(status_badge(
                    if enabled { "active" } else { "paused" },
                    if enabled { t.ok } else { t.text_subtle },
                )),
        );
    }

    let mut recent_panel = ui::frosted_panel(t)
        .key("monitoring-recent-alerts")
        .w_full()
        .gap(theme::SPACE_SM)
        .child(
            row()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(ui::section_title(t, "recent alerts"))
                .child(ui::pill(t, s.notifications.len().to_string(), false)),
        );

    if s.notifications.is_empty() {
        recent_panel = recent_panel.child(ui::empty_state(
            t,
            "no alerts triggered",
            "all hosts and checks are quiet right now",
        ));
    } else {
        for item in s.notifications.iter().take(12) {
            recent_panel = recent_panel.child(notification_row(t, item));
        }
    }

    col()
        .key("monitoring-notifications-view")
        .w_full()
        .gap(theme::SPACE_LG)
        .child(page_header(
            s,
            t,
            "notification rules",
            format!("{} unread alerts", s.unread_notifications),
            Some(("monitoring", Route::Monitoring)),
            false,
        ))
        .child(
            row()
                .w_full()
                .gap(theme::SPACE_MD)
                .child(ui::stat_tile(t, "rules", rules.len().to_string(), t.primary))
                .child(ui::stat_tile(
                    t,
                    "unread",
                    s.unread_notifications.to_string(),
                    if s.unread_notifications > 0 {
                        t.warn
                    } else {
                        t.ok
                    },
                ))
                .child(ui::stat_tile(
                    t,
                    "alerts",
                    s.notifications.len().to_string(),
                    t.info,
                )),
        )
        .child(rules_panel)
        .child(recent_panel)
}

fn notification_row(t: &Theme, item: &NotificationItem) -> El {
    let accent = match item.severity.to_lowercase().as_str() {
        "critical" | "error" | "danger" => t.danger,
        "warn" | "warning" => t.warn,
        "ok" | "resolved" => t.ok,
        _ => t.info,
    };
    row()
        .w_full()
        .px(12.0)
        .py(8.0)
        .center_y()
        .gap(theme::SPACE_MD)
        .radius(theme::RADIUS_SM)
        .fill(t.surface)
        .border(1.0, t.border)
        .child(ui::status_dot(accent, 8.0))
        .child(
            col()
                .grow(1.0)
                .shrink()
                .gap(2.0)
                .child(text(item.title.clone()).font(theme::FONT_LABEL).color(t.text))
                .child(
                    text(item.message.clone())
                        .font(theme::FONT_CAPTION)
                        .color(t.text_muted),
                ),
        )
        .child(
            text(item.created_at.clone())
                .font(theme::FONT_MONO_SM)
                .color(t.text_subtle),
        )
}

fn sdk_resource_view(
    s: &AppState,
    t: &Theme,
    instance_id: &str,
    collection_id: &str,
    resource_id: &str,
) -> El {
    let instance: Option<&SdkInstance> = s.sdk_instances.iter().find(|i| i.id == instance_id);
    let resource: Option<&ResourceItem> = s.resources.iter().find(|r| r.id == resource_id);

    let breadcrumbs = row()
        .w_full()
        .center_y()
        .gap(theme::SPACE_SM)
        .child(ui::pill(t, format!("instance: {instance_id}"), true))
        .child(icons::chevron_right(12.0, t.text_subtle))
        .child(ui::pill(t, format!("collection: {collection_id}"), false))
        .child(icons::chevron_right(12.0, t.text_subtle))
        .child(ui::pill(t, format!("resource: {resource_id}"), false));

    let instance_panel = ui::frosted_panel(t).w_full().gap(theme::SPACE_SM).child(
        row()
            .center_y()
            .gap(theme::SPACE_SM)
            .child(icons::layers(15.0, t.primary))
            .child(ui::section_title(t, "sdk instance")),
    );
    let instance_panel = match instance {
        Some(inst) => instance_panel
            .child(kv_row(t, "name", &inst.name))
            .child(kv_row(t, "plugin", &inst.plugin_id))
            .child(kv_row(t, "status", &status_label(&inst.status)))
            .child(kv_row(
                t,
                "enabled",
                if inst.enabled { "yes" } else { "no" },
            )),
        None => instance_panel.child(
            text(format!("no loaded metadata for instance \"{instance_id}\""))
                .font(theme::FONT_BODY)
                .color(t.text_muted),
        ),
    };

    let mut resource_panel = ui::frosted_panel(t).w_full().gap(theme::SPACE_SM).child(
        row()
            .center_y()
            .gap(theme::SPACE_SM)
            .child(icons::terminal(15.0, t.info))
            .child(ui::section_title(t, "resource detail")),
    );
    match resource {
        Some(res) => {
            resource_panel = resource_panel
                .child(kv_row(t, "title", &res.title))
                .child(kv_row(t, "kind", &res.kind))
                .child(kv_row(t, "source", &res.source))
                .child(kv_row(t, "updated", &res.updated_at));
            if let Some(map) = res.data.as_object() {
                for (k, v) in map.iter().take(12) {
                    let val = match v {
                        serde_json::Value::String(st) => st.clone(),
                        other => other.to_string(),
                    };
                    resource_panel = resource_panel.child(kv_row(t, k, &val));
                }
            }
        }
        None => {
            resource_panel = resource_panel.child(ui::empty_state(
                t,
                format!("resource \"{resource_id}\" not loaded"),
                "refresh monitoring or open the integration to fetch collection data",
            ));
        }
    }

    col()
        .key("monitoring-sdk-resource")
        .w_full()
        .gap(theme::SPACE_LG)
        .child(page_header(
            s,
            t,
            "sdk resource",
            format!("{instance_id} / {collection_id} / {resource_id}"),
            Some(("monitoring", Route::Monitoring)),
            false,
        ))
        .child(breadcrumbs)
        .child(instance_panel)
        .child(resource_panel)
}

fn kv_row(t: &Theme, key: &str, value: &str) -> El {
    row()
        .w_full()
        .px(10.0)
        .py(6.0)
        .center_y()
        .gap(theme::SPACE_MD)
        .radius(theme::RADIUS_SM)
        .fill(t.surface)
        .border(1.0, t.border)
        .child(
            text(key.to_lowercase())
                .font(theme::FONT_CAPTION)
                .color(t.text_muted)
                .w(120.0)
                .shrink(),
        )
        .child(
            text(if value.is_empty() { "—" } else { value }.to_string())
                .font(theme::FONT_MONO_SM)
                .color(t.text)
                .grow(1.0)
                .shrink(),
        )
}

fn labeled_progress_row(t: &Theme, label: &str, pct: f32, height: f32) -> El {
    let clamped = clamp_pct(pct);
    let fill_color = metric_color(t, clamped);
    row()
        .w_full()
        .center_y()
        .gap(theme::SPACE_SM)
        .child(
            text(label.to_string())
                .font(theme::FONT_CAPTION)
                .color(t.text_muted)
                .w(36.0)
                .shrink(),
        )
        .child(progress_bar(t, clamped, fill_color, height))
        .child(
            text(format!("{clamped:.0}%"))
                .font(theme::FONT_MONO_SM)
                .color(t.text_muted)
                .w(36.0)
                .shrink(),
        )
}

fn progress_bar(t: &Theme, pct: f32, fill_color: Color, height: f32) -> El {
    let clamped = clamp_pct(pct);
    let frac = clamped / 100.0;
    let mut track = row()
        .grow(1.0)
        .shrink()
        .h(height)
        .radius(height * 0.5)
        .fill(t.surface_hover);

    if frac > 0.0 {
        track = track.child(
            el().grow(frac)
                .h(height)
                .radius(height * 0.5)
                .fill(fill_color),
        );
    }
    if frac < 1.0 {
        track = track.child(el().grow(1.0 - frac).h(height));
    }
    track
}

fn uptime_bar_strip(t: &Theme, uptime_pct: f32, status: &str, height: f32) -> El {
    let clamped = clamp_pct(uptime_pct);
    let healthy_count = ((clamped / 100.0) * UPTIME_SEGMENTS as f32).round() as usize;
    let down_slots = UPTIME_SEGMENTS.saturating_sub(healthy_count);
    let latest_color = status_color(t, status);

    let mut strip = row().center_y().gap(2.0).shrink();
    for i in 0..UPTIME_SEGMENTS {
        let color = if i + 1 == UPTIME_SEGMENTS {
            latest_color
        } else if i < down_slots {
            t.danger.alpha(0.75)
        } else if clamped < 99.0 && i == down_slots {
            t.warn.alpha(0.85)
        } else {
            t.ok.alpha(0.85)
        };
        strip = strip.child(el().size(3.5, height).radius(1.5).fill(color));
    }
    strip
}

fn status_badge(label: &str, color: Color) -> El {
    el().h(22.0)
        .px(8.0)
        .center()
        .radius(theme::RADIUS_PILL)
        .fill(color.alpha(0.16))
        .border(1.0, color.alpha(0.38))
        .child(text(label.to_lowercase()).font(theme::FONT_CAPTION).color(color))
        .shrink()
}

fn clamp_pct(pct: f32) -> f32 {
    if pct.is_finite() {
        pct.clamp(0.0, 100.0)
    } else {
        0.0
    }
}

fn status_color(t: &Theme, status: &str) -> Color {
    match status.to_lowercase().as_str() {
        "up" | "healthy" | "online" | "ok" | "active" => t.ok,
        "degraded" | "warning" | "warn" | "slow" => t.warn,
        "down" | "offline" | "error" | "critical" | "failed" => t.danger,
        _ => t.text_subtle,
    }
}

fn status_label(status: &str) -> String {
    let s = status.trim().to_lowercase();
    if s.is_empty() {
        "unknown".to_string()
    } else {
        s
    }
}

fn is_healthy(status: &str) -> bool {
    matches!(
        status.to_lowercase().as_str(),
        "up" | "healthy" | "online" | "ok" | "active"
    )
}

fn is_down(status: &str) -> bool {
    matches!(
        status.to_lowercase().as_str(),
        "down" | "offline" | "error" | "critical" | "failed"
    )
}

fn is_degraded_or_down(status: &str) -> bool {
    is_down(status)
        || matches!(
            status.to_lowercase().as_str(),
            "degraded" | "warning" | "warn" | "slow"
        )
}

fn metric_color(t: &Theme, pct: f32) -> Color {
    if pct >= 90.0 {
        t.danger
    } else if pct >= 75.0 {
        t.warn
    } else {
        t.primary
    }
}

fn format_uptime(secs: u64) -> String {
    let days = secs / 86_400;
    let hours = (secs % 86_400) / 3_600;
    let mins = (secs % 3_600) / 60;
    if days > 0 {
        format!("{days}d {hours}h")
    } else if hours > 0 {
        format!("{hours}h {mins}m")
    } else if mins > 0 {
        format!("{mins}m")
    } else {
        "<1m".to_string()
    }
}

fn format_kbps(kbps: f32) -> String {
    if kbps >= 1024.0 {
        format!("{:.1} mb/s", kbps / 1024.0)
    } else {
        format!("{kbps:.0} kb/s")
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use rune::{Env, Runtime};

    fn sample_state() -> AppState {
        let mut s = AppState::default();
        s.route = Route::Monitoring;
        s.monitoring_hosts.push(MonitoringHost {
            id: "host-1".into(),
            name: "proxmox-01".into(),
            hostname: "pve1.lan".into(),
            status: "healthy".into(),
            cpu_percent: 22.0,
            memory_percent: 58.0,
            disk_percent: 41.0,
            uptime_secs: 90_000,
            os: "debian 12".into(),
        });
        s.live_host_stats.insert(
            "host-1".into(),
            HostLiveStats {
                host_id: "host-1".into(),
                cpu_percent: 48.0,
                memory_percent: 62.0,
                disk_percent: 42.0,
                net_rx_kbps: 1536.0,
                net_tx_kbps: 320.0,
                load_1m: 1.24,
                timestamp: "2026-12-21T22:00:00Z".into(),
            },
        );
        s.monitoring_checks.push(MonitoringCheck {
            id: "chk-1".into(),
            name: "caddy".into(),
            target: "https://dash.lan".into(),
            kind: "http".into(),
            status: "up".into(),
            latency_ms: 24,
            uptime_percent: 99.8,
            last_checked: "just now".into(),
        });
        s
    }

    #[test]
    fn renders_overview_and_navigates_to_host_detail() {
        let env = Env {
            system_dark: true,
            scale: 1.0,
        };
        let mut rt = Runtime::new(sample_state(), crate::root_view, (1280.0, 800.0), env);
        rt.frame(0.0);
        assert!(rt.find("monitoring-overview").is_some());
        assert!(rt.find("monitoring-metrics-strip").is_some());
        assert!(rt.find("host-card-host-1").is_some());
        assert!(rt.find("check-row-chk-1").is_some());

        let (x, y) = rt.find("host-card-host-1").expect("host card");
        rt.pointer_down(x, y);
        rt.pointer_up(x, y);
        rt.frame(1.0 / 60.0);
        assert_eq!(rt.state.route, Route::MonitoringHost("host-1".into()));
        assert!(rt.find("monitoring-host-detail-host-1").is_some());
    }

    #[test]
    fn renders_monitor_detail_and_sdk_resource() {
        let env = Env {
            system_dark: true,
            scale: 1.0,
        };
        let mut s = sample_state();
        s.route = Route::MonitoringDetail("chk-1".into());
        let mut rt = Runtime::new(s, crate::root_view, (1280.0, 800.0), env);
        rt.frame(0.0);
        assert!(rt.find("monitoring-detail-chk-1").is_some());

        let mut s2 = sample_state();
        s2.route = Route::MonitoringSdkResource {
            instance_id: "inst-1".into(),
            collection_id: "nodes".into(),
            resource_id: "res-1".into(),
        };
        let mut rt2 = Runtime::new(s2, crate::root_view, (1280.0, 800.0), env);
        rt2.frame(0.0);
        assert!(rt2.find("monitoring-sdk-resource").is_some());
    }

    #[test]
    fn formats_uptime_and_bandwidth() {
        assert_eq!(format_uptime(90_000), "1d 1h");
        assert_eq!(format_uptime(7_260), "2h 1m");
        assert_eq!(format_uptime(30), "<1m");
        assert_eq!(format_kbps(512.0), "512 kb/s");
        assert_eq!(format_kbps(2048.0), "2.0 mb/s");
    }
}
