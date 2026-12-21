//! Typed API request/response DTOs and endpoint wrappers over `crate::net`.

use serde::{Deserialize, Serialize};

use crate::net::{self, ApiError};
use crate::state::{
    AppConfig, BuildInfo, DashboardPage, IntegrationItem, LinkGroup, LinkItem, MonitoringCheck,
    MonitoringHost, NewsArticle, NewsFeed, NotificationItem, ResourceItem, RetentionSettings,
    SavedView, SdkInstance, ShortcutItem, UserInfo, WidgetItem,
};

#[derive(Clone, Debug, Serialize)]
pub struct LoginRequest {
    pub email: String,
    pub password: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub totp_code: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
pub struct SignupRequest {
    pub name: String,
    pub email: String,
    pub password: String,
}

#[derive(Clone, Debug, Default, Deserialize)]
pub struct AuthResponse {
    #[serde(default)]
    pub token: String,
    #[serde(default)]
    pub user: Option<UserInfo>,
}

#[derive(Clone, Debug, Default, Deserialize)]
pub struct GenericOk {
    #[serde(default)]
    pub ok: bool,
    #[serde(default)]
    pub message: String,
}

pub async fn get_app_config() -> Result<AppConfig, ApiError> {
    net::get_json("/appConfig").await
}

pub async fn login(req: &LoginRequest) -> Result<AuthResponse, ApiError> {
    net::post_json("/auth/login", req).await
}

pub async fn signup(req: &SignupRequest) -> Result<AuthResponse, ApiError> {
    net::post_json("/auth/signup", req).await
}

pub async fn get_me() -> Result<UserInfo, ApiError> {
    net::get_json("/auth/me").await
}

pub async fn get_pages() -> Result<Vec<DashboardPage>, ApiError> {
    net::get_json("/pages").await
}

pub async fn get_widgets(page_id: &str) -> Result<Vec<WidgetItem>, ApiError> {
    let path = if page_id.is_empty() {
        "/widgets".to_string()
    } else {
        format!("/widgets?pageId={page_id}")
    };
    net::get_json(&path).await
}

pub async fn get_links() -> Result<Vec<LinkItem>, ApiError> {
    net::get_json("/links").await
}

pub async fn get_link_groups() -> Result<Vec<LinkGroup>, ApiError> {
    net::get_json("/links/groups").await
}

pub async fn get_views() -> Result<Vec<SavedView>, ApiError> {
    net::get_json("/views").await
}

pub async fn get_resources(query: &str) -> Result<Vec<ResourceItem>, ApiError> {
    let path = if query.trim().is_empty() {
        "/resources".to_string()
    } else {
        format!("/resources?q={}", query.trim())
    };
    net::get_json(&path).await
}

pub async fn get_news_feeds() -> Result<Vec<NewsFeed>, ApiError> {
    net::get_json("/news/feeds").await
}

pub async fn get_news_articles(feed_id: Option<&str>) -> Result<Vec<NewsArticle>, ApiError> {
    let path = match feed_id {
        Some(id) if !id.is_empty() => format!("/news/articles?feedId={id}"),
        _ => "/news/articles".to_string(),
    };
    net::get_json(&path).await
}

pub async fn get_notifications() -> Result<Vec<NotificationItem>, ApiError> {
    net::get_json("/notifications").await
}

pub async fn get_monitoring_hosts() -> Result<Vec<MonitoringHost>, ApiError> {
    net::get_json("/monitoring/hosts").await
}

pub async fn get_monitoring_checks() -> Result<Vec<MonitoringCheck>, ApiError> {
    net::get_json("/monitoring/checks").await
}

pub async fn get_shortcuts() -> Result<Vec<ShortcutItem>, ApiError> {
    net::get_json("/shortcuts").await
}

pub async fn get_integrations() -> Result<Vec<IntegrationItem>, ApiError> {
    net::get_json("/integrations").await
}

pub async fn get_sdk_instances() -> Result<Vec<SdkInstance>, ApiError> {
    net::get_json("/sdk-integrations").await
}

pub async fn get_build_info() -> Result<BuildInfo, ApiError> {
    net::get_json("/system/build-info").await
}

pub async fn get_retention_settings() -> Result<RetentionSettings, ApiError> {
    net::get_json("/system/retention").await
}

pub async fn trigger_pull_icons() -> Result<GenericOk, ApiError> {
    net::post_json("/jobs/pullIcons", &serde_json::json!({})).await
}
