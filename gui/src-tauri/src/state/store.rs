use crate::compiler;
use crate::state::schema::{default_curated_cleanup_rules, GuiConfig, CURRENT_SCHEMA_VERSION};
use base64::Engine;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::io::Write;
use std::path::{Component, Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

const MAX_BACKUPS_KEPT: usize = 30;
const MAX_ASSET_BYTES: usize = 2 * 1024 * 1024;
const ALLOWED_ASSET_EXTENSIONS: &[&str] = &["svg", "png", "ico", "jpg", "jpeg", "webp", "bmp"];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupEntry {
    pub id: String,
    pub timestamp: String,
    pub label: String,
    pub file_count: usize,
    pub path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileEntry {
    pub id: String,
    pub name: String,
    pub active: bool,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApplyResult {
    pub backup_id: String,
    pub written_files: Vec<String>,
    pub warnings: Vec<String>,
}

pub fn migrate_config(mut config: GuiConfig) -> GuiConfig {
    if config.schema_version < CURRENT_SCHEMA_VERSION {
        config.schema_version = CURRENT_SCHEMA_VERSION;
    }
    // Backfill curated Windows cleanup rules (all disabled) for configs created when
    // Rust GuiConfig::default() shipped with an empty cleanup_rules vec.
    if !config.cleanup_rules.iter().any(|r| r.curated) {
        let mut merged = default_curated_cleanup_rules();
        merged.append(&mut config.cleanup_rules);
        config.cleanup_rules = merged;
    }
    config
}

pub fn config_root(shell_dir: &Path) -> PathBuf {
    shell_dir.join(".gui")
}

pub fn backups_root(shell_dir: &Path) -> PathBuf {
    shell_dir.join(".backups")
}

pub fn profiles_root(shell_dir: &Path) -> PathBuf {
    config_root(shell_dir).join("profiles")
}

pub fn resolve_safe_child(base: &Path, rel: &str) -> Result<PathBuf, String> {
    let trimmed = rel.trim();
    if trimmed.is_empty() {
        return Err("Relative path must not be empty.".to_string());
    }
    let rel_path = Path::new(trimmed);
    if rel_path.is_absolute() {
        return Err(format!("Refusing absolute path '{rel}'."));
    }
    let mut clean = PathBuf::new();
    for comp in rel_path.components() {
        match comp {
            Component::Normal(seg) => clean.push(seg),
            Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(format!("Refusing unsafe path '{rel}'."));
            }
        }
    }
    if clean.as_os_str().is_empty() {
        return Err(format!("Refusing empty path '{rel}'."));
    }
    let target = base.join(&clean);
    if let Ok(canon_base) = fs::canonicalize(base) {
        // Canonicalize the deepest existing ancestor to guard against symlink escapes.
        let mut probe = target.as_path();
        let mut tail = Vec::new();
        while !probe.exists() {
            if let Some(name) = probe.file_name() {
                tail.push(name);
            }
            match probe.parent() {
                Some(parent) => probe = parent,
                None => break,
            }
        }
        if let Ok(mut canon_probe) = fs::canonicalize(probe) {
            for seg in tail.into_iter().rev() {
                canon_probe.push(seg);
            }
            if !canon_probe.starts_with(&canon_base) {
                return Err(format!("Path '{rel}' escapes the Shell directory."));
            }
        }
    }
    Ok(target)
}

pub fn atomic_write(path: &Path, content: &str) -> Result<(), String> {
    atomic_write_bytes(path, content.as_bytes())
}

pub fn atomic_write_bytes(path: &Path, bytes: &[u8]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create directory '{}': {e}", parent.display()))?;
    }
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let pid = std::process::id();
    let file_name = path
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("file");
    let tmp = path.with_file_name(format!(".{file_name}.{pid}.{nanos}.tmp"));
    let write_res = (|| -> std::io::Result<()> {
        let mut file = fs::File::create(&tmp)?;
        file.write_all(bytes)?;
        file.sync_all()?;
        Ok(())
    })();

    let write_direct_with_retry = || -> Result<(), String> {
        let mut last_err = String::new();
        for attempt in 0..5 {
            match fs::write(path, bytes) {
                Ok(()) => return Ok(()),
                Err(we) => {
                    last_err = format!("Failed to write '{}': {we}", path.display());
                    if attempt < 4 {
                        std::thread::sleep(std::time::Duration::from_millis(40 * (attempt + 1)));
                    }
                }
            }
        }
        Err(last_err)
    };

    match write_res {
        Ok(()) => {
            let mut last_err = None;
            for attempt in 0..5 {
                match fs::rename(&tmp, path) {
                    Ok(()) => return Ok(()),
                    Err(e) => {
                        last_err = Some(e);
                        if attempt < 4 {
                            std::thread::sleep(std::time::Duration::from_millis(40 * (attempt + 1)));
                        }
                    }
                }
            }
            let _ = fs::remove_file(&tmp);
            // Fall back to direct write if target is briefly locked or parent disallows replace.
            write_direct_with_retry().map_err(|_| {
                format!(
                    "Failed to replace '{}': {}",
                    path.display(),
                    last_err.map(|e| e.to_string()).unwrap_or_default()
                )
            })
        }
        // In per-machine Program Files installs, Users have Modify access on shell.nss
        // itself while the parent install directory stays protected from creating new files.
        Err(e) if e.kind() == std::io::ErrorKind::PermissionDenied => {
            let _ = fs::remove_file(&tmp);
            write_direct_with_retry()
        }
        Err(e) => {
            let _ = fs::remove_file(&tmp);
            Err(format!("Failed to write temp file '{}': {e}", tmp.display()))
        }
    }
}

/// Remove orphaned `.tmp` files, interrupted restore staging directories,
/// and migrate/remove legacy pre-rename `.studio` folders if present.
pub fn cleanup_stale_temp_files(shell_dir: &Path) {
    // 1. Migrate legacy `.studio` config folder into `.gui` without losing user settings,
    //    then remove the leftover `.studio` directory completely.
    let legacy_dir = shell_dir.join(".studio");
    if legacy_dir.exists() && legacy_dir.is_dir() {
        let new_dir = config_root(shell_dir);
        let new_cfg = new_dir.join("config.json");
        let legacy_cfg = legacy_dir.join("config.json");
        if !new_cfg.exists() && legacy_cfg.exists() {
            let _ = fs::create_dir_all(&new_dir);
            let _ = fs::copy(&legacy_cfg, &new_cfg);
        }
        let legacy_profiles = legacy_dir.join("profiles");
        let new_profiles = profiles_root(shell_dir);
        if legacy_profiles.exists() && legacy_profiles.is_dir() && !new_profiles.exists() {
            let _ = copy_dir_recursive(&legacy_profiles, &new_profiles);
        }
        let _ = fs::remove_dir_all(&legacy_dir);
    }

    // 2. Remove orphaned `.tmp` files inside editable directories (skip symlinks).
    for rel_dir in ["", "imports/gui", ".gui", ".backups"] {
        let dir = if rel_dir.is_empty() {
            shell_dir.to_path_buf()
        } else {
            shell_dir.join(rel_dir)
        };
        let Ok(entries) = fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let Ok(ft) = entry.file_type() else {
                continue;
            };
            if ft.is_symlink() || !ft.is_file() {
                continue;
            }
            let name = entry.file_name().to_string_lossy().into_owned();
            if name.ends_with(".tmp") || name.eq_ignore_ascii_case("shell.nss.bak") {
                let _ = fs::remove_file(entry.path());
            }
        }
    }

    // 3. Remove interrupted `imports/.restore-*.tmp` staging folders.
    let imports_dir = shell_dir.join("imports");
    if let Ok(entries) = fs::read_dir(&imports_dir) {
        for entry in entries.flatten() {
            let Ok(ft) = entry.file_type() else {
                continue;
            };
            if ft.is_symlink() || !ft.is_dir() {
                continue;
            }
            let name = entry.file_name().to_string_lossy().into_owned();
            if name.starts_with(".restore-") && name.ends_with(".tmp") {
                let _ = fs::remove_dir_all(entry.path());
            }
        }
    }
}

