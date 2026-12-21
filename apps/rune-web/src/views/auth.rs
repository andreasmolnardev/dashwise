//! Authentication views for `Auth`, `AuthLogin`, `AuthSignup`, and `AuthSsoCallback`.
//!
//! Respects `design.md`: frosted centered card over a subtle ambient backdrop,
//! strictly lowercase labels, and no wide letter-spacing.

use rune::{Cx, El, col, el, row, text, text_input};

use crate::icons;
use crate::router::Route;
use crate::state::AppState;
use crate::theme::{self, Theme};
use crate::ui;

#[cfg(target_arch = "wasm32")]
use crate::api::{self, LoginRequest, SignupRequest};
#[cfg(target_arch = "wasm32")]
use crate::net;
#[cfg(target_arch = "wasm32")]
use crate::storage;

pub fn view(s: &AppState, _cx: &mut Cx<AppState>) -> El {
    let t = Theme::resolve(s.dark);

    let card_body = match s.route {
        Route::Auth => auth_landing(s, &t),
        Route::AuthSignup => signup_form(s, &t),
        Route::AuthSsoCallback => sso_callback_view(s, &t),
        _ => login_form(s, &t),
    };

    let card = ui::frosted_panel(&t)
        .key("auth-card")
        .w(400.0)
        .max_w(400.0)
        .padding(theme::SPACE_XL)
        .gap(theme::SPACE_LG)
        .fill(t.surface_elevated)
        .border(1.0, t.border_strong)
        .child(brand_header(s, &t))
        .child(card_body)
        .child(device_status_footer(s, &t));

    // Subtle ambient radial-style glow layers behind the frosted card.
    col()
        .key("auth-backdrop")
        .w_full()
        .h_full()
        .center()
        .fill(t.bg)
        .padding(theme::SPACE_XL)
        .child(
            el().size(520.0, 520.0)
                .radius(260.0)
                .fill(t.bg_accent_top)
                .absolute(140.0, -140.0),
        )
        .child(
            el().size(460.0, 460.0)
                .radius(230.0)
                .fill(t.primary.alpha(if t.dark { 0.06 } else { 0.09 }))
                .absolute(-120.0, 260.0),
        )
        .child(
            el().size(640.0, 420.0)
                .radius(210.0)
                .fill(t.bg_accent_bottom.alpha(if t.dark { 0.35 } else { 0.45 }))
                .absolute(520.0, 380.0),
        )
        .child(card)
}

fn brand_header(s: &AppState, t: &Theme) -> El {
    let instance_name = if s.app_config.instance_name.trim().is_empty() {
        "dashwise".to_string()
    } else {
        s.app_config.instance_name.trim().to_lowercase()
    };

    row()
        .w_full()
        .center_y()
        .gap(theme::SPACE_MD)
        .child(
            el().size(40.0, 40.0)
                .center()
                .radius(theme::RADIUS_MD)
                .fill(t.surface_active)
                .border(1.0, t.primary.alpha(0.35))
                .child(icons::layers(20.0, t.primary)),
        )
        .child(
            col()
                .gap(2.0)
                .child(text(instance_name).font(theme::FONT_TITLE).color(t.text))
                .child(
                    text("homelab dashboard")
                        .font(theme::FONT_CAPTION)
                        .color(t.text_muted),
                ),
        )
}

