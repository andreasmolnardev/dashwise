//! Vector SVG icons rendered via Rune's `Shape` / `canvas` (zero system symbol fonts needed).

use rune::{Color, El, LineCap, Shape, canvas};

fn icon(d: &str, size: f32, color: Color) -> El {
    let shape = Shape::new()
        .view_box(24.0, 24.0)
        .stroke_svg(d, 1.85, LineCap::Round, color);
    canvas(shape).size(size, size).shrink()
}

pub fn home(size: f32, color: Color) -> El {
    icon(
        "M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
        size,
        color,
    )
}

pub fn grid(size: f32, color: Color) -> El {
    icon(
        "M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z",
        size,
        color,
    )
}

pub fn link(size: f32, color: Color) -> El {
    icon(
        "M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5 M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5",
        size,
        color,
    )
}

pub fn news(size: f32, color: Color) -> El {
    icon(
        "M4 5h13v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z M17 9h3v10a2 2 0 0 1-2 2 M8 9h5 M8 13h5 M8 17h3",
        size,
        color,
    )
}

pub fn activity(size: f32, color: Color) -> El {
    icon("M3 12h4l3-7 4 14 3-7h4", size, color)
}

pub fn bell(size: f32, color: Color) -> El {
    icon(
        "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 7h18s-3 0-3-7 M10 21h4",
        size,
        color,
    )
}

pub fn settings(size: f32, color: Color) -> El {
    icon(
        "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06-2 2-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21h-2.8v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06-2-2 .06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3v-2.8h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06 2-2 .06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3h2.8v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06 2 2-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21v2.8h-.09a1.65 1.65 0 0 0-1.51 1z",
        size,
        color,
    )
}

pub fn search(size: f32, color: Color) -> El {
    icon(
        "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.35-4.35",
        size,
        color,
    )
}

pub fn plus(size: f32, color: Color) -> El {
    icon("M12 5v14 M5 12h14", size, color)
}

pub fn x(size: f32, color: Color) -> El {
    icon("M18 6L6 18 M6 6l12 12", size, color)
}

pub fn check(size: f32, color: Color) -> El {
    icon("M20 6L9 17l-5-5", size, color)
}

pub fn chevron_right(size: f32, color: Color) -> El {
    icon("M9 18l6-6-6-6", size, color)
}

pub fn chevron_left(size: f32, color: Color) -> El {
    icon("M15 18l-6-6 6-6", size, color)
}

pub fn chevron_down(size: f32, color: Color) -> El {
    icon("M6 9l6 6 6-6", size, color)
}

pub fn refresh(size: f32, color: Color) -> El {
    icon(
        "M21 12a9 9 0 1 1-2.64-6.36L21 8 M21 3v5h-5",
        size,
        color,
    )
}

pub fn sun(size: f32, color: Color) -> El {
    icon(
        "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 2v2 M12 20v2 M4.93 4.93l1.41 1.41 M17.66 17.66l1.41 1.41 M2 12h2 M20 12h2 M4.93 19.07l1.41-1.41 M17.66 6.34l1.41-1.41",
        size,
        color,
    )
}

pub fn moon(size: f32, color: Color) -> El {
    icon("M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z", size, color)
}

pub fn user(size: f32, color: Color) -> El {
    icon(
        "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2",
        size,
        color,
    )
}

pub fn logout(size: f32, color: Color) -> El {
    icon(
        "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9",
        size,
        color,
    )
}

pub fn server(size: f32, color: Color) -> El {
    icon(
        "M3 4h18v6H3z M3 14h18v6H3z M7 7h.01 M7 17h.01",
        size,
        color,
    )
}

pub fn cpu(size: f32, color: Color) -> El {
    icon(
        "M6 6h12v12H6z M9 9h6v6H9z M9 2v4 M15 2v4 M9 18v4 M15 18v4 M2 9h4 M2 15h4 M18 9h4 M18 15h4",
        size,
        color,
    )
}

pub fn shield(size: f32, color: Color) -> El {
    icon("M12 3l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z", size, color)
}

pub fn bookmark(size: f32, color: Color) -> El {
    icon("M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z", size, color)
}

pub fn clock(size: f32, color: Color) -> El {
    icon("M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2", size, color)
}

pub fn terminal(size: f32, color: Color) -> El {
    icon("M4 17l6-6-6-6 M12 19h8", size, color)
}

pub fn eye(size: f32, color: Color) -> El {
    icon(
        "M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
        size,
        color,
    )
}

pub fn trash(size: f32, color: Color) -> El {
    icon(
        "M3 6h18 M8 6V4h8v2 M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14",
        size,
        color,
    )
}

pub fn edit(size: f32, color: Color) -> El {
    icon("M12 20h9 M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z", size, color)
}

pub fn external_link(size: f32, color: Color) -> El {
    icon(
        "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6 M15 3h6v6 M10 14L21 3",
        size,
        color,
    )
}

pub fn folder(size: f32, color: Color) -> El {
    icon(
        "M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
        size,
        color,
    )
}

pub fn layers(size: f32, color: Color) -> El {
    icon("M12 2l10 5-10 5-10-5z M2 12l10 5 10-5 M2 17l10 5 10-5", size, color)
}

pub fn sparkles(size: f32, color: Color) -> El {
    icon(
        "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z M19 3v4 M17 5h4",
        size,
        color,
    )
}
