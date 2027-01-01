use super::escape::{format_color, format_find_pattern, format_fso_pipe, quote_backtick, quote_double, quote_find, quote_single, quote_smart};
use super::header;
use crate::state::schema::{CleanupRule, ConditionConfig, FindMatchMode, IconRef, MenuTreeNode, TipValue};

pub(super) fn format_icon_ref(icon: &IconRef) -> Option<String> {
    match icon.kind.as_str() {
        "none" => None,
        "inherit" => Some("inherit".to_string()),
        "cmd" => Some("cmd".to_string()),
        "builtin" => Some(format!("icon.{}", icon.value.trim().trim_start_matches("icon."))),
        "alias" => Some(format!("icon.{}", icon.value.trim().trim_start_matches('@').trim_start_matches("icon."))),
        "glyph" => {
            let g = icon.value.trim();
            let esc = if g.starts_with("\\u") { g.to_string() } else { format!("\\u{g}") };
            if let Some(c) = icon.color.as_deref().filter(|s| !s.trim().is_empty()) {
                Some(format!("[{esc}, {}]", format_color(c)))
            } else {
                Some(esc)
            }
        }
        "file" => {
            if let Some(idx) = icon.index {
                Some(format!("{},{idx}", quote_backtick(&icon.value)))
            } else {
                Some(quote_backtick(&icon.value))
            }
        }
        "res" => {
            let idx = icon.index.unwrap_or(0);
            Some(format!("image.res({}, {idx})", quote_backtick(&icon.value)))
        }
        "expr" => {
            let v = icon.value.trim();
            if v.is_empty() { None } else { Some(v.to_string()) }
        }
        _ => None,
    }
}

pub(super) fn compile_modify(rules: &[CleanupRule], warnings: &mut Vec<String>) -> String {
    let mut out = header("Cleanup & Modify Rules");
    for rule in rules {
        if !rule.enabled {
            continue;
        }
        let mut action_props: Vec<String> = Vec::new();
        if rule.visibility != "keep" {
            action_props.push(format!("vis=vis.{}", rule.visibility));
        }
        if let Some(r) = rule.rename.as_deref().filter(|s| !s.trim().is_empty()) {
            action_props.push(format!("title={}", quote_smart(r)));
        }
        if let Some(mv) = rule.move_to.as_deref().filter(|s| !s.trim().is_empty()) {
            action_props.push(format!("menu={}", quote_smart(mv)));
        }
        if let Some(pos) = rule.position.as_deref().filter(|s| !s.trim().is_empty()) {
            if pos.trim().parse::<i32>().is_ok() {
                action_props.push(format!("pos={}", pos.trim()));
            } else {
                action_props.push(format!("pos=\"{}\"", pos.trim()));
            }
        }
        if let Some(sep) = rule.separator.as_deref().filter(|s| !s.is_empty() && *s != "none") {
            action_props.push(format!("sep=sep.{sep}"));
        }
        if let Some(img) = &rule.image {
            if let Some(expr) = format_icon_ref(img) {
                action_props.push(format!("image={expr}"));
            }
        }
        if let Some(img_sel) = &rule.image_select {
            if let Some(expr) = format_icon_ref(img_sel) {
                action_props.push(format!("image.select={expr}"));
            }
        }
        if let Some(keys) = rule.keys.as_deref().filter(|s| !s.trim().is_empty()) {
            action_props.push(format!("keys={}", quote_smart(keys)));
        }
        if let Some(tip) = rule.tip.as_deref().filter(|s| !s.trim().is_empty()) {
            action_props.push(format!("tip={}", quote_smart(tip)));
        }
        // Per Properties.cpp::parse_modify_properties, col= and expanded= are rejected inside modify().
        if rule.col.is_some() {
            warnings.push(format!(
                "Cleanup rule '{}' omitted col= because modify() does not support col (Properties.cpp).",
                rule.label
            ));
        }
        if rule.expanded == Some(true) {
            warnings.push(format!(
                "Cleanup rule '{}' omitted expanded= because modify() does not support expanded (Properties.cpp).",
                rule.label
            ));
        }
        if let Some(inv) = rule.invoke {
            if inv > 0 {
                action_props.push("invoke=\"multiple\"".to_string());
            }
        }
        if let Some(checked) = rule.checked {
            if checked > 0 && rule.image.as_ref().is_some_and(|i| i.kind != "none") {
                warnings.push(format!(
                    "Cleanup rule '{}' omitted image= because checked and image cannot combine (Properties.cpp).",
                    rule.label
                ));
                action_props.retain(|p| !p.starts_with("image="));
            }
            action_props.push(format!("checked={checked}"));
        }
        if action_props.is_empty() {
            continue;
        }

        let mut props: Vec<String> = Vec::new();
        if let Some(fso) = format_fso_pipe(&rule.types, &rule.exclude_types) {
            props.push(format!("type=\"{fso}\""));
        }
        if let Some(mode) = rule.mode.as_deref().filter(|s| !s.is_empty() && *s != "none") {
            props.push(format!("mode=mode.{mode}"));
        }
        if let Some(clsid) = rule.clsid.as_deref().filter(|s| !s.trim().is_empty()) {
            props.push(format!("clsid={}", quote_double(clsid)));
        }
        if let Some(in_menu) = rule.in_menu.as_deref().filter(|s| !s.trim().is_empty()) {
            props.push(format!("in={}", quote_smart(in_menu)));
        }
        if let Some(find_txt) = rule.find_text.as_deref().filter(|s| !s.trim().is_empty()) {
            let fm = rule.find_mode.as_ref().unwrap_or(&FindMatchMode::Contains);
            let pat = format_find_pattern(find_txt, fm);
            props.push(format!("find={}", quote_find(&pat)));
        }

        let mut where_parts: Vec<String> = Vec::new();
        if !rule.target_ids.is_empty() {
            if rule.target_ids.len() == 1 {
                where_parts.push(format!("this.id=={}", rule.target_ids[0]));
            } else {
                where_parts.push(format!("this.id({})", rule.target_ids.join(", ")));
            }
        }
        if let Some(cw) = rule.custom_where.as_deref().filter(|s| !s.trim().is_empty()) {
            let trimmed = cw.trim();
            if !where_parts.is_empty() {
                where_parts.push(format!("({trimmed})"));
            } else {
                where_parts.push(trimmed.to_string());
            }
        }
        if !where_parts.is_empty() {
            props.push(format!("where={}", where_parts.join(" and ")));
        }

        let has_clsid = rule.clsid.as_deref().is_some_and(|s| !s.trim().is_empty());
        let has_find_or_where = rule.find_text.as_deref().is_some_and(|s| !s.trim().is_empty())
            || !where_parts.is_empty();

        if !has_clsid && !has_find_or_where {
            warnings.push(format!("Cleanup rule '{}' skipped: missing find, where, id, or clsid matcher.", rule.label));
            continue;
        }
        props.extend(action_props);
        if !rule.label.trim().is_empty() {
            out.push_str(&format!("// {}\n", rule.label.trim()));
        }
        out.push_str(&format!("modify({})\n", props.join(" ")));
    }
    out
}

