use crate::compiler;
use crate::parser::{self, ValidationResult};
use crate::state::schema::{CompiledOutput, StudioConfig};
use crate::state::store::{self, ApplyResult, BackupEntry, ProfileEntry};
use crate::updater::{self, UpdateCheckResult};
use crate::watcher::{self, LogEntry, ScreenshotEntry};
use crate::win::{
    self, ActiveWindowInfo, CliResult, ExtractedIcon, RegistryDiagItem, SystemStatus,
};
use std::collections::BTreeMap;
use std::path::PathBuf;

fn resolve_dir(override_dir: Option<String>) -> Result<PathBuf, String> {
    win::detect_shell_dir(override_dir.as_deref())
        .ok_or_else(|| "Could not locate Nilesoft Shell install directory. Please select it in Settings.".to_string())
}

#[tauri::command]
pub fn get_system_status(shell_dir: Option<String>) -> SystemStatus {
    win::get_system_status(shell_dir.as_deref())
}

#[tauri::command]
pub fn load_config(shell_dir: Option<String>) -> Result<StudioConfig, String> {
    let dir = resolve_dir(shell_dir)?;
    store::load_config(&dir)
}

#[tauri::command]
pub fn save_config(shell_dir: Option<String>, config: StudioConfig) -> Result<(), String> {
    let dir = resolve_dir(shell_dir)?;
    store::save_config(&dir, &config)
}

#[tauri::command]
pub fn compile_preview(config: StudioConfig) -> CompiledOutput {
    compiler::compile_config(&config)
}

#[tauri::command]
pub fn apply_config(shell_dir: Option<String>, config: StudioConfig) -> Result<ApplyResult, String> {
    let dir = resolve_dir(shell_dir)?;
    store::apply_config(&dir, &config)
}

#[tauri::command]
pub fn read_existing_files(
    shell_dir: Option<String>,
    rel_paths: Vec<String>,
) -> Result<BTreeMap<String, String>, String> {
    let dir = resolve_dir(shell_dir)?;
    Ok(store::read_existing_files(&dir, &rel_paths))
}

#[tauri::command]
pub fn validate_nss(source: String) -> ValidationResult {
    parser::validate_nss(&source)
}

#[tauri::command]
pub fn list_backups(shell_dir: Option<String>) -> Result<Vec<BackupEntry>, String> {
    let dir = resolve_dir(shell_dir)?;
    store::list_backups(&dir)
}

#[tauri::command]
pub fn create_backup(shell_dir: Option<String>, label: String) -> Result<BackupEntry, String> {
    let dir = resolve_dir(shell_dir)?;
    store::create_backup(&dir, &label)
}

#[tauri::command]
pub fn restore_backup(shell_dir: Option<String>, backup_id: String) -> Result<Vec<String>, String> {
    let dir = resolve_dir(shell_dir)?;
    store::restore_backup(&dir, &backup_id)
}

#[tauri::command]
pub fn list_profiles(shell_dir: Option<String>, active: String) -> Result<Vec<ProfileEntry>, String> {
    let dir = resolve_dir(shell_dir)?;
    store::list_profiles(&dir, &active)
}

#[tauri::command]
pub fn run_shell_cli(
    shell_dir: Option<String>,
    args: Vec<String>,
    elevate: bool,
) -> Result<CliResult, String> {
    let dir = resolve_dir(shell_dir)?;
    win::run_shell_cli(&dir, &args, elevate)
}

#[tauri::command]
pub fn open_folder(path: String) -> Result<(), String> {
    win::open_folder(&PathBuf::from(path))
}

#[tauri::command]
pub fn get_registry_diagnostics() -> Vec<RegistryDiagItem> {
    win::get_registry_diagnostics()
}

#[tauri::command]
pub fn list_system_fonts() -> Vec<String> {
    win::list_system_fonts()
}

#[tauri::command]
pub fn get_active_window_info() -> Option<ActiveWindowInfo> {
    win::get_active_window_info()
}

#[tauri::command]
pub fn extract_icons(path: String) -> Result<Vec<ExtractedIcon>, String> {
    win::extract_icons_from_binary(&path)
}

#[tauri::command]
pub fn read_shell_log(shell_dir: Option<String>, max_lines: Option<usize>) -> Result<Vec<LogEntry>, String> {
    let dir = resolve_dir(shell_dir)?;
    watcher::read_shell_log(&dir, max_lines.unwrap_or(500))
}

#[tauri::command]
pub fn clear_shell_log(shell_dir: Option<String>) -> Result<(), String> {
    let dir = resolve_dir(shell_dir)?;
    watcher::clear_shell_log(&dir)
}

#[tauri::command]
pub fn list_screenshots(directory: String) -> Result<Vec<ScreenshotEntry>, String> {
    watcher::list_screenshots(&PathBuf::from(directory))
}

#[tauri::command]
pub async fn check_for_update(channel: Option<String>) -> Result<UpdateCheckResult, String> {
    updater::check_for_update(channel).await
}

#[tauri::command]
pub async fn download_and_install_update(
    app: tauri::AppHandle,
    asset_url: String,
    asset_name: String,
    expected_sha256: Option<String>,
) -> Result<String, String> {
    updater::download_and_install_update(app, asset_url, asset_name, expected_sha256).await
}

#[tauri::command]
pub fn open_url(url: String) -> Result<(), String> {
    updater::open_release_url(&url)
}
