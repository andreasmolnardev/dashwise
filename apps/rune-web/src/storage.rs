//! Browser `localStorage` / `sessionStorage` helpers matching `apps/web` storage keys.
//!
//! Uses `web_sys` on `wasm32` and a thread-local in-memory map on native targets.

pub const KEY_TOKEN: &str = "dashwise_token";
pub const KEY_USER: &str = "dashwise_user";
pub const KEY_SESSION_ID: &str = "dashwise_session_id";
pub const KEY_BOOTED: &str = "dashwise:booted";

#[cfg(target_arch = "wasm32")]
fn local_storage() -> Option<web_sys::Storage> {
    web_sys::window()?.local_storage().ok().flatten()
}

#[cfg(target_arch = "wasm32")]
fn session_storage() -> Option<web_sys::Storage> {
    web_sys::window()?.session_storage().ok().flatten()
}

#[cfg(not(target_arch = "wasm32"))]
mod native_store {
    use std::cell::RefCell;
    use std::collections::HashMap;

    thread_local! {
        pub static LOCAL: RefCell<HashMap<String, String>> = RefCell::new(HashMap::new());
        pub static SESSION: RefCell<HashMap<String, String>> = RefCell::new(HashMap::new());
    }
}

pub fn get_local(key: &str) -> Option<String> {
    #[cfg(target_arch = "wasm32")]
    {
        local_storage()?.get_item(key).ok().flatten()
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        native_store::LOCAL.with(|m| m.borrow().get(key).cloned())
    }
}

pub fn set_local(key: &str, value: &str) {
    #[cfg(target_arch = "wasm32")]
    {
        if let Some(st) = local_storage() {
            let _ = st.set_item(key, value);
        }
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        native_store::LOCAL.with(|m| {
            m.borrow_mut().insert(key.to_string(), value.to_string());
        });
    }
}

pub fn remove_local(key: &str) {
    #[cfg(target_arch = "wasm32")]
    {
        if let Some(st) = local_storage() {
            let _ = st.remove_item(key);
        }
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        native_store::LOCAL.with(|m| {
            m.borrow_mut().remove(key);
        });
    }
}

pub fn get_session(key: &str) -> Option<String> {
    #[cfg(target_arch = "wasm32")]
    {
        session_storage()?.get_item(key).ok().flatten()
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        native_store::SESSION.with(|m| m.borrow().get(key).cloned())
    }
}

pub fn set_session(key: &str, value: &str) {
    #[cfg(target_arch = "wasm32")]
    {
        if let Some(st) = session_storage() {
            let _ = st.set_item(key, value);
        }
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        native_store::SESSION.with(|m| {
            m.borrow_mut().insert(key.to_string(), value.to_string());
        });
    }
}

pub fn ensure_session_id() -> String {
    if let Some(existing) = get_local(KEY_SESSION_ID).filter(|s| !s.is_empty()) {
        return existing;
    }
    let id = generate_session_id();
    set_local(KEY_SESSION_ID, &id);
    id
}

fn generate_session_id() -> String {
    #[cfg(target_arch = "wasm32")]
    {
        let now = js_sys::Date::now() as u64;
        let rand = (js_sys::Math::random() * 1_000_000_000.0) as u64;
        format!("web-{now:x}-{rand:x}")
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        "native-session".to_string()
    }
}