fn auth_landing(s: &AppState, t: &Theme) -> El {
    let mut actions = col()
        .key("auth-landing")
        .w_full()
        .gap(theme::SPACE_SM)
        .child(
            text("choose how to continue to your workspace.")
                .font(theme::FONT_BODY)
                .color(t.text_muted),
        )
        .child(
            el().h(4.0),
        )
        .child(
            ui::btn_primary(t, "sign in with email")
                .key("auth-landing-login")
                .w_full()
                .h(38.0)
                .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
                    s.auth_error = None;
                    s.set_route(Route::AuthLogin, tx);
                }),
        );

    if s.app_config.signup_enabled {
        actions = actions.child(
            ui::btn_ghost(t, "create account")
                .key("auth-landing-signup")
                .w_full()
                .h(38.0)
                .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
                    s.auth_error = None;
                    s.set_route(Route::AuthSignup, tx);
                }),
        );
    }

    if s.app_config.sso_enabled {
        actions = actions.child(sso_button(t));
    }

    if !s.app_config.signup_enabled {
        actions = actions.child(
            row()
                .w_full()
                .center()
                .pt(theme::SPACE_XS)
                .child(
                    el().role("button")
                        .focusable(true)
                        .key("auth-landing-signup-link")
                        .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
                            s.auth_error = None;
                            s.set_route(Route::AuthSignup, tx);
                        })
                        .child(
                            text("have an invite? create account")
                                .font(theme::FONT_CAPTION)
                                .color(t.text_muted),
                        ),
                ),
        );
    }

    if let Some(err) = &s.auth_error {
        actions = actions.child(error_banner(t, err));
    }

    actions
}

fn login_form(s: &AppState, t: &Theme) -> El {
    let email_input = text_input(&s.auth_email, theme::FONT_BODY)
        .key("auth-email-input")
        .label("email")
        .placeholder("you@example.com", t.text_subtle)
        .color(t.text)
        .on_edit(|s: &mut AppState| &mut s.auth_email);

    let password_input = text_input(&s.auth_password, theme::FONT_BODY)
        .key("auth-password-input")
        .label("password")
        .placeholder("enter your password", t.text_subtle)
        .color(t.text)
        .on_edit(|s: &mut AppState| &mut s.auth_password);

    let totp_input = text_input(&s.auth_totp, theme::FONT_MONO)
        .key("auth-totp-input")
        .label("two-factor or device code")
        .placeholder("optional code", t.text_subtle)
        .color(t.text)
        .on_edit(|s: &mut AppState| &mut s.auth_totp);

    let submit_label = if s.auth_loading {
        "signing in..."
    } else {
        "sign in"
    };

    let mut form = col()
        .key("auth-login-form")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(
            col()
                .gap(4.0)
                .child(text("sign in").font(theme::FONT_HEADING).color(t.text))
                .child(
                    text("access your dashboard, links, and monitoring.")
                        .font(theme::FONT_CAPTION)
                        .color(t.text_muted),
                ),
        )
        .child(field(t, "email", ui::input_box(t, email_input)))
        .child(field(t, "password", ui::input_box(t, password_input)))
        .child(field(
            t,
            "two-factor / device code (optional)",
            ui::input_box(t, totp_input),
        ));

    if let Some(err) = &s.auth_error {
        form = form.child(error_banner(t, err));
    }

    form = form.child(
        ui::btn_primary(t, submit_label)
            .key("auth-login-submit")
            .w_full()
            .h(38.0)
            .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
                submit_login(s, tx);
            }),
    );

    if s.app_config.sso_enabled {
        form = form.child(divider_row(t, "or")).child(sso_button(t));
    }

    form = form.child(mode_toggle_row(
        t,
        "need an account?",
        "sign up",
        "auth-switch-to-signup",
        Route::AuthSignup,
    ));

    form
}

