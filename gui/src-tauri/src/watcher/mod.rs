use base64::Engine;
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::{Read, Seek, SeekFrom};
use std::path::Path;

const MAX_LOG_TAIL_BYTES: u64 = 512 * 1024;
const MAX_SCREENSHOTS: usize = 24;
const MAX_SCREENSHOT_INLINE_BYTES: u64 = 2 * 1024 * 1024;
const MAX_SCREENSHOT_TOTAL_BYTES: u64 = 12 * 1024 * 1024;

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
    let mut file =
        fs::File::open(&path).map_err(|e| format!("Failed to open '{}': {e}", path.display()))?;
    let file_len = file
        .metadata()
        .map_err(|e| format!("Failed to stat '{}': {e}", path.display()))?
        .len();
    let offset = file_len.saturating_sub(MAX_LOG_TAIL_BYTES);
    if offset > 0 {
        file.seek(SeekFrom::Start(offset))
            .map_err(|e| format!("Failed to seek '{}': {e}", path.display()))?;
    }
    let mut buf = Vec::new();
    file.read_to_end(&mut buf)
        .map_err(|e| format!("Failed to read '{}': {e}", path.display()))?;
    let content = String::from_utf8_lossy(&buf);
    let mut all_lines: Vec<&str> = content.lines().collect();
    // Drop a potentially partial first line when seeking mid-file.
    if offset > 0 && !all_lines.is_empty() {
        all_lines.remove(0);
    }
    let keep = max_lines.max(1);
    let start = all_lines.len().saturating_sub(keep);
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
    if !dir.exists() || !dir.is_dir() {
        return Ok(vec![]);
    }
    let mut candidates = Vec::new();
    for item in fs::read_dir(dir).map_err(|e| e.to_string())? {
        let item = item.map_err(|e| e.to_string())?;
        let ft = match item.file_type() {
            Ok(t) => t,
            Err(_) => continue,
        };
        if !ft.is_file() {
            continue;
        }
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
        let name = item.file_name().to_string_lossy().into_owned();
        candidates.push((name, p, ext, size));
    }
    candidates.sort_by(|a, b| b.0.cmp(&a.0));
    candidates.truncate(MAX_SCREENSHOTS);

    let mut total_inlined: u64 = 0;
    let mut out = Vec::new();
    for (name, p, ext, size) in candidates {
        let mime = match ext.as_str() {
            "jpg" | "jpeg" => "image/jpeg",
            "bmp" => "image/bmp",
            "webp" => "image/webp",
            _ => "image/png",
        };
        let can_inline = size <= MAX_SCREENSHOT_INLINE_BYTES
            && total_inlined.saturating_add(size) <= MAX_SCREENSHOT_TOTAL_BYTES;
        let data_url = if can_inline {
            fs::read(&p).ok().map(|bytes| {
                total_inlined = total_inlined.saturating_add(bytes.len() as u64);
                format!(
                    "data:{mime};base64,{}",
                    base64::engine::general_purpose::STANDARD.encode(&bytes)
                )
            })
        } else {
            None
        };
        out.push(ScreenshotEntry {
            name,
            path: p.to_string_lossy().into_owned(),
            size_bytes: size,
            data_url,
        });
    }
    Ok(out)
}