pub fn load_config(shell_dir: &Path) -> Result<GuiConfig, String> {
    cleanup_stale_temp_files(shell_dir);
    let cfg_path = config_root(shell_dir).join("config.json");
    if !cfg_path.exists() {
        return Ok(GuiConfig {
            shell_install_dir: Some(shell_dir.to_string_lossy().into_owned()),
            ..GuiConfig::default()
        });
    }
    let raw = fs::read_to_string(&cfg_path)
        .map_err(|e| format!("Failed to read config '{}': {e}", cfg_path.display()))?;
    let parsed: GuiConfig = serde_json::from_str(&raw)
        .map_err(|e| format!("Invalid config.json format: {e}"))?;
    Ok(migrate_config(parsed))
}

pub fn save_config(shell_dir: &Path, config: &GuiConfig) -> Result<(), String> {
    let cfg_path = config_root(shell_dir).join("config.json");
    let json = serde_json::to_string_pretty(config)
        .map_err(|e| format!("Failed to serialize config: {e}"))?;
    atomic_write(&cfg_path, &json)?;
    // Mirror active profile snapshot
    let prof_path = profiles_root(shell_dir).join(format!("{}.json", sanitize_id(&config.active_profile)));
    atomic_write(&prof_path, &json)?;
    Ok(())
}

