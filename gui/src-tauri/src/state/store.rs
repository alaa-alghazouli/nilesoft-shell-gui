use crate::compiler;
use crate::state::schema::{StudioConfig, CURRENT_SCHEMA_VERSION};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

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

pub fn migrate_config(mut config: StudioConfig) -> StudioConfig {
    if config.schema_version < CURRENT_SCHEMA_VERSION {
        config.schema_version = CURRENT_SCHEMA_VERSION;
    }
    config
}

pub fn config_root(shell_dir: &Path) -> PathBuf {
    shell_dir.join(".studio")
}

pub fn backups_root(shell_dir: &Path) -> PathBuf {
    shell_dir.join(".backups")
}

pub fn profiles_root(shell_dir: &Path) -> PathBuf {
    config_root(shell_dir).join("profiles")
}

pub fn atomic_write(path: &Path, content: &str) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create directory '{}': {e}", parent.display()))?;
    }
    let tmp = path.with_extension(format!(
        "{}.tmp",
        path.extension().and_then(|s| s.to_str()).unwrap_or("nss")
    ));
    match fs::write(&tmp, content.as_bytes()) {
        Ok(()) => {
            fs::rename(&tmp, path)
                .map_err(|e| format!("Failed to replace '{}': {e}", path.display()))?;
            Ok(())
        }
        // In per-machine Program Files installs, Users have Modify access on shell.nss
        // itself while the parent install directory stays protected from creating new files.
        Err(e) if e.kind() == std::io::ErrorKind::PermissionDenied => fs::write(path, content.as_bytes())
            .map_err(|we| format!("Failed to write '{}': {we}", path.display())),
        Err(e) => Err(format!("Failed to write temp file '{}': {e}", tmp.display())),
    }
}

pub fn load_config(shell_dir: &Path) -> Result<StudioConfig, String> {
    let cfg_path = config_root(shell_dir).join("config.json");
    if !cfg_path.exists() {
        return Ok(StudioConfig {
            shell_install_dir: Some(shell_dir.to_string_lossy().into_owned()),
            ..StudioConfig::default()
        });
    }
    let raw = fs::read_to_string(&cfg_path)
        .map_err(|e| format!("Failed to read config '{}': {e}", cfg_path.display()))?;
    let parsed: StudioConfig = serde_json::from_str(&raw)
        .map_err(|e| format!("Invalid config.json format: {e}"))?;
    Ok(migrate_config(parsed))
}

pub fn save_config(shell_dir: &Path, config: &StudioConfig) -> Result<(), String> {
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
    let ts = Utc::now().format("%Y%m%dT%H%M%SZ").to_string();
    let id = format!("{}-{}", ts, sanitize_id(label));
    let dest = backups_root(shell_dir).join(&id);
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
    Ok(meta)
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<usize, String> {
    let mut count = 0usize;
    fs::create_dir_all(dst).map_err(|e| format!("mkdir '{}': {e}", dst.display()))?;
    for entry in fs::read_dir(src).map_err(|e| format!("readdir '{}': {e}", src.display()))? {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        let target = dst.join(entry.file_name());
        if path.is_dir() {
            count += copy_dir_recursive(&path, &target)?;
        } else if path.is_file() {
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
    let src = backups_root(shell_dir).join(backup_id);
    let src_dir = if src.exists() {
        src
    } else {
        backups_root(shell_dir).join(safe_id)
    };
    if !src_dir.exists() {
        return Err(format!("Backup '{backup_id}' not found."));
    }
    let mut restored = Vec::new();
    let shell_nss = src_dir.join("shell.nss");
    if shell_nss.exists() {
        fs::copy(&shell_nss, shell_dir.join("shell.nss"))
            .map_err(|e| format!("Failed to restore shell.nss: {e}"))?;
        restored.push("shell.nss".to_string());
    }
    let imports_src = src_dir.join("imports");
    if imports_src.exists() {
        let gui_dir = shell_dir.join("imports").join("gui");
        if gui_dir.exists() {
            let _ = fs::remove_dir_all(&gui_dir);
        }
        copy_dir_recursive(&imports_src, &shell_dir.join("imports"))?;
        restored.push("imports/".to_string());
    }
    Ok(restored)
}

pub fn apply_config(shell_dir: &Path, config: &StudioConfig) -> Result<ApplyResult, String> {
    // 1. Always create a timestamped backup before applying
    let backup_label = if list_backups(shell_dir)?.is_empty() {
        "original"
    } else {
        "pre-apply"
    };
    let backup = create_backup(shell_dir, backup_label)?;

    // 2. Compile atomically
    let compiled = compiler::compile_config(config);
    let mut written = Vec::new();
    for (rel_path, content) in &compiled.files {
        let target = shell_dir.join(rel_path);
        atomic_write(&target, content)?;
        written.push(rel_path.clone());
    }

    // 3. Ensure imports/custom/ directory exists and write any managed raw module content
    let custom_dir = shell_dir.join("imports").join("custom");
    fs::create_dir_all(&custom_dir).map_err(|e| e.to_string())?;
    for module in &config.external_modules {
        if let Some(content) = &module.content {
            // Never allow path traversal outside shell_dir
            if module.path.contains("..") {
                continue;
            }
            let target = shell_dir.join(&module.path);
            atomic_write(&target, content)?;
            written.push(module.path.clone());
        }
    }

    // 4. Persist Studio config.json
    save_config(shell_dir, config)?;

    Ok(ApplyResult {
        backup_id: backup.id,
        written_files: written,
        warnings: compiled.warnings,
    })
}

pub fn read_existing_files(shell_dir: &Path, rel_paths: &[String]) -> BTreeMap<String, String> {
    let mut map = BTreeMap::new();
    for rel in rel_paths {
        if rel.contains("..") {
            continue;
        }
        let target = shell_dir.join(rel);
        if let Ok(text) = fs::read_to_string(target) {
            map.insert(rel.clone(), text);
        }
    }
    map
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
