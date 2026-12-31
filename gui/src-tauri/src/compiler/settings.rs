use super::escape::{format_box, format_color, quote_backtick, quote_single};
use super::header;
use crate::state::schema::{GuiConfig, TipSettings};

pub(super) fn compile_settings(config: &GuiConfig) -> String {
    let s = &config.settings;
    let mut out = header("Global Settings");
    out.push_str("settings\n{\n");
    out.push_str(&format!("\tpriority = {}\n", s.priority));
    out.push_str(&format!("\tshowdelay = {}\n", s.show_delay.min(4000)));

    // Exclusions
    let mut exclude_parts: Vec<String> = Vec::new();
    if s.exclude.explorer_only {
        exclude_parts.push("!process.is_explorer".to_string());
    }
    if let Some(custom) = s.exclude.custom_where.as_deref().map(str::trim).filter(|x| !x.is_empty()) {
        if !exclude_parts.is_empty() {
            exclude_parts.push(format!("({custom})"));
        } else {
            exclude_parts.push(custom.to_string());
        }
    }
    if !exclude_parts.is_empty() {
        out.push_str(&format!("\texclude.where = {}\n", exclude_parts.join(" or ")));
    }
    if !s.exclude.windows.is_empty() {
        let vals: Vec<String> = s.exclude.windows.iter().map(|w| quote_single(w)).collect();
        out.push_str(&format!("\texclude.window = [{}]\n", vals.join(", ")));
    }
    if !s.exclude.processes.is_empty() {
        let vals: Vec<String> = s.exclude.processes.iter().map(|p| quote_single(p)).collect();
        out.push_str(&format!("\texclude.process = [{}]\n", vals.join(", ")));
    }

    // Modify
    out.push_str("\n\tmodify\n\t{\n");
    out.push_str(&format!("\t\tenabled = {}\n", s.modify.enabled));
    out.push_str(&format!("\t\timage = {}\n", s.modify.image));
    out.push_str(&format!("\t\ttitle = {}\n", s.modify.title));
    out.push_str(&format!("\t\tvisibility = {}\n", s.modify.visibility));
    out.push_str(&format!("\t\tparent = {}\n", s.modify.parent));
    out.push_str(&format!("\t\tposition = {}\n", s.modify.position));
    out.push_str(&format!("\t\tseparator = {}\n", s.modify.separator));
    out.push_str(&format!("\t\tauto = {}\n", s.modify.auto));
    out.push_str(&format!("\t\tremove.duplicate = {}\n", s.modify.remove.duplicate));
    out.push_str(&format!("\t\tremove.disabled = {}\n", s.modify.remove.disabled));
    out.push_str(&format!("\t\tremove.separator = {}\n", s.modify.remove.separator));
    out.push_str("\t}\n");

    // New items
    out.push_str(&format!("\n\tnew.enabled = {}\n", s.new_items.enabled));
    out.push_str(&format!("\tnew.image = {}\n", s.new_items.image));

    // Tooltips
    out.push_str(&emit_tip_block(&s.tip, "\t"));

    // Screenshot debugger
    if s.screenshot.enabled || !s.screenshot.directory.trim().is_empty() {
        out.push_str("\n\tscreenshot\n\t{\n");
        out.push_str(&format!("\t\tenabled = {}\n", s.screenshot.enabled));
        if !s.screenshot.directory.trim().is_empty() {
            out.push_str(&format!(
                "\t\tdirectory = {}\n",
                quote_backtick(&s.screenshot.directory)
            ));
        }
        out.push_str("\t}\n");
    }

    out.push_str("}\n");
    out
}

pub(super) fn emit_tip_block(tip: &TipSettings, indent: &str) -> String {
    let mut out = String::new();
    out.push_str(&format!("\n{indent}tip\n{indent}{{\n"));
    out.push_str(&format!("{indent}\tenabled = {}\n", tip.enabled));
    out.push_str(&format!("{indent}\twidth = {}\n", tip.width.clamp(200, 2000)));
    out.push_str(&format!("{indent}\topacity = {}\n", tip.opacity.min(100)));
    out.push_str(&format!("{indent}\tradius = {}\n", tip.radius.min(3)));
    out.push_str(&format!("{indent}\ttime = {}\n", tip.time.clamp(0.0, 10.0)));
    out.push_str(&format!("{indent}\tpadding = {}\n", format_box(tip.padding)));
    if let Some(border) = tip.border.as_deref().filter(|s| !s.trim().is_empty()) {
        out.push_str(&format!("{indent}\tborder = {}\n", format_color(border)));
    }
    let pairs: [(&str, &Option<[String; 2]>); 6] = [
        ("default", &tip.colors.default),
        ("primary", &tip.colors.primary),
        ("info", &tip.colors.info),
        ("success", &tip.colors.success),
        ("warning", &tip.colors.warning),
        ("danger", &tip.colors.danger),
    ];
    for (name, val) in pairs {
        if let Some([bg, fg]) = val {
            out.push_str(&format!(
                "{indent}\t{name} = [{}, {}]\n",
                format_color(bg),
                format_color(fg)
            ));
        }
    }
    out.push_str(&format!("{indent}}}\n"));
    out
}