pub fn sanitize_id(input: &str) -> String {
    let cleaned: String = input
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c.to_ascii_lowercase()
            } else {
                '-'
            }
        })
        .collect();
    if cleaned.is_empty() {
        "default".to_string()
    } else {
        cleaned
    }
}

pub fn create_backup(shell_dir: &Path, label: &str) -> Result<BackupEntry, String> {
    let ts = Utc::now().format("%Y%m%dT%H%M%S%3fZ").to_string();
    let base_id = format!("{}-{}", ts, sanitize_id(label));
    let root = backups_root(shell_dir);
    let mut id = base_id.clone();
    let mut suffix = 2usize;
    while root.join(&id).exists() {
        id = format!("{base_id}-{suffix}");
        suffix += 1;
    }
    let dest = root.join(&id);
    fs::create_dir_all(&dest)
        .map_err(|e| format!("Failed to create backup dir '{}': {e}", dest.display()))?;

    let mut count = 0usize;
    let shell_nss = shell_dir.join("shell.nss");
    if shell_nss.exists() {
        fs::copy(&shell_nss, dest.join("shell.nss"))
            .map_err(|e| format!("Failed to backup shell.nss: {e}"))?;
        count += 1;
    }

    let imports_dir = shell_dir.join("imports");
    if imports_dir.exists() {
        count += copy_dir_recursive(&imports_dir, &dest.join("imports"))?;
    }

    let meta = BackupEntry {
        id: id.clone(),
        timestamp: Utc::now().to_rfc3339(),
        label: label.to_string(),
        file_count: count,
        path: dest.to_string_lossy().into_owned(),
    };
    let meta_json = serde_json::to_string_pretty(&meta)
        .map_err(|e| format!("Failed to serialize backup metadata: {e}"))?;
    atomic_write(&dest.join("backup.json"), &meta_json)?;
    prune_old_backups(shell_dir, MAX_BACKUPS_KEPT);
    Ok(meta)
}