fn signup_form(s: &AppState, t: &Theme) -> El {
    let name_input = text_input(&s.auth_name, theme::FONT_BODY)
        .key("auth-name-input")
        .label("name")
        .placeholder("your name", t.text_subtle)
        .color(t.text)
        .on_edit(|s: &mut AppState| &mut s.auth_name);

    let email_input = text_input(&s.auth_email, theme::FONT_BODY)
        .key("auth-email-input")
        .label("email")
        .placeholder("you@example.com", t.text_subtle)
        .color(t.text)
        .on_edit(|s: &mut AppState| &mut s.auth_email);

    let password_input = text_input(&s.auth_password, theme::FONT_BODY)
        .key("auth-password-input")
        .label("password")
        .placeholder("create a password", t.text_subtle)
        .color(t.text)
        .on_edit(|s: &mut AppState| &mut s.auth_password);

    // Reuses `auth_totp` as the confirm-password buffer while on the signup route.
    let confirm_input = text_input(&s.auth_totp, theme::FONT_BODY)
        .key("auth-confirm-input")
        .label("confirm password")
        .placeholder("repeat your password", t.text_subtle)
        .color(t.text)
        .on_edit(|s: &mut AppState| &mut s.auth_totp);

    let submit_label = if s.auth_loading {
        "creating account..."
    } else {
        "create account"
    };

    let mut form = col()
        .key("auth-signup-form")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(
            col()
                .gap(4.0)
                .child(text("create account").font(theme::FONT_HEADING).color(t.text))
                .child(
                    text("set up your local dashwise credentials.")
                        .font(theme::FONT_CAPTION)
                        .color(t.text_muted),
                ),
        )
        .child(field(t, "name", ui::input_box(t, name_input)))
        .child(field(t, "email", ui::input_box(t, email_input)))
        .child(field(t, "password", ui::input_box(t, password_input)))
        .child(field(t, "confirm password", ui::input_box(t, confirm_input)));

    if let Some(err) = &s.auth_error {
        form = form.child(error_banner(t, err));
    }

    form = form.child(
        ui::btn_primary(t, submit_label)
            .key("auth-signup-submit")
            .w_full()
            .h(38.0)
            .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
                submit_signup(s, tx);
            }),
    );

    if s.app_config.sso_enabled {
        form = form.child(divider_row(t, "or")).child(sso_button(t));
    }

    form = form.child(mode_toggle_row(
        t,
        "already have an account?",
        "sign in",
        "auth-switch-to-login",
        Route::AuthLogin,
    ));

    form
}

fn sso_callback_view(s: &AppState, t: &Theme) -> El {
    let (dot_color, title, subtitle) = if s.is_authenticated() {
        (
            t.ok,
            "single sign-on complete",
            "your session is verified and ready to open.",
        )
    } else if s.auth_error.is_some() {
        (
            t.danger,
            "single sign-on failed",
            "we could not finish signing you in with your identity provider.",
        )
    } else {
        (
            t.primary,
            "completing single sign-on",
            "exchanging your identity provider callback for a dashwise session.",
        )
    };

    let mut content = col()
        .key("auth-sso-callback")
        .w_full()
        .gap(theme::SPACE_MD)
        .child(
            row()
                .w_full()
                .center_y()
                .gap(theme::SPACE_SM)
                .child(icons::shield(18.0, dot_color))
                .child(text(title).font(theme::FONT_HEADING).color(t.text)),
        )
        .child(
            text(subtitle)
                .font(theme::FONT_BODY)
                .color(t.text_muted),
        );

    if let Some(err) = &s.auth_error {
        content = content.child(error_banner(t, err));
    }

    if s.is_authenticated() {
        content = content.child(
            ui::btn_primary(t, "open dashboard")
                .key("auth-sso-open-home")
                .w_full()
                .h(38.0)
                .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
                    s.set_route(Route::Home, tx);
                }),
        );
    }

    content.child(
        ui::btn_ghost(t, "back to sign in")
            .key("auth-sso-back-login")
            .w_full()
            .h(36.0)
            .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
                s.auth_error = None;
                s.set_route(Route::AuthLogin, tx);
            }),
    )
}

fn field(t: &Theme, label: &str, control: El) -> El {
    col()
        .w_full()
        .gap(5.0)
        .child(text(label).font(theme::FONT_LABEL).color(t.text_muted))
        .child(control)
}

