//! Browser WebSocket helpers for live activity and monitoring host telemetry.

use crate::state::AppState;
#[cfg(target_arch = "wasm32")]
use crate::state::{ActivityItem, HostLiveStats, NotificationItem};
#[cfg(target_arch = "wasm32")]
use crate::storage;

#[cfg(target_arch = "wasm32")]
pub fn ws_url(path: &str) -> Option<String> {
    let window = web_sys::window()?;
    let loc = window.location();
    let proto = loc.protocol().ok()?;
    let host = loc.host().ok()?;
    let scheme = if proto == "https:" { "wss:" } else { "ws:" };
    let token = storage::get_local(storage::KEY_TOKEN).unwrap_or_default();
    let session_id = storage::ensure_session_id();
    let sep = if path.contains('?') { '&' } else { '?' };
    Some(format!(
        "{scheme}//{host}{path}{sep}token={token}&sessionId={session_id}"
    ))
}

#[cfg(target_arch = "wasm32")]
pub fn connect_activity(handle: rune::AppHandle<AppState>) {
    use wasm_bindgen::JsCast;
    use wasm_bindgen::closure::Closure;

    let Some(url) = ws_url("/api/v1/activity") else {
        return;
    };
    let Ok(ws) = web_sys::WebSocket::new(&url) else {
        return;
    };

    let h_open = handle.clone();
    let on_open = Closure::<dyn FnMut(web_sys::Event)>::new(move |_ev: web_sys::Event| {
        h_open.update_if(|s, _| {
            s.ws_connected = true;
            true
        });
    });
    ws.set_onopen(Some(on_open.as_ref().unchecked_ref()));
    on_open.forget();

    let h_close = handle.clone();
    let on_close = Closure::<dyn FnMut(web_sys::CloseEvent)>::new(move |_ev: web_sys::CloseEvent| {
        h_close.update_if(|s, _| {
            s.ws_connected = false;
            true
        });
    });
    ws.set_onclose(Some(on_close.as_ref().unchecked_ref()));
    on_close.forget();

    let h_err = handle.clone();
    let on_err = Closure::<dyn FnMut(web_sys::ErrorEvent)>::new(move |_ev: web_sys::ErrorEvent| {
        h_err.update_if(|s, _| {
            s.ws_connected = false;
            true
        });
    });
    ws.set_onerror(Some(on_err.as_ref().unchecked_ref()));
    on_err.forget();

    let h_msg = handle;
    let on_msg =
        Closure::<dyn FnMut(web_sys::MessageEvent)>::new(move |ev: web_sys::MessageEvent| {
            let Some(text) = ev.data().as_string() else {
                return;
            };
            let Ok(val) = serde_json::from_str::<serde_json::Value>(&text) else {
                return;
            };
            let event_type = val
                .get("type")
                .and_then(|v| v.as_str())
                .unwrap_or_default()
                .to_string();

            h_msg.update_if(move |s, _| match event_type.as_str() {
                "activity:snapshot" | "activities:changed" => {
                    if let Some(items) = val
                        .get("payload")
                        .or_else(|| val.get("activities"))
                        .and_then(|v| serde_json::from_value::<Vec<ActivityItem>>(v.clone()).ok())
                    {
                        s.activities = items;
                        return true;
                    }
                    false
                }
                "notifications:snapshot" => {
                    if let Some(items) = val
                        .get("payload")
                        .or_else(|| val.get("notifications"))
                        .and_then(|v| {
                            serde_json::from_value::<Vec<NotificationItem>>(v.clone()).ok()
                        })
                    {
                        s.unread_notifications = items.iter().filter(|n| !n.read).count();
                        s.notifications = items;
                        return true;
                    }
                    false
                }
                _ => false,
            });
        });
    ws.set_onmessage(Some(on_msg.as_ref().unchecked_ref()));
    on_msg.forget();
}

#[cfg(not(target_arch = "wasm32"))]
pub fn connect_activity(_handle: rune::AppHandle<AppState>) {}

#[cfg(target_arch = "wasm32")]
pub fn connect_host_stats(host_id: String, handle: rune::AppHandle<AppState>) {
    use wasm_bindgen::JsCast;
    use wasm_bindgen::closure::Closure;

    let path = format!("/api/v1/monitoring/hosts/{host_id}/stats/live");
    let Some(url) = ws_url(&path) else {
        return;
    };
    let Ok(ws) = web_sys::WebSocket::new(&url) else {
        return;
    };

    let on_msg =
        Closure::<dyn FnMut(web_sys::MessageEvent)>::new(move |ev: web_sys::MessageEvent| {
            let Some(text) = ev.data().as_string() else {
                return;
            };
            let Ok(mut stats) = serde_json::from_str::<HostLiveStats>(&text) else {
                return;
            };
            if stats.host_id.is_empty() {
                stats.host_id = host_id.clone();
            }
            let id = stats.host_id.clone();
            handle.update_if(move |s, _| {
                s.live_host_stats.insert(id, stats);
                true
            });
        });
    ws.set_onmessage(Some(on_msg.as_ref().unchecked_ref()));
    on_msg.forget();
}

#[cfg(not(target_arch = "wasm32"))]
pub fn connect_host_stats(_host_id: String, _handle: rune::AppHandle<AppState>) {}
