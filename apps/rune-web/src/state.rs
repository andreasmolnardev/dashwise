//! Shared application state for `dashwise-rune-web`.

use rune::TextEdit;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

use crate::router::Route;

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct UserInfo {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub email: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub role: String,
    #[serde(default)]
    pub theme: Option<String>,
    #[serde(default)]
    pub wallpaper_url: Option<String>,
    #[serde(default)]
    pub link_tile_layout: Option<String>,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct AppConfig {
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub instance_name: String,
    #[serde(default)]
    pub version: String,
    #[serde(default)]
    pub sso_enabled: bool,
    #[serde(default)]
    pub signup_enabled: bool,
    #[serde(default)]
    pub backend_url: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct Toast {
    pub message: String,
    pub is_error: bool,
    pub id: u64,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct DashboardPage {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub slug: String,
    #[serde(default)]
    pub icon: String,
    #[serde(default)]
    pub order: i32,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct WidgetItem {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub page_id: String,
    #[serde(default)]
    pub kind: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub order: i32,
    #[serde(default)]
    pub span: i32,
    #[serde(default)]
    pub config: serde_json::Value,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct LinkItem {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub icon: String,
    #[serde(default)]
    pub group_id: String,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub pinned: bool,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct LinkGroup {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub icon: String,
    #[serde(default)]
    pub count: usize,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct SavedView {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub resource_type: String,
    #[serde(default)]
    pub filter: serde_json::Value,
    #[serde(default)]
    pub count: usize,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct ResourceItem {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub kind: String,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub subtitle: String,
    #[serde(default)]
    pub source: String,
    #[serde(default)]
    pub updated_at: String,
    #[serde(default)]
    pub data: serde_json::Value,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct NewsFeed {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub unread_count: usize,
    #[serde(default)]
    pub folder: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct NewsArticle {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub feed_id: String,
    #[serde(default)]
    pub feed_title: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub summary: String,
    #[serde(default)]
    pub published_at: String,
    #[serde(default)]
    pub read: bool,
    #[serde(default)]
    pub saved: bool,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct NotificationItem {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub message: String,
    #[serde(default)]
    pub severity: String,
    #[serde(default)]
    pub source: String,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub read: bool,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct MonitoringHost {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub hostname: String,
    #[serde(default)]
    pub status: String,
    #[serde(default)]
    pub cpu_percent: f32,
    #[serde(default)]
    pub memory_percent: f32,
    #[serde(default)]
    pub disk_percent: f32,
    #[serde(default)]
    pub uptime_secs: u64,
    #[serde(default)]
    pub os: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct MonitoringCheck {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub target: String,
    #[serde(default)]
    pub kind: String,
    #[serde(default)]
    pub status: String,
    #[serde(default)]
    pub latency_ms: u32,
    #[serde(default)]
    pub uptime_percent: f32,
    #[serde(default)]
    pub last_checked: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct HostLiveStats {
    #[serde(default)]
    pub host_id: String,
    #[serde(default)]
    pub cpu_percent: f32,
    #[serde(default)]
    pub memory_percent: f32,
    #[serde(default)]
    pub disk_percent: f32,
    #[serde(default)]
    pub net_rx_kbps: f32,
    #[serde(default)]
    pub net_tx_kbps: f32,
    #[serde(default)]
    pub load_1m: f32,
    #[serde(default)]
    pub timestamp: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct ShortcutItem {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub label: String,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub icon: String,
    #[serde(default)]
    pub group: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct IntegrationItem {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub kind: String,
    #[serde(default)]
    pub enabled: bool,
    #[serde(default)]
    pub status: String,
    #[serde(default)]
    pub version: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct SdkInstance {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub plugin_id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub enabled: bool,
    #[serde(default)]
    pub status: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct ActivityItem {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub kind: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub subtitle: String,
    #[serde(default)]
    pub timestamp: String,
    #[serde(default)]
    pub source: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct WallpaperItem {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub active: bool,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct BuildInfo {
    #[serde(default)]
    pub version: String,
    #[serde(default)]
    pub commit: String,
    #[serde(default)]
    pub build_date: String,
    #[serde(default)]
    pub go_version: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct RetentionSettings {
    #[serde(default)]
    pub activity_days: u32,
    #[serde(default)]
    pub monitoring_days: u32,
    #[serde(default)]
    pub notifications_days: u32,
    #[serde(default)]
    pub news_days: u32,
}

/// Top-level owned Rune application state.
pub struct AppState {
    // Navigation & shell chrome
    pub route: Route,
    pub dark: bool,
    pub sidebar_collapsed: bool,
    pub command_bar_open: bool,
    pub toast: Option<Toast>,
    pub next_toast_id: u64,
    pub selected_nav: String,
    pub edit_mode: bool,

    // Auth & session
    pub token: Option<String>,
    pub session_id: String,
    pub user: Option<UserInfo>,
    pub auth_loading: bool,
    pub auth_error: Option<String>,
    pub app_config: AppConfig,

    // Domain collections
    pub pages: Vec<DashboardPage>,
    pub active_page_id: String,
    pub widgets: Vec<WidgetItem>,
    pub links: Vec<LinkItem>,
    pub link_groups: Vec<LinkGroup>,
    pub views: Vec<SavedView>,
    pub resources: Vec<ResourceItem>,
    pub news_feeds: Vec<NewsFeed>,
    pub news_articles: Vec<NewsArticle>,
    pub saved_articles: Vec<NewsArticle>,
    pub notifications: Vec<NotificationItem>,
    pub unread_notifications: usize,
    pub monitoring_hosts: Vec<MonitoringHost>,
    pub monitoring_checks: Vec<MonitoringCheck>,
    pub live_host_stats: HashMap<String, HostLiveStats>,
    pub shortcuts: Vec<ShortcutItem>,
    pub integrations: Vec<IntegrationItem>,
    pub sdk_instances: Vec<SdkInstance>,
    pub activities: Vec<ActivityItem>,
    pub wallpapers: Vec<WallpaperItem>,

    // Inputs / editors (retained across frames via `.key(...)`)
    pub auth_email: TextEdit,
    pub auth_password: TextEdit,
    pub auth_name: TextEdit,
    pub auth_totp: TextEdit,
    pub command_query: TextEdit,
    pub search_query: TextEdit,
    pub link_title_input: TextEdit,
    pub link_url_input: TextEdit,
    pub link_desc_input: TextEdit,
    pub settings_input_a: TextEdit,
    pub settings_input_b: TextEdit,
    pub notes_filter: TextEdit,

    // Status & metadata
    pub loading: bool,
    pub error: Option<String>,
    pub ws_connected: bool,
    pub build_info: BuildInfo,
    pub retention_settings: RetentionSettings,

    // Handle for async callbacks on wasm32
    #[cfg(target_arch = "wasm32")]
    pub handle: Option<rune::AppHandle<AppState>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            route: Route::Home,
            dark: true,
            sidebar_collapsed: false,
            command_bar_open: false,
            toast: None,
            next_toast_id: 1,
            selected_nav: "home".to_string(),
            edit_mode: false,

            token: None,
            session_id: String::new(),
            user: None,
            auth_loading: false,
            auth_error: None,
            app_config: AppConfig {
                title: "dashwise".to_string(),
                instance_name: "dashwise".to_string(),
                ..AppConfig::default()
            },

            pages: Vec::new(),
            active_page_id: String::new(),
            widgets: Vec::new(),
            links: Vec::new(),
            link_groups: Vec::new(),
            views: Vec::new(),
            resources: Vec::new(),
            news_feeds: Vec::new(),
            news_articles: Vec::new(),
            saved_articles: Vec::new(),
            notifications: Vec::new(),
            unread_notifications: 0,
            monitoring_hosts: Vec::new(),
            monitoring_checks: Vec::new(),
            live_host_stats: HashMap::new(),
            shortcuts: Vec::new(),
            integrations: Vec::new(),
            sdk_instances: Vec::new(),
            activities: Vec::new(),
            wallpapers: Vec::new(),

            auth_email: TextEdit::new(""),
            auth_password: TextEdit::new(""),
            auth_name: TextEdit::new(""),
            auth_totp: TextEdit::new(""),
            command_query: TextEdit::new(""),
            search_query: TextEdit::new(""),
            link_title_input: TextEdit::new(""),
            link_url_input: TextEdit::new(""),
            link_desc_input: TextEdit::new(""),
            settings_input_a: TextEdit::new(""),
            settings_input_b: TextEdit::new(""),
            notes_filter: TextEdit::new(""),

            loading: false,
            error: None,
            ws_connected: false,
            build_info: BuildInfo::default(),
            retention_settings: RetentionSettings::default(),

            #[cfg(target_arch = "wasm32")]
            handle: None,
        }
    }
}

impl AppState {
    pub fn set_route(&mut self, route: Route, tx: &mut rune::Tx) {
        let path = route.to_path();
        self.selected_nav = route.nav_key().to_string();
        self.route = route;
        let _ = tx.push_url(&path);
    }

    pub fn show_toast(&mut self, message: impl Into<String>, is_error: bool) {
        let id = self.next_toast_id;
        self.next_toast_id = self.next_toast_id.wrapping_add(1);
        self.toast = Some(Toast {
            message: message.into(),
            is_error,
            id,
        });
    }

    pub fn clear_toast(&mut self) {
        self.toast = None;
    }

    pub fn is_authenticated(&self) -> bool {
        self.token.as_deref().is_some_and(|t| !t.is_empty())
    }
}