fn compile_conditions(cond: &ConditionConfig, props: &mut Vec<String>, default_all_types: bool) {
    if let Some(fso) = format_fso_pipe(&cond.types, &cond.exclude_types) {
        props.push(format!("type=\"{fso}\""));
    } else if default_all_types {
        // Explicit type="*" ensures fso.any_types=true / fso.defined=true in all shell.dll builds
        // so top-level items show on Desktop, empty folders, drives, files, and taskbar.
        props.push("type=\"*\"".to_string());
    }
    if let Some(mode) = cond.mode.as_deref().filter(|s| !s.is_empty() && *s != "none") {
        props.push(format!("mode=mode.{mode}"));
    }
    let mut find_parts: Vec<String> = Vec::new();
    for ext in &cond.extensions {
        let e = ext.trim();
        if !e.is_empty() {
            find_parts.push(if e.starts_with('.') { e.to_string() } else { format!(".{e}") });
        }
    }
    for ext in &cond.exclude_extensions {
        let e = ext.trim().trim_start_matches('!');
        if !e.is_empty() {
            let dot = if e.starts_with('.') { e.to_string() } else { format!(".{e}") };
            find_parts.push(format!("!{dot}"));
        }
    }
    if !find_parts.is_empty() {
        props.push(format!("find=\"{}\"", find_parts.join("|")));
    }

    let mut where_parts: Vec<String> = Vec::new();
    if cond.hold_shift {
        where_parts.push("key.shift()".to_string());
    }
    if cond.hold_ctrl {
        where_parts.push("key.control()".to_string());
    }
    if cond.hold_alt {
        where_parts.push("key.alt()".to_string());
    }
    if cond.desktop_only {
        where_parts.push("wnd.is_desktop".to_string());
    }
    if cond.explorer_only {
        where_parts.push("process.is_explorer".to_string());
    }
    if let Some(pe) = cond.path_exists.as_deref().filter(|s| !s.trim().is_empty()) {
        where_parts.push(format!("path.exists({})", quote_backtick(pe)));
    }
    if let Some(pkg) = cond.package_exists.as_deref().filter(|s| !s.trim().is_empty()) {
        where_parts.push(format!("package.exists({})", quote_double(pkg)));
    }
    if let Some(cw) = cond.custom_where.as_deref().filter(|s| !s.trim().is_empty()) {
        let trimmed = cw.trim();
        if !where_parts.is_empty() {
            where_parts.push(format!("({trimmed})"));
        } else {
            where_parts.push(trimmed.to_string());
        }
    }
    if !where_parts.is_empty() {
        props.push(format!("where=({})", where_parts.join(" and ")));
    }
}

