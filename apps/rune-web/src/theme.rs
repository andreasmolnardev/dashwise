//! Dashwise frosted-glass design tokens derived from `design.md`.
//!
//! Never use capitalized text or wide letter-spacing on UI labels.

use rune::Color;
use rune::tok::TextStyle;

/// Frosted panel backdrop blur radius in logical points (`--dw-blur: 12px`).
pub const BLUR_PANEL: f32 = 12.0;
/// Lighter blur for secondary chips/controls.
pub const BLUR_LITE: f32 = 8.0;
/// Modal backdrop blur.
pub const BLUR_MODAL: f32 = 16.0;

/// Radii matching `design.md` (`0.625rem` = `10px`).
pub const RADIUS_SM: f32 = 6.0;
pub const RADIUS_MD: f32 = 10.0;
pub const RADIUS_LG: f32 = 10.0;
pub const RADIUS_XL: f32 = 14.0;
pub const RADIUS_PILL: f32 = 999.0;

/// Spacing scale (logical points).
pub const SPACE_XS: f32 = 4.0;
pub const SPACE_SM: f32 = 8.0;
pub const SPACE_MD: f32 = 12.0;
pub const SPACE_LG: f32 = 16.0;
pub const SPACE_XL: f32 = 24.0;

/// Typography scale (Geist sans / Geist Mono fallback to embedded Inter / IBM Plex Mono on web).
pub const FONT_DISPLAY: TextStyle = TextStyle::new(28.0, 600.0);
pub const FONT_TITLE: TextStyle = TextStyle::new(18.0, 600.0);
pub const FONT_HEADING: TextStyle = TextStyle::new(14.0, 600.0);
pub const FONT_BODY: TextStyle = TextStyle::new(13.0, 400.0);
pub const FONT_LABEL: TextStyle = TextStyle::new(12.0, 500.0);
pub const FONT_CAPTION: TextStyle = TextStyle::new(11.0, 400.0);
pub const FONT_MONO: TextStyle = TextStyle::new(12.0, 500.0).mono();
pub const FONT_MONO_SM: TextStyle = TextStyle::new(11.0, 400.0).mono();

/// Complete resolved theme palette for light or dark mode.
#[derive(Clone, Copy, Debug)]
pub struct Theme {
    pub dark: bool,
    /// Canvas backdrop fill behind wallpaper/frosted surfaces.
    pub bg: Color,
    /// Subtle ambient gradient top/bottom tints.
    pub bg_accent_top: Color,
    pub bg_accent_bottom: Color,
    /// Primary brand accent (`oklch(79.258% 0.14708 222.532)` -> sky/cyan).
    pub primary: Color,
    pub primary_hover: Color,
    pub primary_fg: Color,
    /// Secondary neutral (`oklch(85.142% 0.0001 271.152)`).
    pub secondary: Color,
    /// Frosted surface fill (`rgba(0,0,0,0.35)` dark / `rgba(255,255,255,0.1)` light).
    pub surface: Color,
    pub surface_hover: Color,
    pub surface_active: Color,
    /// Stronger elevated surface (modals, command bar, popovers).
    pub surface_elevated: Color,
    /// Subtle frosted border (`rgba(255,255,255,0.1)` dark / `rgba(255,255,255,0.2)` light).
    pub border: Color,
    pub border_strong: Color,
    /// Text hierarchy.
    pub text: Color,
    pub text_muted: Color,
    pub text_subtle: Color,
    /// Control / input fills.
    pub input_bg: Color,
    pub input_border: Color,
    /// Semantic status colors.
    pub ok: Color,
    pub warn: Color,
    pub danger: Color,
    pub danger_bg: Color,
    pub info: Color,
    /// Drop shadow color for frosted cards.
    pub shadow: Color,
    /// Modal overlay scrim.
    pub scrim: Color,
}

impl Theme {
    pub fn resolve(dark: bool) -> Self {
        if dark {
            Self::dark()
        } else {
            Self::light()
        }
    }

    pub fn dark() -> Self {
        Self {
            dark: true,
            bg: Color::srgb(0x0b0e14),
            bg_accent_top: Color::srgba_u8(56, 189, 248, 22),
            bg_accent_bottom: Color::srgba_u8(15, 23, 42, 180),
            // oklch(79.258% 0.14708 222.532) ≈ #4fd1f5
            primary: Color::srgb(0x4fd1f5),
            primary_hover: Color::srgb(0x73dcf8),
            primary_fg: Color::srgb(0x081018),
            secondary: Color::srgb(0xcfcfcf),
            // frosted-dark: rgba(0, 0, 0, 0.35), border rgba(255, 255, 255, 0.1)
            surface: Color::srgba_u8(0, 0, 0, 90),
            surface_hover: Color::srgba_u8(255, 255, 255, 26),
            surface_active: Color::srgba_u8(79, 209, 245, 42),
            surface_elevated: Color::srgba_u8(15, 19, 28, 218),
            border: Color::srgba_u8(255, 255, 255, 26),
            border_strong: Color::srgba_u8(255, 255, 255, 52),
            text: Color::srgba_u8(255, 255, 255, 240),
            text_muted: Color::srgba_u8(255, 255, 255, 168),
            text_subtle: Color::srgba_u8(255, 255, 255, 112),
            input_bg: Color::srgba_u8(0, 0, 0, 108),
            input_border: Color::srgba_u8(255, 255, 255, 34),
            ok: Color::srgb(0x34d399),
            warn: Color::srgb(0xfbbf24),
            danger: Color::srgb(0xf87171),
            danger_bg: Color::srgba_u8(248, 113, 113, 36),
            info: Color::srgb(0x38bdf8),
            shadow: Color::srgba_u8(0, 0, 0, 72),
            scrim: Color::srgba_u8(0, 0, 0, 132),
        }
    }

    pub fn light() -> Self {
        Self {
            dark: false,
            bg: Color::srgb(0xeaf0f6),
            bg_accent_top: Color::srgba_u8(79, 209, 245, 56),
            bg_accent_bottom: Color::srgba_u8(203, 213, 225, 110),
            primary: Color::srgb(0x0284c7),
            primary_hover: Color::srgb(0x0369a1),
            primary_fg: Color::WHITE,
            secondary: Color::srgb(0x334155),
            // frosted: rgba(255, 255, 255, 0.1), border rgba(255, 255, 255, 0.2)
            surface: Color::srgba_u8(255, 255, 255, 148),
            surface_hover: Color::srgba_u8(255, 255, 255, 198),
            surface_active: Color::srgba_u8(2, 132, 199, 36),
            surface_elevated: Color::srgba_u8(255, 255, 255, 232),
            border: Color::srgba_u8(255, 255, 255, 165),
            border_strong: Color::srgba_u8(15, 23, 42, 46),
            text: Color::srgb(0x0f172a),
            text_muted: Color::srgba_u8(15, 23, 42, 172),
            text_subtle: Color::srgba_u8(15, 23, 42, 116),
            input_bg: Color::srgba_u8(255, 255, 255, 172),
            input_border: Color::srgba_u8(15, 23, 42, 36),
            ok: Color::srgb(0x059669),
            warn: Color::srgb(0xd97706),
            danger: Color::srgb(0xdc2626),
            danger_bg: Color::srgba_u8(220, 38, 38, 28),
            info: Color::srgb(0x0284c7),
            shadow: Color::srgba_u8(15, 23, 42, 28),
            scrim: Color::srgba_u8(15, 23, 42, 92),
        }
    }
}
