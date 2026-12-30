use crate::state::schema::FindMatchMode;

/// Quote a string as an NSS single-quoted literal (verbatim backslashes, supports `@` interpolation per Lexer.cpp).
/// Falls back to double-quoted string when the value itself contains a single quote.
pub fn quote_single(value: &str) -> String {
    if !value.contains('\'') && !value.contains('\n') && !value.contains('\r') {
        format!("'{value}'")
    } else {
        quote_double(value)
    }
}

/// Quote a string as an NSS double-quoted literal (supports backslash escapes, no `@` interpolation per Lexer.cpp).
pub fn quote_double(value: &str) -> String {
    let escaped = value
        .replace('\\', "\\\\")
        .replace('"', "\\\"")
        .replace('\r', "")
        .replace('\n', "\\n")
        .replace('\t', "\\t");
    format!("\"{escaped}\"")
}

/// Quote a raw string literal with backticks when available (great for Windows paths & commands).
pub fn quote_backtick(value: &str) -> String {
    if !value.contains('`') && !value.contains('\n') && !value.contains('\r') {
        format!("`{value}`")
    } else if !value.contains('\'') && !value.contains('\n') && !value.contains('\r') {
        format!("'{value}'")
    } else {
        quote_double(value)
    }
}

/// Smart quote: in Nilesoft Shell, `'...'` and `` `...` `` interpolate `@` and `%var%`,
/// while `"..."` is escape-processed without interpolation.
pub fn quote_smart(value: &str) -> String {
    if (value.contains('@') || value.contains('%')) && !value.contains('\'') {
        format!("'{value}'")
    } else if !value.contains('\'') && !value.contains('\n') && !value.contains('\r') {
        format!("'{value}'")
    } else {
        quote_double(value)
    }
}

/// Format a color literal (#rgb, #rrggbb, color.name, auto, transparent) safely.
pub fn format_color(value: &str) -> String {
    let v = value.trim();
    if v.is_empty() || v.eq_ignore_ascii_case("auto") {
        return "auto".to_string();
    }
    if v.eq_ignore_ascii_case("transparent") || v.eq_ignore_ascii_case("none") {
        return "color.transparent".to_string();
    }
    if v.starts_with('#') || v.starts_with("color.") || v.starts_with("0x") {
        return v.to_string();
    }
    if v.starts_with("theme.") || v.starts_with("image.") {
        return v.to_string();
    }
    format!("color.{v}")
}

/// Format a 4-side padding/margin box shorthand: [left, top, right, bottom].
pub fn format_box(vals: [i32; 4]) -> String {
    let [l, t, r, b] = vals;
    if l == t && t == r && r == b {
        format!("{l}")
    } else if l == r && t == b {
        format!("[{l}, {t}]")
    } else {
        format!("[{l}, {t}, {r}, {b}]")
    }
}

/// Format Shell `type="..."` pipe expression from include and exclude FSO types.
pub fn format_fso_pipe(include: &[String], exclude: &[String]) -> Option<String> {
    let mut parts: Vec<String> = Vec::new();
    for item in include {
        let trimmed = item.trim();
        if !trimmed.is_empty() {
            parts.push(trimmed.to_string());
        }
    }
    for item in exclude {
        let trimmed = item.trim().trim_start_matches('~').trim_start_matches('-');
        if !trimmed.is_empty() {
            parts.push(format!("~{trimmed}"));
        }
    }
    if parts.is_empty() {
        None
    } else {
        Some(parts.join("|"))
    }
}

/// Compile a visual match mode + query into Shell's `find="..."` syntax.
pub fn format_find_pattern(text: &str, mode: &FindMatchMode) -> String {
    let clean = text.trim();
    match mode {
        FindMatchMode::Contains => clean.to_string(),
        FindMatchMode::WholeWord => format!("\"{clean}\""),
        FindMatchMode::StartsWith => format!("{clean}*"),
        FindMatchMode::EndsWith => format!("*{clean}"),
        FindMatchMode::NotContains => format!("!{clean}"),
        FindMatchMode::NotContainsWord => format!("!\"{clean}\""),
        FindMatchMode::NotEndsWith => format!("!*{clean}"),
        FindMatchMode::NotStartsWith => format!("!{clean}*"),
    }
}

/// Format `find="..."` safely matching Lexer.cpp: `'...'` does NOT process backslash escapes,
/// so if a pattern contains both `"` and `'`, fall back to double-quoted escaping.
pub fn quote_find(pattern: &str) -> String {
    if !pattern.contains('"') {
        format!("\"{pattern}\"")
    } else if !pattern.contains('\'') && !pattern.contains('\n') && !pattern.contains('\r') {
        format!("'{pattern}'")
    } else {
        quote_double(pattern)
    }
}