pub(super) fn compile_menus(nodes: &[MenuTreeNode], warnings: &mut Vec<String>) -> String {
    let mut out = header("Custom Menus & Items");
    for node in nodes {
        compile_node(node, 0, &mut out, warnings);
    }
    out
}

fn compile_node(node: &MenuTreeNode, depth: usize, out: &mut String, warnings: &mut Vec<String>) {
    let ind = "\t".repeat(depth);
    match node {
        MenuTreeNode::Separator(s) => {
            if !s.enabled {
                return;
            }
            let mut props = Vec::new();
            compile_conditions(&s.conditions, &mut props, false);
            if props.is_empty() {
                out.push_str(&format!("{ind}separator\n"));
            } else {
                out.push_str(&format!("{ind}separator({})\n", props.join(" ")));
            }
        }
        MenuTreeNode::Menu(m) => {
            if !m.enabled {
                return;
            }
            let mut props = Vec::new();
            compile_conditions(&m.conditions, &mut props, depth == 0);
            if let Some(expr) = m.title_expr.as_deref().filter(|s| !s.trim().is_empty()) {
                props.push(format!("title={expr}"));
            } else if !m.title.trim().is_empty() {
                props.push(format!("title={}", quote_smart(&m.title)));
            }
            if let Some(img) = &m.image {
                if let Some(e) = format_icon_ref(img) {
                    if e == "cmd" {
                        props.push("image".to_string());
                    } else {
                        props.push(format!("image={e}"));
                    }
                }
            }
            if let Some(img_sel) = &m.image_select {
                if let Some(e) = format_icon_ref(img_sel) {
                    props.push(format!("image.select={e}"));
                }
            }
            if m.title.trim().is_empty()
                && m.title_expr.as_deref().is_none_or(|s| s.trim().is_empty())
                && m.image.as_ref().is_none_or(|i| i.kind == "none")
            {
                warnings.push(format!("Menu '{}' has neither title nor icon.", m.id));
            }
            // Per Verification.cpp:225-275, keys= is only allowed on item(), not menu().
            if m.keys.as_deref().is_some_and(|s| !s.trim().is_empty()) {
                warnings.push(format!(
                    "Menu '{}' omitted keys= because shortcut labels are only supported on items (Verification.cpp).",
                    m.id
                ));
            }
            if let Some(tip) = &m.tip {
                if !tip.text.trim().is_empty() {
                    props.push(format!("tip={}", format_tip(tip)));
                }
            }
            if let Some(vis) = m.vis.as_deref().filter(|s| !s.is_empty() && *s != "normal") {
                props.push(format!("vis=vis.{vis}"));
            }
            if let Some(sep) = m.sep.as_deref().filter(|s| !s.is_empty() && *s != "none") {
                props.push(format!("sep=sep.{sep}"));
            }
            if let Some(pos) = m.pos.as_deref().map(str::trim).filter(|s| !s.is_empty() && *s != "auto") {
                if pos.parse::<i32>().is_ok() {
                    props.push(format!("pos={pos}"));
                } else {
                    props.push(format!("pos=\"{pos}\""));
                }
            }
            if let Some(parent) = m.parent.as_deref().filter(|s| !s.trim().is_empty()) {
                props.push(format!("parent={}", quote_smart(parent)));
            }
            if let Some(col) = m.col {
                props.push(format!("col={col}"));
            }
            if m.expanded {
                props.push("expanded=true".to_string());
            }
            // Per Verification.cpp:253, checked= is restricted to item() and modify(), not menu().
            if m.checked.unwrap_or(0) > 0 {
                warnings.push(format!(
                    "Menu '{}' omitted checked= because checked is only supported on items (Verification.cpp).",
                    m.id
                ));
            }
            out.push_str(&format!("{ind}menu({})\n{ind}{{\n", props.join(" ")));
            for child in &m.children {
                compile_node(child, depth + 1, out, warnings);
            }
            out.push_str(&format!("{ind}}}\n"));
        }
        MenuTreeNode::Item(it) => {
            if !it.enabled {
                return;
            }
            let mut props = Vec::new();
            compile_conditions(&it.conditions, &mut props, depth == 0);
            if let Some(expr) = it.title_expr.as_deref().filter(|s| !s.trim().is_empty()) {
                props.push(format!("title={expr}"));
            } else if !it.title.trim().is_empty() {
                props.push(format!("title={}", quote_smart(&it.title)));
            }
            if let Some(img) = &it.image {
                let has_checked = it.checked.unwrap_or(0) > 0
                    || it.checked_expr.as_deref().is_some_and(|s| !s.trim().is_empty());
                if has_checked && img.kind != "none" {
                    warnings.push(format!(
                        "Item '{}' omitted image= because checked and image cannot combine (Properties.cpp).",
                        it.id
                    ));
                } else if let Some(e) = format_icon_ref(img) {
                    if e == "cmd" {
                        props.push("image".to_string());
                    } else {
                        props.push(format!("image={e}"));
                    }
                }
            }
            if let Some(img_sel) = &it.image_select {
                if let Some(e) = format_icon_ref(img_sel) {
                    props.push(format!("image.select={e}"));
                }
            }
            if let Some(keys) = it.keys.as_deref().filter(|s| !s.trim().is_empty()) {
                props.push(format!("keys={}", quote_smart(keys)));
            }
            if let Some(tip) = &it.tip {
                if !tip.text.trim().is_empty() {
                    props.push(format!("tip={}", format_tip(tip)));
                }
            }
            if let Some(vis) = it.vis.as_deref().filter(|s| !s.is_empty() && *s != "normal") {
                props.push(format!("vis=vis.{vis}"));
            }
            if let Some(sep) = it.sep.as_deref().filter(|s| !s.is_empty() && *s != "none") {
                props.push(format!("sep=sep.{sep}"));
            }
            if let Some(pos) = it.pos.as_deref().map(str::trim).filter(|s| !s.is_empty() && *s != "auto") {
                if pos.parse::<i32>().is_ok() {
                    props.push(format!("pos={pos}"));
                } else {
                    props.push(format!("pos=\"{pos}\""));
                }
            }
            if let Some(parent) = it.parent.as_deref().filter(|s| !s.trim().is_empty()) {
                props.push(format!("parent={}", quote_smart(parent)));
            }
            if let Some(col) = it.col {
                props.push(format!("col={col}"));
            }
            if let Some(row) = it.row {
                if row > 0 {
                    props.push(format!("row={row}"));
                }
            }
            if let Some(ce) = it.checked_expr.as_deref().filter(|s| !s.trim().is_empty()) {
                props.push(format!("checked={ce}"));
            } else if let Some(checked) = it.checked {
                if checked > 0 {
                    props.push(format!("checked={checked}"));
                }
            }
            if let Some(ae) = it.admin_expr.as_deref().filter(|s| !s.trim().is_empty()) {
                props.push(format!("admin={ae}"));
            } else if it.admin {
                props.push("admin".to_string());
            }
            if it.wait {
                props.push("wait".to_string());
            }
            if let Some(inv) = it.invoke {
                if inv > 0 {
                    props.push("invoke=\"multiple\"".to_string());
                }
            }
            if let Some(win) = it.window.as_deref().filter(|s| !s.is_empty() && *s != "show") {
                props.push(format!("window={win}"));
            }
            if let Some(verb) = it.verb.as_deref().filter(|s| !s.is_empty() && *s != "null") {
                props.push(format!("verb={}", quote_single(verb)));
            }

            if it.title.trim().is_empty() && it.title_expr.as_deref().is_none_or(|s| s.trim().is_empty()) && it.image.as_ref().is_none_or(|i| i.kind == "none") {
                warnings.push(format!("Item '{}' has neither title nor icon.", it.id));
            }
            if it.cmd_type != "multi" {
                let is_cmd_shorthand = matches!(
                    it.cmd_type.as_str(),
                    "cmd-line" | "cmd-prompt" | "cmd-explorer" | "cmd-shell" | "cmd-powershell" | "cmd-ps" | "cmd-pwsh"
                );
                match it.cmd_type.as_str() {
                    "expr" => {
                        if !it.cmd.trim().is_empty() {
                            props.push(format!("cmd={}", it.cmd.trim()));
                        }
                    }
                    "cmd-line" | "cmd-prompt" | "cmd-explorer" | "cmd-shell" | "cmd-powershell"
                    | "cmd-ps" | "cmd-pwsh" => {
                        props.push(format!("{}={}", it.cmd_type, quote_backtick(&it.cmd)));
                    }
                    "cmd-open" | "run" => {
                        warnings.push(format!("Item '{}' used unsupported cmd type '{}'; compiled as cmd= instead.", it.id, it.cmd_type));
                        if !it.cmd.trim().is_empty() {
                            props.push(format!("cmd={}", quote_backtick(&it.cmd)));
                        }
                    }
                    _ => {
                        if !it.cmd.trim().is_empty() {
                            props.push(format!("cmd={}", quote_backtick(&it.cmd)));
                        }
                    }
                }
                if let Some(args) = it.args.as_deref().filter(|s| !s.trim().is_empty()) {
                    // Per Properties.cpp: cmd-* shorthands populate cmd->arguments and cannot combine with args=
                    if is_cmd_shorthand {
                        warnings.push(format!("Item '{}' omitted args= because '{}' already carries command arguments (Properties.cpp).", it.id, it.cmd_type));
                    } else {
                        props.push(format!("args={}", quote_backtick(args)));
                    }
                }
                if let Some(dir) = it.dir.as_deref().filter(|s| !s.trim().is_empty()) {
                    props.push(format!("dir={}", quote_backtick(dir)));
                }
                out.push_str(&format!("{ind}item({})\n", props.join(" ")));
            } else {
                out.push_str(&format!("{ind}item({})\n{ind}{{\n", props.join(" ")));
                for (i, step) in it.multi_commands.iter().enumerate() {
                    let mut sp = Vec::new();
                    let is_step_shorthand = matches!(
                        step.cmd_type.as_str(),
                        "cmd-line" | "cmd-prompt" | "cmd-explorer" | "cmd-shell" | "cmd-powershell" | "cmd-ps" | "cmd-pwsh"
                    );
                    if step.cmd_type == "expr" {
                        sp.push(format!("cmd={}", step.cmd.trim()));
                    } else if is_step_shorthand {
                        sp.push(format!("{}={}", step.cmd_type, quote_backtick(&step.cmd)));
                    } else {
                        sp.push(format!("cmd={}", quote_backtick(&step.cmd)));
                    }
                    if let Some(a) = step.args.as_deref().filter(|s| !s.trim().is_empty()) {
                        if is_step_shorthand {
                            warnings.push(format!(
                                "Item '{}' step {} omitted args= because '{}' already carries command arguments (Properties.cpp).",
                                it.id,
                                i + 1,
                                step.cmd_type
                            ));
                        } else {
                            sp.push(format!("args={}", quote_backtick(a)));
                        }
                    }
                    if let Some(d) = step.dir.as_deref().filter(|s| !s.trim().is_empty()) {
                        sp.push(format!("dir={}", quote_backtick(d)));
                    }
                    if step.admin {
                        sp.push("admin".to_string());
                    }
                    if step.wait {
                        sp.push("wait".to_string());
                    }
                    if let Some(inv) = step.invoke {
                        if inv > 0 {
                            sp.push("invoke=\"multiple\"".to_string());
                        }
                    }
                    if let Some(w) = step.window.as_deref().filter(|s| !s.is_empty() && *s != "show") {
                        sp.push(format!("window={w}"));
                    }
                    if let Some(v) = step.verb.as_deref().filter(|s| !s.is_empty() && *s != "null") {
                        sp.push(format!("verb={}", quote_single(v)));
                    }
                    let comma = if i + 1 < it.multi_commands.len() { "," } else { "" };
                    out.push_str(&format!("{ind}\t{}{comma}\n", sp.join(" ")));
                }
                out.push_str(&format!("{ind}}}\n"));
            }
        }
        MenuTreeNode::Loop(lp) => {
            if !lp.enabled {
                return;
            }
            // Per Parser.cpp:1220, for()/foreach() blocks are not yet supported in shell.dll
            // and would abort loading all custom menus in menus.nss.
            warnings.push(format!(
                "Loop '{}' skipped because {}() blocks are not supported by shell.dll (Parser.cpp).",
                lp.id,
                if lp.loop_kind == "foreach" { "foreach" } else { "for" }
            ));
            let kw = if lp.loop_kind == "foreach" { "foreach" } else { "for" };
            out.push_str(&format!("{ind}// Skipped unsupported loop: {kw}({})\n", lp.header.trim()));
        }
    }
}

fn format_tip(tip: &TipValue) -> String {
    let style = tip.style.as_deref().unwrap_or("default");
    if style == "default" && tip.time.is_none() {
        quote_smart(&tip.text)
    } else if let Some(time) = tip.time {
        format!("[{}, tip.{style}, {}]", quote_smart(&tip.text), time.clamp(0.0, 10.0))
    } else {
        format!("[{}, tip.{style}]", quote_smart(&tip.text))
    }
}

