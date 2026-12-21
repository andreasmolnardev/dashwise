//! Client-side route enum and URL parsing/formatting matching `apps/web/src/router.tsx`.

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Route {
    Home,
    Page(String),
    Auth,
    AuthLogin,
    AuthSignup,
    AuthSsoCallback,
    Onboarding,
    Frame,
    Links,
    LinksFolder(String),
    AppsLinks,
    AppsLinksFolder(String),
    News,
    NewsFeed(String),
    Monitoring,
    MonitoringNotifications,
    MonitoringHost(String),
    MonitoringDetail(String),
    MonitoringSdkResource {
        instance_id: String,
        collection_id: String,
        resource_id: String,
    },
    Views,
    Settings,
    SettingsGeneral,
    SettingsAccount,
    SettingsAppearance,
    SettingsPages,
    SettingsActivities,
    SettingsIntegrations,
    SettingsSearch,
    SettingsScreensaver,
    SettingsApps,
}

impl Default for Route {
    fn default() -> Self {
        Self::Home
    }
}

impl Route {
    /// Extracts the pathname component from a full URL, relative path, or path with query/hash.
    pub fn extract_path(url: &str) -> &str {
        let s = url.trim();
        let after_scheme = if let Some(idx) = s.find("://") {
            let rest = &s[idx + 3..];
            match rest.find('/') {
                Some(slash) => &rest[slash..],
                None => "/",
            }
        } else {
            s
        };
        let end = after_scheme
            .find(|c| c == '?' || c == '#')
            .unwrap_or(after_scheme.len());
        let p = &after_scheme[..end];
        if p.is_empty() { "/" } else { p }
    }

    pub fn parse(url_or_path: &str) -> Self {
        let path = Self::extract_path(url_or_path);
        let trimmed = path.trim_matches('/');
        if trimmed.is_empty() || trimmed == "home" || trimmed == "app" {
            return Self::Home;
        }
        let segs: Vec<&str> = trimmed.split('/').filter(|s| !s.is_empty()).collect();
        match segs.as_slice() {
            ["app", ..] => Self::Home,
            ["auth"] => Self::Auth,
            ["auth", "login"] => Self::AuthLogin,
            ["auth", "signup"] => Self::AuthSignup,
            ["auth", "sso", "callback"] => Self::AuthSsoCallback,
            ["onboarding"] => Self::Onboarding,
            ["frame"] => Self::Frame,

            ["links"] => Self::Links,
            ["links", "home"] | ["links", "lists"] | ["links", "tags"] => Self::Links,
            ["links", "lists", id] | ["links", "tags", id] | ["links", id] => {
                Self::LinksFolder((*id).to_string())
            }

            ["apps", "links"] => Self::AppsLinks,
            ["apps", "links", "home"]
            | ["apps", "links", "lists"]
            | ["apps", "links", "tags"] => Self::AppsLinks,
            ["apps", "links", "lists", id]
            | ["apps", "links", "tags", id]
            | ["apps", "links", id] => Self::AppsLinksFolder((*id).to_string()),

            ["news"] | ["apps", "news"] => Self::News,
            ["news", feed_id] | ["apps", "news", feed_id] => {
                Self::NewsFeed((*feed_id).to_string())
            }

            ["apps", "monitoring"] => Self::Monitoring,
            ["apps", "monitoring", "notifications"] => Self::MonitoringNotifications,
            ["apps", "monitoring", "hosts", host_id] => {
                Self::MonitoringHost((*host_id).to_string())
            }
            ["apps", "monitoring", "sdk", instance_id, collection_id, resource_id] => {
                Self::MonitoringSdkResource {
                    instance_id: (*instance_id).to_string(),
                    collection_id: (*collection_id).to_string(),
                    resource_id: (*resource_id).to_string(),
                }
            }
            ["apps", "monitoring", monitor_id] => {
                Self::MonitoringDetail((*monitor_id).to_string())
            }

            ["apps", "views"] => Self::Views,

            ["settings"] => Self::Settings,
            ["settings", "general"] => Self::SettingsGeneral,
            ["settings", "account"] => Self::SettingsAccount,
            ["settings", "appearance"] => Self::SettingsAppearance,
            ["settings", "pages"] => Self::SettingsPages,
            ["settings", "activities"] => Self::SettingsActivities,
            ["settings", "integrations"] => Self::SettingsIntegrations,
            ["settings", "search"] => Self::SettingsSearch,
            ["settings", "screensaver"] => Self::SettingsScreensaver,
            ["settings", "apps"] => Self::SettingsApps,

            [page] => Self::Page((*page).to_string()),
            _ => Self::Home,
        }
    }

