use super::escape::{format_box, format_color, quote_backtick, quote_double, quote_single};
use super::header;
use super::settings::emit_tip_block;
use crate::state::schema::{AutoOrBool, AutoOrU32, GuiConfig};

pub(super) fn compile_theme(config: &GuiConfig) -> String {
    let t = &config.theme;
    let mut out = header("Theme Configuration");
    out.push_str("theme\n{\n");
    out.push_str(&format!("\tname = {}\n", quote_double(&t.name)));
    match &t.dark {
        AutoOrBool::Auto(_) => out.push_str("\tdark = auto\n"),
        AutoOrBool::Bool(b) => out.push_str(&format!("\tdark = {b}\n")),
    }
    if t.view != "auto" {
        out.push_str(&format!("\tview = view.{}\n", t.view));
    }

    // Background
    out.push_str("\n\tbackground\n\t{\n");
    out.push_str(&format!("\t\tcolor = {}\n", format_color(&t.background.color)));
    match &t.background.opacity {
        AutoOrU32::Auto(_) => out.push_str("\t\topacity = auto\n"),
        AutoOrU32::Num(n) => out.push_str(&format!("\t\topacity = {}\n", (*n).min(100))),
    }
    match &t.background.effect {
        AutoOrU32::Auto(_) => out.push_str("\t\teffect = auto\n"),
        AutoOrU32::Num(n) => out.push_str(&format!("\t\teffect = {}\n", (*n).min(5))),
    }
    if let Some(tint) = t.background.tint_color.as_deref().filter(|s| !s.trim().is_empty()) {
        out.push_str(&format!("\t\ttintcolor = {}\n", format_color(tint)));
    }
    if let Some(img) = t.background.image.as_deref().filter(|s| !s.trim().is_empty()) {
        out.push_str(&format!("\t\timage = {}\n", quote_backtick(img)));
    }
    if let Some(grad) = &t.background.gradient {
        if grad.enabled {
            out.push_str("\t\tgradient\n\t\t{\n");
            out.push_str("\t\t\tenabled = true\n");
            if grad.mode == "radial" {
                let [cx, cy, r, fx, fy] = grad.radial;
                out.push_str(&format!("\t\t\tradial = [{cx}, {cy}, {r}, {fx}, {fy}]\n"));
            } else {
                let [x1, x2, y1, y2] = grad.linear;
                out.push_str(&format!("\t\t\tlinear = [{x1}, {x2}, {y1}, {y2}]\n"));
            }
            if !grad.stops.is_empty() {
                let stops: Vec<String> = grad
                    .stops
                    .iter()
                    .map(|s| format!("[{}, {}, {}]", s.offset, format_color(&s.color), s.opacity.min(100)))
                    .collect();
                out.push_str(&format!("\t\t\tstop = [{}]\n", stops.join(", ")));
            }
            out.push_str("\t\t}\n");
        }
    }
    out.push_str("\t}\n");

    // Item
    let mut item_lines = Vec::new();
    if let Some(op) = t.item.opacity {
        item_lines.push(format!("\t\topacity = {}", op.min(100)));
    }
    if let Some(rad) = t.item.radius {
        item_lines.push(format!("\t\tradius = {}", rad.min(3)));
    }
    if let Some(prefix) = t.item.prefix.as_deref().filter(|s| !s.is_empty() && *s != "auto") {
        item_lines.push(format!("\t\tprefix = {prefix}"));
    }
    if let Some(align) = t.item.text.align.as_deref().filter(|s| !s.is_empty() && *s != "auto") {
        item_lines.push(format!("\t\ttext.align = {align}"));
    }
    emit_matrix("text", &t.item.text.normal, &t.item.text.normal_disabled, &t.item.text.select, &t.item.text.select_disabled, &mut item_lines);
    emit_matrix("back", &t.item.back.normal, &t.item.back.normal_disabled, &t.item.back.select, &t.item.back.select_disabled, &mut item_lines);
    emit_matrix("border", &t.item.border.normal, &t.item.border.normal_disabled, &t.item.border.select, &t.item.border.select_disabled, &mut item_lines);
    if let Some(pad) = t.item.padding {
        item_lines.push(format!("\t\tpadding = {}", format_box(pad)));
    }
    if let Some(mar) = t.item.margin {
        item_lines.push(format!("\t\tmargin = {}", format_box(mar)));
    }
    if !item_lines.is_empty() {
        out.push_str("\n\titem\n\t{\n");
        for ln in item_lines {
            out.push_str(&ln);
            out.push('\n');
        }
        out.push_str("\t}\n");
    }

    // Border
    out.push_str("\n\tborder\n\t{\n");
    out.push_str(&format!("\t\tenabled = {}\n", t.border.enabled));
    out.push_str(&format!("\t\tsize = {}\n", t.border.size.min(10)));
    if let Some(c) = t.border.color.as_deref().filter(|s| !s.trim().is_empty()) {
        out.push_str(&format!("\t\tcolor = {}\n", format_color(c)));
    }
    if let Some(op) = t.border.opacity {
        out.push_str(&format!("\t\topacity = {}\n", op.min(100)));
    }
    if let Some(rad) = t.border.radius {
        out.push_str(&format!("\t\tradius = {}\n", rad.min(3)));
    }
    if let Some(pad) = t.border.padding {
        out.push_str(&format!("\t\tpadding = {}\n", format_box(pad)));
    }
    out.push_str("\t}\n");

    // Shadow
    out.push_str("\n\tshadow\n\t{\n");
    out.push_str(&format!("\t\tenabled = {}\n", t.shadow.enabled));
    out.push_str(&format!("\t\tsize = {}\n", t.shadow.size.min(30)));
    if let Some(c) = t.shadow.color.as_deref().filter(|s| !s.trim().is_empty()) {
        out.push_str(&format!("\t\tcolor = {}\n", format_color(c)));
    }
    if let Some(op) = t.shadow.opacity {
        out.push_str(&format!("\t\topacity = {}\n", op.min(100)));
    }
    if let Some(off) = t.shadow.offset {
        out.push_str(&format!("\t\toffset = {}\n", off.clamp(0, 30)));
    }
    out.push_str("\t}\n");

    // Font
    let mut font_lines = Vec::new();
    if let Some(name) = t.font.name.as_deref().filter(|s| !s.trim().is_empty()) {
        font_lines.push(format!("\t\tname = {}", quote_single(name)));
    }
    if let Some(size) = t.font.size {
        font_lines.push(format!("\t\tsize = {}", size.max(6)));
    }
    if let Some(weight) = t.font.weight {
        font_lines.push(format!("\t\tweight = {}", weight.clamp(1, 9)));
    }
    if t.font.italic == Some(true) {
        font_lines.push("\t\titalic = true".to_string());
    }
    if !font_lines.is_empty() {
        out.push_str("\n\tfont\n\t{\n");
        for ln in font_lines {
            out.push_str(&ln);
            out.push('\n');
        }
        out.push_str("\t}\n");
    }

    // Separator
    let mut sep_lines = Vec::new();
    if let Some(sz) = t.separator.size {
        sep_lines.push(format!("\t\tsize = {}", sz.min(40)));
    }
    if let Some(c) = t.separator.color.as_deref().filter(|s| !s.trim().is_empty()) {
        sep_lines.push(format!("\t\tcolor = {}", format_color(c)));
    }
    if let Some(op) = t.separator.opacity {
        sep_lines.push(format!("\t\topacity = {}", op.min(100)));
    }
    if let Some(m) = t.separator.margin {
        sep_lines.push(format!("\t\tmargin = {}", format_box(m)));
    }
    if !sep_lines.is_empty() {
        out.push_str("\n\tseparator\n\t{\n");
        for ln in sep_lines {
            out.push_str(&ln);
            out.push('\n');
        }
        out.push_str("\t}\n");
    }

    // Symbol
    let mut sym_lines = Vec::new();
    if let Some(c) = t.symbol.normal.as_deref().filter(|s| !s.is_empty()) {
        sym_lines.push(format!("\t\tnormal = {}", format_color(c)));
    }
    if let Some(c) = t.symbol.normal_disabled.as_deref().filter(|s| !s.is_empty()) {
        sym_lines.push(format!("\t\tnormal.disabled = {}", format_color(c)));
    }
    if let Some(c) = t.symbol.select.as_deref().filter(|s| !s.is_empty()) {
        sym_lines.push(format!("\t\tselect = {}", format_color(c)));
    }
    if let Some(c) = t.symbol.select_disabled.as_deref().filter(|s| !s.is_empty()) {
        sym_lines.push(format!("\t\tselect.disabled = {}", format_color(c)));
    }
    for (sub, mat) in [
        ("chevron", &t.symbol.chevron),
        ("checkmark", &t.symbol.checkmark),
        ("bullet", &t.symbol.bullet),
    ] {
        if let Some(m) = mat {
            emit_matrix(sub, &m.normal, &m.normal_disabled, &m.select, &m.select_disabled, &mut sym_lines);
        }
    }
    if !sym_lines.is_empty() {
        out.push_str("\n\tsymbol\n\t{\n");
        for ln in sym_lines {
            out.push_str(&ln);
            out.push('\n');
        }
        out.push_str("\t}\n");
    }

    // Image
    out.push_str("\n\timage\n\t{\n");
    out.push_str(&format!("\t\tenabled = {}\n", t.image.enabled));
    if !t.image.colors.is_empty() {
        let cols: Vec<String> = t.image.colors.iter().take(3).map(|c| format_color(c)).collect();
        out.push_str(&format!("\t\tcolor = [{}]\n", cols.join(", ")));
    }
    if let Some(gap) = t.image.gap {
        out.push_str(&format!("\t\tgap = {gap}\n"));
    }
    if let Some(size) = t.image.size {
        out.push_str(&format!("\t\tsize = {size}\n"));
    }
    if let Some(glyph) = t.image.glyph.as_deref().filter(|s| !s.trim().is_empty()) {
        out.push_str(&format!("\t\tglyph = {}\n", quote_single(glyph)));
    }
    out.push_str(&format!("\t\tscale = {}\n", t.image.scale));
    out.push_str(&format!("\t\talign = {}\n", t.image.align.min(2)));
    out.push_str("\t}\n");

    // Layout
    let mut lay_lines = Vec::new();
    if let Some(w) = t.layout.width {
        lay_lines.push(format!("\t\twidth = {w}"));
    }
    if t.layout.rtl {
        lay_lines.push("\t\trtl = true".to_string());
    }
    if t.layout.popup_align != 0 {
        lay_lines.push(format!("\t\tpopup.align = {}", t.layout.popup_align.clamp(-20, 20)));
    }
    if !lay_lines.is_empty() {
        out.push_str("\n\tlayout\n\t{\n");
        for ln in lay_lines {
            out.push_str(&ln);
            out.push('\n');
        }
        out.push_str("\t}\n");
    }

    if let Some(tip) = &t.tip_override {
        out.push_str(&emit_tip_block(tip, "\t"));
    }

    out.push_str("}\n");
    out
}

fn emit_matrix(
    prefix: &str,
    normal: &Option<String>,
    normal_disabled: &Option<String>,
    select: &Option<String>,
    select_disabled: &Option<String>,
    lines: &mut Vec<String>,
) {
    if let Some(v) = normal.as_deref().filter(|s| !s.trim().is_empty()) {
        lines.push(format!("\t\t{prefix}.normal = {}", format_color(v)));
    }
    if let Some(v) = normal_disabled.as_deref().filter(|s| !s.trim().is_empty()) {
        lines.push(format!("\t\t{prefix}.normal.disabled = {}", format_color(v)));
    }
    if let Some(v) = select.as_deref().filter(|s| !s.trim().is_empty()) {
        lines.push(format!("\t\t{prefix}.select = {}", format_color(v)));
    }
    if let Some(v) = select_disabled.as_deref().filter(|s| !s.trim().is_empty()) {
        lines.push(format!("\t\t{prefix}.select.disabled = {}", format_color(v)));
    }
}