fn error_banner(t: &Theme, message: &str) -> El {
    row()
        .key("auth-error-banner")
        .w_full()
        .px(theme::SPACE_MD)
        .py(theme::SPACE_SM)
        .center_y()
        .gap(theme::SPACE_SM)
        .radius(theme::RADIUS_MD)
        .fill(t.danger_bg)
        .border(1.0, t.danger.alpha(0.45))
        .child(ui::status_dot(t.danger, 6.0))
        .child(
            text(message.to_lowercase())
                .font(theme::FONT_CAPTION)
                .color(t.danger),
        )
}

fn sso_button(t: &Theme) -> El {
    ui::btn_ghost(t, "continue with sso")
        .key("auth-sso-button")
        .w_full()
        .h(38.0)
        .gap(theme::SPACE_SM)
        .child(icons::shield(14.0, t.primary))
        .on_press(|s: &mut AppState, tx: &mut rune::Tx| {
            s.auth_error = None;
            s.show_toast("redirecting to single sign-on", false);
            s.set_route(Route::AuthSsoCallback, tx);
        })
}

fn divider_row(t: &Theme, label: &str) -> El {
    row()
        .w_full()
        .center_y()
        .gap(theme::SPACE_SM)
        .child(el().grow(1.0).h(1.0).fill(t.border))
        .child(text(label).font(theme::FONT_CAPTION).color(t.text_subtle))
        .child(el().grow(1.0).h(1.0).fill(t.border))
}

fn mode_toggle_row(
    t: &Theme,
    prompt: &str,
    action_label: &str,
    key: &'static str,
    target: Route,
) -> El {
    row()
        .w_full()
        .center()
        .gap(6.0)
        .pt(theme::SPACE_XS)
        .child(text(prompt).font(theme::FONT_CAPTION).color(t.text_muted))
        .child(
            el().role("button")
                .focusable(true)
                .key(key)
                .on_press(move |s: &mut AppState, tx: &mut rune::Tx| {
                    s.auth_error = None;
                    s.auth_totp = rune::TextEdit::new("");
                    s.set_route(target.clone(), tx);
                })
                .child(
                    text(action_label)
                        .font(theme::FONT_LABEL)
                        .color(t.primary),
                ),
        )
}

fn device_status_footer(s: &AppState, t: &Theme) -> El {
    let has_code = matches!(s.route, Route::AuthLogin) && !s.auth_totp.text.trim().is_empty();

    let (dot_color, label) = if s.is_authenticated() {
        (t.ok, "session active")
    } else if has_code {
        (t.primary, "device code ready")
    } else if s.app_config.sso_enabled {
        (t.info, "sso available")
    } else {
        (t.text_subtle, "local auth")
    };

    row()
        .key("auth-device-status")
        .w_full()
        .pt(theme::SPACE_SM)
        .border_sides([1.0, 0.0, 0.0, 0.0], t.border)
        .center_y()
        .gap(theme::SPACE_SM)
        .child(ui::status_dot(dot_color, 6.0))
        .child(text(label).font(theme::FONT_CAPTION).color(t.text_subtle))
        .child(el().grow(1.0))
        .child(
            text(if s.app_config.version.is_empty() {
                "v0".to_string()
            } else {
                s.app_config.version.to_lowercase()
            })
            .font(theme::FONT_MONO_SM)
            .color(t.text_subtle),
        )
}

