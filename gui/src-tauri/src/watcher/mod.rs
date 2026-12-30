use base64::Engine;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LogEntry {
    pub line_number: usize,
    pub level: String, // "info" | "warning" | "error" | "debug"
    pub raw: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenshotEntry {
    pub name: String,
    pub path: String,
    pub size_bytes: u64,
    pub data_url: Option<String>,
}

pub fn shell_log_path(shell_dir: &Path) -> std::path::PathBuf {
    shell_dir.join("shell.log")
}

pub fn read_shell_log(shell_dir: &Path, max_lines: usize) -> Result<Vec<LogEntry>, String> {
    let path = shell_log_path(shell_dir);
    if !path.exists() {
        return Ok(vec![]);
    }
    let content = fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read '{}': {e}", path.display()))?;
    let all_lines: Vec<&str> = content.lines().collect();
    let start = all_lines.len().saturating_sub(max_lines.max(50));
    let mut entries = Vec::new();
    for (idx, line) in all_lines[start..].iter().enumerate() {
        let lower = line.to_ascii_lowercase();
        let level = if lower.contains("error") || lower.contains("[err]") {
            "error"
        } else if lower.contains("warn") {
            "warning"
        } else if lower.contains("debug") || lower.contains("trace") {
            "debug"
        } else {
            "info"
        };
        entries.push(LogEntry {
            line_number: start + idx + 1,
            level: level.to_string(),
            raw: (*line).to_string(),
        });
    }
    Ok(entries)
}

pub fn clear_shell_log(shell_dir: &Path) -> Result<(), String> {
    let path = shell_log_path(shell_dir);
    if path.exists() {
        fs::write(&path, "").map_err(|e| format!("Failed to clear log: {e}"))?;
    }
    Ok(())
}

pub fn list_screenshots(dir: &Path) -> Result<Vec<ScreenshotEntry>, String> {
    if !dir.exists() {
        return Ok(vec![]);
    }
    let mut out = Vec::new();
    for item in fs::read_dir(dir).map_err(|e| e.to_string())? {
        let item = item.map_err(|e| e.to_string())?;
        let p = item.path();
        let ext = p
            .extension()
            .and_then(|s| s.to_str())
            .map(|s| s.to_ascii_lowercase())
            .unwrap_or_default();
        if !matches!(ext.as_str(), "png" | "bmp" | "jpg" | "jpeg" | "webp") {
            continue;
        }
        let size = item.metadata().map(|m| m.len()).unwrap_or(0);
        let mime = match ext.as_str() {
            "jpg" | "jpeg" => "image/jpeg",
            "bmp" => "image/bmp",
            "webp" => "image/webp",
            _ => "image/png",
        };
        let data_url = if size <= 5 * 1024 * 1024 {
            fs::read(&p).ok().map(|bytes| {
                format!(
                    "data:{mime};base64,{}",
                    base64::engine::general_purpose::STANDARD.encode(&bytes)
                )
            })
        } else {
            None
        };
        out.push(ScreenshotEntry {
            name: item.file_name().to_string_lossy().into_owned(),
            path: p.to_string_lossy().into_owned(),
            size_bytes: size,
            data_url,
        });
    }
    out.sort_by(|a, b| b.name.cmp(&a.name));
    Ok(out)
}
