//! View modules for Dashwise on Rune.
//!
//! Each module exports `pub fn view(s: &AppState, cx: &mut Cx<AppState>) -> El` so feature
//! slices can evolve independently with minimal merge conflicts.

pub mod auth;
pub mod command_bar;
pub mod dashboard;
pub mod frame;
pub mod links;
pub mod monitoring;
pub mod news;
pub mod notifications;
pub mod onboarding;
pub mod settings;
pub mod shell;
pub mod views_app;
pub mod widgets;