fn prune_old_backups(shell_dir: &Path, max_keep: usize) {
    let Ok(mut backups) = list_backups(shell_dir) else {
        return;
    };
    if backups.len() <= max_keep {
        return;
    }
    // Always preserve the first "original" snapshot.
    let mut kept = 0usize;
    backups.sort_by(|a, b| b.id.cmp(&a.id));
    for entry in backups {
        if entry.label == "original" {
            continue;
        }
        kept += 1;
        if kept > max_keep {
            let safe_id = sanitize_id(&entry.id);
            let target = backups_root(shell_dir).join(safe_id);
            if target.exists() && target.is_dir() {
                let _ = fs::remove_dir_all(&target);
            }
        }
    }
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<usize, String> {
    let mut count = 0usize;
    fs::create_dir_all(dst).map_err(|e| format!("mkdir '{}': {e}", dst.display()))?;
    for entry in fs::read_dir(src).map_err(|e| format!("readdir '{}': {e}", src.display()))? {
        let entry = entry.map_err(|e| e.to_string())?;
        let ft = entry.file_type().map_err(|e| e.to_string())?;
        // Never follow symlinks/junctions when backing up or restoring.
        if ft.is_symlink() {
            continue;
        }
        let path = entry.path();
        let target = dst.join(entry.file_name());
        if ft.is_dir() {
            count += copy_dir_recursive(&path, &target)?;
        } else if ft.is_file() {
            fs::copy(&path, &target).map_err(|e| format!("copy '{}': {e}", path.display()))?;
            count += 1;
        }
    }
    Ok(count)
}

pub fn list_backups(shell_dir: &Path) -> Result<Vec<BackupEntry>, String> {
    let root = backups_root(shell_dir);
    if !root.exists() {
        return Ok(vec![]);
    }
    let mut entries = Vec::new();
    for item in fs::read_dir(&root).map_err(|e| e.to_string())? {
        let item = item.map_err(|e| e.to_string())?;
        let p = item.path();
        if !p.is_dir() {
            continue;
        }
        let meta_path = p.join("backup.json");
        if meta_path.exists() {
            if let Ok(raw) = fs::read_to_string(&meta_path) {
                if let Ok(meta) = serde_json::from_str::<BackupEntry>(&raw) {
                    entries.push(meta);
                    continue;
                }
            }
        }
        let id = item.file_name().to_string_lossy().into_owned();
        entries.push(BackupEntry {
            id: id.clone(),
            timestamp: id.clone(),
            label: "snapshot".to_string(),
            file_count: 0,
            path: p.to_string_lossy().into_owned(),
        });
    }
    entries.sort_by(|a, b| b.id.cmp(&a.id));
    Ok(entries)
}

pub fn restore_backup(shell_dir: &Path, backup_id: &str) -> Result<Vec<String>, String> {
    let safe_id = sanitize_id(backup_id);
    if safe_id.is_empty() || safe_id != backup_id.trim() && backup_id.contains("..") {
        return Err(format!("Invalid backup id '{backup_id}'."));
    }
    let root = backups_root(shell_dir);
    let src_dir = resolve_safe_child(&root, &safe_id)?;
    if !src_dir.exists() || !src_dir.is_dir() {
        return Err(format!("Backup '{backup_id}' not found."));
    }
    let mut restored = Vec::new();
    let shell_nss = src_dir.join("shell.nss");
    if shell_nss.exists() {
        let content = fs::read(&shell_nss)
            .map_err(|e| format!("Failed to read backup shell.nss: {e}"))?;
        atomic_write_bytes(&shell_dir.join("shell.nss"), &content)?;
        restored.push("shell.nss".to_string());
    }
    let imports_src = src_dir.join("imports");
    if imports_src.exists() && imports_src.is_dir() {
        // Stage copy into a temp directory before swapping imports/gui so failures never wipe menus.
        let imports_dst = shell_dir.join("imports");
        let gui_dir = imports_dst.join("gui");
        let stage_dir = imports_dst.join(format!(".restore-{}.tmp", std::process::id()));
        if stage_dir.exists() {
            let _ = fs::remove_dir_all(&stage_dir);
        }
        if let Err(e) = copy_dir_recursive(&imports_src, &stage_dir) {
            let _ = fs::remove_dir_all(&stage_dir);
            return Err(format!("Failed staging backup restore: {e}"));
        }
        // Only replace imports/gui after staging succeeds; keep imports/custom untouched if absent.
        let staged_gui = stage_dir.join("gui");
        if staged_gui.exists() {
            if gui_dir.exists() {
                fs::remove_dir_all(&gui_dir)
                    .map_err(|e| format!("Failed clearing imports/gui: {e}"))?;
            }
            copy_dir_recursive(&staged_gui, &gui_dir)?;
        }
        // Copy any other backed-up entries under imports/ (e.g. imports/custom or imports/images.nss).
        for entry in fs::read_dir(&stage_dir).map_err(|e| e.to_string())? {
            let entry = entry.map_err(|e| e.to_string())?;
            if entry.file_name() == "gui" {
                continue;
            }
            let src_entry = entry.path();
            let dst_entry = imports_dst.join(entry.file_name());
            if src_entry.is_dir() {
                copy_dir_recursive(&src_entry, &dst_entry)?;
            } else if src_entry.is_file() {
                fs::copy(&src_entry, &dst_entry)
                    .map_err(|e| format!("copy '{}': {e}", src_entry.display()))?;
            }
        }
        let _ = fs::remove_dir_all(&stage_dir);
        restored.push("imports/".to_string());
    }
    Ok(restored)
}

pub fn apply_config(shell_dir: &Path, config: &GuiConfig) -> Result<ApplyResult, String> {
    // 1. Always create a timestamped backup before applying
    let backup_label = if list_backups(shell_dir)?.is_empty() {
        "original"
    } else {
        "pre-apply"
    };
    let backup = create_backup(shell_dir, backup_label)?;

    // 2. Compile atomically
    let compiled = compiler::compile_config(config);
    let mut warnings = compiled.warnings;
    let mut written = Vec::new();
    for (rel_path, content) in &compiled.files {
        let target = resolve_safe_child(shell_dir, rel_path)?;
        atomic_write(&target, content)?;
        written.push(rel_path.clone());
    }

    // Remove stale optional generated files when their collections are emptied.
    for optional in ["imports/gui/variables.nss", "imports/gui/assets.nss"] {
        if !compiled.files.contains_key(optional) {
            if let Ok(stale) = resolve_safe_child(shell_dir, optional) {
                if stale.exists() {
                    let _ = fs::remove_file(&stale);
                }
            }
        }
    }

    // 3. Ensure imports/custom/ directory exists and write any managed raw module content
    let custom_dir = shell_dir.join("imports").join("custom");
    fs::create_dir_all(&custom_dir).map_err(|e| e.to_string())?;
    for module in &config.external_modules {
        if let Some(content) = &module.content {
            match resolve_safe_child(shell_dir, &module.path) {
                Ok(target) => {
                    atomic_write(&target, content)?;
                    written.push(module.path.clone());
                }
                Err(e) => warnings.push(format!("Skipped custom module '{}': {e}", module.path)),
            }
        }
    }

    // 4. Persist GUI config.json
    save_config(shell_dir, config)?;

    Ok(ApplyResult {
        backup_id: backup.id,
        written_files: written,
        warnings,
    })
}

pub fn read_existing_files(shell_dir: &Path, rel_paths: &[String]) -> BTreeMap<String, String> {
    let mut map = BTreeMap::new();
    for rel in rel_paths {
        let Ok(target) = resolve_safe_child(shell_dir, rel) else {
            continue;
        };
        if let Ok(text) = fs::read_to_string(target) {
            map.insert(rel.clone(), text);
        }
    }
    map
}

pub fn load_profile(shell_dir: &Path, profile_id: &str) -> Result<Option<GuiConfig>, String> {
    let safe_id = sanitize_id(profile_id);
    let path = resolve_safe_child(&profiles_root(shell_dir), &format!("{safe_id}.json"))?;
    if !path.exists() {
        return Ok(None);
    }
    let raw = fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read profile '{}': {e}", path.display()))?;
    let parsed: GuiConfig = serde_json::from_str(&raw)
        .map_err(|e| format!("Invalid profile JSON '{}': {e}", path.display()))?;
    Ok(Some(migrate_config(parsed)))
}

pub fn delete_profile(shell_dir: &Path, profile_id: &str) -> Result<(), String> {
    let safe_id = sanitize_id(profile_id);
    if safe_id == "default" {
        return Err("The default profile cannot be deleted.".to_string());
    }
    let path = resolve_safe_child(&profiles_root(shell_dir), &format!("{safe_id}.json"))?;
    if path.exists() {
        fs::remove_file(&path)
            .map_err(|e| format!("Failed to delete profile '{safe_id}': {e}"))?;
    }
    Ok(())
}

pub fn write_asset_file(
    shell_dir: &Path,
    filename: &str,
    data_base64: &str,
) -> Result<String, String> {
    let base_name = Path::new(filename.trim())
        .file_name()
        .and_then(|s| s.to_str())
        .ok_or_else(|| "Invalid asset filename.".to_string())?;
    if base_name.contains("..") || base_name.is_empty() {
        return Err("Invalid asset filename.".to_string());
    }
    let ext = Path::new(base_name)
        .extension()
        .and_then(|s| s.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();
    if !ALLOWED_ASSET_EXTENSIONS.contains(&ext.as_str()) {
        return Err(format!("Unsupported asset extension '.{ext}'."));
    }
    let payload = data_base64
        .split_once(',')
        .map(|(_, rest)| rest)
        .unwrap_or(data_base64);
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(payload.trim())
        .map_err(|e| format!("Invalid base64 asset data: {e}"))?;
    if bytes.is_empty() {
        return Err("Asset file is empty.".to_string());
    }
    if bytes.len() > MAX_ASSET_BYTES {
        return Err("Asset file exceeds the 2 MB limit.".to_string());
    }
    let rel = format!("imports/gui/assets/{base_name}");
    let target = resolve_safe_child(shell_dir, &rel)?;
    atomic_write_bytes(&target, &bytes)?;
    Ok(rel)
}

pub fn list_profiles(shell_dir: &Path, active: &str) -> Result<Vec<ProfileEntry>, String> {
    let root = profiles_root(shell_dir);
    if !root.exists() {
        return Ok(vec![ProfileEntry {
            id: "default".to_string(),
            name: "Default".to_string(),
            active: true,
            updated_at: Utc::now().to_rfc3339(),
        }]);
    }
    let mut out = Vec::new();
    for item in fs::read_dir(&root).map_err(|e| e.to_string())? {
        let item = item.map_err(|e| e.to_string())?;
        let p = item.path();
        if p.extension().and_then(|s| s.to_str()) != Some("json") {
            continue;
        }
        let id = p.file_stem().unwrap_or_default().to_string_lossy().into_owned();
        let updated_at = item
            .metadata()
            .ok()
            .and_then(|m| m.modified().ok())
            .map(|t| chrono::DateTime::<Utc>::from(t).to_rfc3339())
            .unwrap_or_default();
        out.push(ProfileEntry {
            active: id == sanitize_id(active),
            name: id.replace('-', " "),
            id,
            updated_at,
        });
    }
    out.sort_by(|a, b| a.id.cmp(&b.id));
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_resolve_safe_child_blocks_traversal_and_absolute_paths() {
        let base = std::env::temp_dir().join(format!("nss-store-test-{}", std::process::id()));
        let _ = fs::create_dir_all(&base);
        assert!(resolve_safe_child(&base, "imports/gui/menus.nss").is_ok());
        assert!(resolve_safe_child(&base, "").is_err());
        assert!(resolve_safe_child(&base, "../outside.nss").is_err());
        assert!(resolve_safe_child(&base, "imports/../../outside.nss").is_err());
        assert!(resolve_safe_child(&base, "/etc/passwd").is_err());
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn test_sanitize_id_and_delete_default_guard() {
        assert_eq!(sanitize_id("../../Evil Name!"), "------evil-name-");
        assert_eq!(sanitize_id(""), "default");
        let base = std::env::temp_dir().join(format!("nss-store-del-{}", std::process::id()));
        assert!(delete_profile(&base, "default").is_err());
        assert!(restore_backup(&base, "../../etc").is_err());
    }

    #[test]
    fn test_cleanup_stale_temp_files_migrates_legacy_and_clears_tmp() {
        let base = std::env::temp_dir().join(format!("nss-store-clean-{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(base.join(".studio/profiles")).unwrap();
        fs::create_dir_all(base.join("imports/gui")).unwrap();
        fs::create_dir_all(base.join("imports/.restore-123.tmp")).unwrap();
        fs::write(base.join(".studio/config.json"), b"{\"schemaVersion\":1}").unwrap();
        fs::write(base.join(".studio/profiles/default.json"), b"{}").unwrap();
        fs::write(base.join(".config.json.99.tmp"), b"orphan").unwrap();
        fs::write(base.join("imports/gui/.menus.nss.99.tmp"), b"orphan").unwrap();
        fs::write(base.join("imports/gui/menus.nss"), b"keep").unwrap();

        cleanup_stale_temp_files(&base);

        assert!(!base.join(".studio").exists());
        assert!(base.join(".gui/config.json").exists());
        assert!(base.join(".gui/profiles/default.json").exists());
        assert!(!base.join(".config.json.99.tmp").exists());
        assert!(!base.join("imports/gui/.menus.nss.99.tmp").exists());
        assert!(!base.join("imports/.restore-123.tmp").exists());
        assert!(base.join("imports/gui/menus.nss").exists());
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn test_default_and_migrate_include_curated_cleanup_rules_disabled() {
        let def = GuiConfig::default();
        assert_eq!(def.cleanup_rules.len(), 17);
        assert!(def.cleanup_rules.iter().all(|r| r.curated && !r.enabled));

        let mut legacy = def.clone();
        legacy.cleanup_rules = vec![];
        let migrated = migrate_config(legacy);
        assert_eq!(migrated.cleanup_rules.len(), 17);
        assert!(migrated.cleanup_rules.iter().all(|r| r.curated && !r.enabled));
    }
}