    pub fn to_path(&self) -> String {
        match self {
            Self::Home => "/home".to_string(),
            Self::Page(slug) => format!("/{slug}"),
            Self::Auth => "/auth".to_string(),
            Self::AuthLogin => "/auth/login".to_string(),
            Self::AuthSignup => "/auth/signup".to_string(),
            Self::AuthSsoCallback => "/auth/sso/callback".to_string(),
            Self::Onboarding => "/onboarding".to_string(),
            Self::Frame => "/frame".to_string(),
            Self::Links => "/links".to_string(),
            Self::LinksFolder(id) => format!("/links/lists/{id}"),
            Self::AppsLinks => "/apps/links".to_string(),
            Self::AppsLinksFolder(id) => format!("/apps/links/lists/{id}"),
            Self::News => "/apps/news".to_string(),
            Self::NewsFeed(id) => format!("/apps/news/{id}"),
            Self::Monitoring => "/apps/monitoring".to_string(),
            Self::MonitoringNotifications => "/apps/monitoring/notifications".to_string(),
            Self::MonitoringHost(id) => format!("/apps/monitoring/hosts/{id}"),
            Self::MonitoringDetail(id) => format!("/apps/monitoring/{id}"),
            Self::MonitoringSdkResource {
                instance_id,
                collection_id,
                resource_id,
            } => format!("/apps/monitoring/sdk/{instance_id}/{collection_id}/{resource_id}"),
            Self::Views => "/apps/views".to_string(),
            Self::Settings => "/settings".to_string(),
            Self::SettingsGeneral => "/settings/general".to_string(),
            Self::SettingsAccount => "/settings/account".to_string(),
            Self::SettingsAppearance => "/settings/appearance".to_string(),
            Self::SettingsPages => "/settings/pages".to_string(),
            Self::SettingsActivities => "/settings/activities".to_string(),
            Self::SettingsIntegrations => "/settings/integrations".to_string(),
            Self::SettingsSearch => "/settings/search".to_string(),
            Self::SettingsScreensaver => "/settings/screensaver".to_string(),
            Self::SettingsApps => "/settings/apps".to_string(),
        }
    }

    pub fn is_auth_route(&self) -> bool {
        matches!(
            self,
            Self::Auth | Self::AuthLogin | Self::AuthSignup | Self::AuthSsoCallback
        )
    }

    pub fn is_settings_route(&self) -> bool {
        matches!(
            self,
            Self::Settings
                | Self::SettingsGeneral
                | Self::SettingsAccount
                | Self::SettingsAppearance
                | Self::SettingsPages
                | Self::SettingsActivities
                | Self::SettingsIntegrations
                | Self::SettingsSearch
                | Self::SettingsScreensaver
                | Self::SettingsApps
        )
    }

    pub fn nav_key(&self) -> &'static str {
        match self {
            Self::Home | Self::Page(_) => "home",
            Self::Links | Self::LinksFolder(_) | Self::AppsLinks | Self::AppsLinksFolder(_) => {
                "links"
            }
            Self::News | Self::NewsFeed(_) => "news",
            Self::Monitoring
            | Self::MonitoringNotifications
            | Self::MonitoringHost(_)
            | Self::MonitoringDetail(_)
            | Self::MonitoringSdkResource { .. } => "monitoring",
            Self::Views => "views",
            r if r.is_settings_route() => "settings",
            _ => "",
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_core_and_full_urls() {
        assert_eq!(Route::parse("/"), Route::Home);
        assert_eq!(Route::parse("/home"), Route::Home);
        assert_eq!(Route::parse("https://dash.local/home?edit=1"), Route::Home);
        assert_eq!(Route::parse("/homelab"), Route::Page("homelab".into()));
        assert_eq!(Route::parse("/auth"), Route::Auth);
        assert_eq!(Route::parse("/auth/login"), Route::AuthLogin);
        assert_eq!(Route::parse("/auth/signup"), Route::AuthSignup);
        assert_eq!(Route::parse("/auth/sso/callback?code=abc"), Route::AuthSsoCallback);
        assert_eq!(Route::parse("/onboarding"), Route::Onboarding);
        assert_eq!(Route::parse("/frame"), Route::Frame);
    }

    #[test]
    fn parses_apps_and_monitoring_routes() {
        assert_eq!(Route::parse("/links"), Route::Links);
        assert_eq!(Route::parse("/links/lists/work"), Route::LinksFolder("work".into()));
        assert_eq!(Route::parse("/apps/links"), Route::AppsLinks);
        assert_eq!(
            Route::parse("/apps/links/lists/media"),
            Route::AppsLinksFolder("media".into())
        );
        assert_eq!(Route::parse("/news"), Route::News);
        assert_eq!(Route::parse("/apps/news/tech"), Route::NewsFeed("tech".into()));
        assert_eq!(Route::parse("/apps/monitoring"), Route::Monitoring);
        assert_eq!(
            Route::parse("/apps/monitoring/notifications"),
            Route::MonitoringNotifications
        );
        assert_eq!(
            Route::parse("/apps/monitoring/hosts/node-1"),
            Route::MonitoringHost("node-1".into())
        );
        assert_eq!(
            Route::parse("/apps/monitoring/mon-42"),
            Route::MonitoringDetail("mon-42".into())
        );
        assert_eq!(
            Route::parse("/apps/monitoring/sdk/inst/coll/res"),
            Route::MonitoringSdkResource {
                instance_id: "inst".into(),
                collection_id: "coll".into(),
                resource_id: "res".into(),
            }
        );
        assert_eq!(Route::parse("/apps/views"), Route::Views);
    }

    #[test]
    fn round_trips_settings_routes() {
        let all = vec![
            Route::Settings,
            Route::SettingsGeneral,
            Route::SettingsAccount,
            Route::SettingsAppearance,
            Route::SettingsPages,
            Route::SettingsActivities,
            Route::SettingsIntegrations,
            Route::SettingsSearch,
            Route::SettingsScreensaver,
            Route::SettingsApps,
        ];
        for r in all {
            assert_eq!(Route::parse(&r.to_path()), r);
            assert!(r.is_settings_route());
        }
    }
}