fn submit_login(s: &mut AppState, tx: &mut rune::Tx) {
    if s.auth_loading {
        return;
    }

    let email = s.auth_email.text.trim().to_string();
    let password = s.auth_password.text.to_string();
    let totp = s.auth_totp.text.trim().to_string();

    if email.is_empty() || password.is_empty() {
        s.auth_error = Some("email and password are required".to_string());
        return;
    }

    s.auth_error = None;
    s.auth_loading = true;

    #[cfg(target_arch = "wasm32")]
    {
        let Some(handle) = s.handle.clone() else {
            s.auth_loading = false;
            s.auth_error = Some("runtime handle unavailable".to_string());
            return;
        };
        let req = LoginRequest {
            email,
            password,
            totp_code: if totp.is_empty() { None } else { Some(totp) },
        };
        let _ = tx;
        net::spawn_local(async move {
            match api::login(&req).await {
                Ok(resp) => {
                    if !resp.token.is_empty() {
                        storage::set_local(storage::KEY_TOKEN, &resp.token);
                    }
                    if let Some(ref user) = resp.user {
                        if let Ok(raw) = serde_json::to_string(user) {
                            storage::set_local(storage::KEY_USER, &raw);
                        }
                    }
                    handle.update_if(move |st, tx| {
                        st.auth_loading = false;
                        st.auth_error = None;
                        st.token = if resp.token.is_empty() {
                            None
                        } else {
                            Some(resp.token)
                        };
                        if let Some(user) = resp.user {
                            if user.theme.as_deref() == Some("light") {
                                st.dark = false;
                            }
                            st.user = Some(user);
                        }
                        st.auth_password = rune::TextEdit::new("");
                        st.auth_totp = rune::TextEdit::new("");
                        st.show_toast("signed in", false);
                        st.set_route(Route::Home, tx);
                        true
                    });
                }
                Err(err) => {
                    let msg = if err.message.trim().is_empty() {
                        "invalid credentials".to_string()
                    } else {
                        err.message
                    };
                    handle.update_if(move |st, _| {
                        st.auth_loading = false;
                        st.auth_error = Some(msg);
                        true
                    });
                }
            }
        });
    }

    #[cfg(not(target_arch = "wasm32"))]
    {
        let _ = (totp, tx);
        s.auth_loading = false;
        s.auth_error = Some("backend unavailable in native mode".to_string());
    }
}

fn submit_signup(s: &mut AppState, tx: &mut rune::Tx) {
    if s.auth_loading {
        return;
    }

    let name = s.auth_name.text.trim().to_string();
    let email = s.auth_email.text.trim().to_string();
    let password = s.auth_password.text.to_string();
    let confirm = s.auth_totp.text.to_string();

    if name.is_empty() || email.is_empty() || password.is_empty() {
        s.auth_error = Some("name, email, and password are required".to_string());
        return;
    }
    if password != confirm {
        s.auth_error = Some("passwords do not match".to_string());
        return;
    }

    s.auth_error = None;
    s.auth_loading = true;

    #[cfg(target_arch = "wasm32")]
    {
        let Some(handle) = s.handle.clone() else {
            s.auth_loading = false;
            s.auth_error = Some("runtime handle unavailable".to_string());
            return;
        };
        let req = SignupRequest {
            name,
            email,
            password,
        };
        let _ = tx;
        net::spawn_local(async move {
            match api::signup(&req).await {
                Ok(resp) => {
                    if !resp.token.is_empty() {
                        storage::set_local(storage::KEY_TOKEN, &resp.token);
                    }
                    if let Some(ref user) = resp.user {
                        if let Ok(raw) = serde_json::to_string(user) {
                            storage::set_local(storage::KEY_USER, &raw);
                        }
                    }
                    handle.update_if(move |st, tx| {
                        st.auth_loading = false;
                        st.auth_error = None;
                        st.token = if resp.token.is_empty() {
                            None
                        } else {
                            Some(resp.token)
                        };
                        st.user = resp.user;
                        st.auth_password = rune::TextEdit::new("");
                        st.auth_totp = rune::TextEdit::new("");
                        st.show_toast("account created", false);
                        st.set_route(Route::Onboarding, tx);
                        true
                    });
                }
                Err(err) => {
                    let msg = if err.message.trim().is_empty() {
                        "could not create account".to_string()
                    } else {
                        err.message
                    };
                    handle.update_if(move |st, _| {
                        st.auth_loading = false;
                        st.auth_error = Some(msg);
                        true
                    });
                }
            }
        });
    }

    #[cfg(not(target_arch = "wasm32"))]
    {
        let _ = tx;
        s.auth_loading = false;
        s.auth_error = Some("backend unavailable in native mode".to_string());
    }
}

