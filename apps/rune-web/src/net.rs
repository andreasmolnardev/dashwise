//! HTTP fetch helpers using `web_sys::Window::fetch` on `wasm32` and stubs on native.

use serde::Serialize;
use serde::de::DeserializeOwned;

use crate::storage;

pub const API_BASE: &str = "/api/v1";

#[derive(Clone, Debug)]
pub struct ApiError {
    pub status: u16,
    pub message: String,
}

impl ApiError {
    pub fn new(status: u16, message: impl Into<String>) -> Self {
        Self {
            status,
            message: message.into(),
        }
    }

    pub fn is_unauthorized(&self) -> bool {
        self.status == 401
    }
}

impl std::fmt::Display for ApiError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        if self.status > 0 {
            write!(f, "HTTP {}: {}", self.status, self.message)
        } else {
            f.write_str(&self.message)
        }
    }
}

pub fn build_url(path: &str) -> String {
    if path.starts_with("http://") || path.starts_with("https://") {
        path.to_string()
    } else if path.starts_with("/api/") {
        path.to_string()
    } else if path.starts_with('/') {
        format!("{API_BASE}{path}")
    } else {
        format!("{API_BASE}/{path}")
    }
}

#[cfg(target_arch = "wasm32")]
pub async fn api_request(
    method: &str,
    path: &str,
    body: Option<String>,
) -> Result<String, ApiError> {
    use js_sys::futures::JsFuture;
    use wasm_bindgen::JsCast;
    use wasm_bindgen::JsValue;

    let window = web_sys::window().ok_or_else(|| ApiError::new(0, "no browser window"))?;
    let headers = web_sys::Headers::new()
        .map_err(|e| ApiError::new(0, format!("headers error: {e:?}")))?;
    let _ = headers.set("Accept", "application/json");
    if body.is_some() {
        let _ = headers.set("Content-Type", "application/json");
    }
    if let Some(token) = storage::get_local(storage::KEY_TOKEN).filter(|t| !t.is_empty()) {
        let _ = headers.set("Authorization", &format!("Bearer {token}"));
    }
    let session_id = storage::ensure_session_id();
    let _ = headers.set("X-Session-Id", &session_id);
    let _ = headers.set("X-Client-Type", "browser");

    let init = web_sys::RequestInit::new();
    init.set_method(method);
    init.set_mode(web_sys::RequestMode::SameOrigin);
    init.set_headers_headers(&headers);
    if let Some(ref payload) = body {
        init.set_body(&JsValue::from_str(payload));
    }

    let url = build_url(path);
    let promise = window.fetch_with_str_and_init(&url, &init);
    let resp: web_sys::Response = JsFuture::from(promise)
        .await
        .map_err(|e| ApiError::new(0, format!("request failed: {e:?}")))?
        .dyn_into()
        .map_err(|_| ApiError::new(0, "unexpected fetch response"))?;

    let status = resp.status();
    let text_promise = resp
        .text()
        .map_err(|e| ApiError::new(status, format!("read body failed: {e:?}")))?;
    let text = JsFuture::from(text_promise)
        .await
        .map_err(|e| ApiError::new(status, format!("body await failed: {e:?}")))?
        .as_string()
        .unwrap_or_default();

    if !resp.ok() {
        return Err(ApiError::new(status, text));
    }
    Ok(text)
}

#[cfg(not(target_arch = "wasm32"))]
pub async fn api_request(
    method: &str,
    path: &str,
    _body: Option<String>,
) -> Result<String, ApiError> {
    let _ = storage::KEY_TOKEN;
    Err(ApiError::new(
        0,
        format!("network unavailable on native target ({method} {path})"),
    ))
}

pub async fn get_json<T: DeserializeOwned>(path: &str) -> Result<T, ApiError> {
    let raw = api_request("GET", path, None).await?;
    serde_json::from_str(&raw).map_err(|e| ApiError::new(0, format!("json parse error: {e}")))
}

pub async fn post_json<B: Serialize, T: DeserializeOwned>(
    path: &str,
    payload: &B,
) -> Result<T, ApiError> {
    let body = serde_json::to_string(payload)
        .map_err(|e| ApiError::new(0, format!("json encode error: {e}")))?;
    let raw = api_request("POST", path, Some(body)).await?;
    serde_json::from_str(&raw).map_err(|e| ApiError::new(0, format!("json parse error: {e}")))
}

pub async fn put_json<B: Serialize, T: DeserializeOwned>(
    path: &str,
    payload: &B,
) -> Result<T, ApiError> {
    let body = serde_json::to_string(payload)
        .map_err(|e| ApiError::new(0, format!("json encode error: {e}")))?;
    let raw = api_request("PUT", path, Some(body)).await?;
    serde_json::from_str(&raw).map_err(|e| ApiError::new(0, format!("json parse error: {e}")))
}

pub async fn delete_json<T: DeserializeOwned>(path: &str) -> Result<T, ApiError> {
    let raw = api_request("DELETE", path, None).await?;
    serde_json::from_str(&raw).map_err(|e| ApiError::new(0, format!("json parse error: {e}")))
}

/// Spawns an async task on the browser microtask executor (no-op on native).
pub fn spawn_local<F>(fut: F)
where
    F: std::future::Future<Output = ()> + 'static,
{
    #[cfg(target_arch = "wasm32")]
    {
        js_sys::futures::spawn_local(fut);
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        let _ = fut;
    }
}
