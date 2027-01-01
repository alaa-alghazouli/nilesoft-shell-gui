use crate::compiler;
use crate::parser::{self, ValidationResult};
use crate::state::schema::{CompiledOutput, GuiConfig};
use crate::state::store::{self, ApplyResult, BackupEntry, ProfileEntry};
use crate::updater::{self, UpdateCheckResult};
use crate::watcher::{self, LogEntry, ScreenshotEntry};
use crate::win::{
    self, ActiveWindowInfo, CliResult, DiscoveredMenuItem, ExtractedIcon, RegistryDiagItem,
    SystemStatus,
};
use std::collections::BTreeMap;
use std::path::PathBuf;

fn resolve_dir(override_dir: Option<String>) -> Result<PathBuf, String> {
    win::detect_shell_dir(override_dir.as_deref())
        .ok_or_else(|| "Could not locate Nilesoft Shell install directory. Please select it in Settings.".to_string())
}

async fn run_blocking<T, F>(f: F) -> Result<T, String>
where
    T: Send + 'static,
    F: FnOnce() -> T + Send + 'static,
{
    tauri::async_runtime::spawn_blocking(f)
        .await
        .map_err(|e| format!("Background task failed: {e}"))
}

#[tauri::command]
pub async fn get_system_status(shell_dir: Option<String>) -> Result<SystemStatus, String> {
    run_blocking(move || win::get_system_status(shell_dir.as_deref())).await
}

#[tauri::command]
pub async fn load_config(shell_dir: Option<String>) -> Result<GuiConfig, String> {
    run_blocking(move || {
        let dir = resolve_dir(shell_dir)?;
        store::load_config(&dir)
    })
    .await?
}

#[tauri::command]
pub async fn save_config(shell_dir: Option<String>, config: GuiConfig) -> Result<(), String> {
    run_blocking(move || {
        let dir = resolve_dir(shell_dir)?;
        store::save_config(&dir, &config)
    })
    .await?
}

#[tauri::command]
pub fn compile_preview(config: GuiConfig) -> CompiledOutput {
    compiler::compile_config(&config)
}

#[tauri::command]
pub async fn apply_config(
    shell_dir: Option<String>,
    config: GuiConfig,
) -> Result<ApplyResult, String> {
    run_blocking(move || {
        let dir = resolve_dir(shell_dir)?;
        store::apply_config(&dir, &config)
    })
    .await?
}

#[tauri::command]
pub async fn read_existing_files(
    shell_dir: Option<String>,
    rel_paths: Vec<String>,
) -> Result<BTreeMap<String, String>, String> {
    run_blocking(move || {
        let dir = resolve_dir(shell_dir)?;
        Ok(store::read_existing_files(&dir, &rel_paths))
    })
    .await?
}

#[tauri::command]
pub fn validate_nss(source: String) -> ValidationResult {
    parser::validate_nss(&source)
}

#[tauri::command]
pub async fn list_backups(shell_dir: Option<String>) -> Result<Vec<BackupEntry>, String> {
    run_blocking(move || {
        let dir = resolve_dir(shell_dir)?;
        store::list_backups(&dir)
    })
    .await?
}

#[tauri::command]
pub async fn create_backup(
    shell_dir: Option<String>,
    label: String,
) -> Result<BackupEntry, String> {
    run_blocking(move || {
        let dir = resolve_dir(shell_dir)?;
        store::create_backup(&dir, &label)
    })
    .await?
}

#[tauri::command]
pub async fn restore_backup(
    shell_dir: Option<String>,
    backup_id: String,
) -> Result<Vec<String>, String> {
    run_blocking(move || {
        let dir = resolve_dir(shell_dir)?;
        store::restore_backup(&dir, &backup_id)
    })
    .await?
}

#[tauri::command]
pub async fn list_profiles(
    shell_dir: Option<String>,
    active: String,
) -> Result<Vec<ProfileEntry>, String> {
    run_blocking(move || {
        let dir = resolve_dir(shell_dir)?;
        store::list_profiles(&dir, &active)
    })
    .await?
}

#[tauri::command]
pub async fn load_profile(
    shell_dir: Option<String>,
    profile_id: String,
) -> Result<Option<GuiConfig>, String> {
    run_blocking(move || {
        let dir = resolve_dir(shell_dir)?;
        store::load_profile(&dir, &profile_id)
    })
    .await?
}

#[tauri::command]
pub async fn delete_profile(shell_dir: Option<String>, profile_id: String) -> Result<(), String> {
    run_blocking(move || {
        let dir = resolve_dir(shell_dir)?;
        store::delete_profile(&dir, &profile_id)
    })
    .await?
}

#[tauri::command]
pub async fn write_asset_file(
    shell_dir: Option<String>,
    filename: String,
    data_base64: String,
) -> Result<String, String> {
    run_blocking(move || {
        let dir = resolve_dir(shell_dir)?;
        store::write_asset_file(&dir, &filename, &data_base64)
    })
    .await?
}

#[tauri::command]
pub async fn run_shell_cli(
    window: tauri::WebviewWindow,
    shell_dir: Option<String>,
    args: Vec<String>,
    elevate: bool,
) -> Result<CliResult, String> {
    #[cfg(windows)]
    let parent_hwnd: Option<isize> = window.hwnd().ok().map(|h| h.0 as isize);
    #[cfg(not(windows))]
    let parent_hwnd: Option<isize> = {
        let _ = window;
        None
    };

    run_blocking(move || {
        let dir = resolve_dir(shell_dir)?;
        win::run_shell_cli(&dir, &args, elevate, parent_hwnd)
    })
    .await?
}

#[tauri::command]
pub fn open_folder(path: String) -> Result<(), String> {
    win::open_folder(&PathBuf::from(path))
}

#[tauri::command]
pub async fn get_registry_diagnostics() -> Result<Vec<RegistryDiagItem>, String> {
    run_blocking(win::get_registry_diagnostics).await
}

#[tauri::command]
pub async fn list_system_fonts() -> Result<Vec<String>, String> {
    run_blocking(win::list_system_fonts).await
}

#[tauri::command]
pub fn get_active_window_info() -> Option<ActiveWindowInfo> {
    win::get_active_window_info()
}

#[tauri::command]
pub async fn extract_icons(path: String) -> Result<Vec<ExtractedIcon>, String> {
    run_blocking(move || win::extract_icons_from_binary(&path)).await?
}

#[tauri::command]
pub async fn discover_shell_menu_items() -> Result<Vec<DiscoveredMenuItem>, String> {
    run_blocking(win::discover_shell_menu_items).await
}

#[tauri::command]
pub async fn ensure_win11_full_menu() -> Result<bool, String> {
    run_blocking(win::ensure_win11_full_menu).await?
}

#[tauri::command]
pub async fn read_shell_log(
    shell_dir: Option<String>,
    max_lines: Option<usize>,
) -> Result<Vec<LogEntry>, String> {
    run_blocking(move || {
        let dir = resolve_dir(shell_dir)?;
        watcher::read_shell_log(&dir, max_lines.unwrap_or(500))
    })
    .await?
}

#[tauri::command]
pub async fn clear_shell_log(shell_dir: Option<String>) -> Result<(), String> {
    run_blocking(move || {
        let dir = resolve_dir(shell_dir)?;
        watcher::clear_shell_log(&dir)
    })
    .await?
}

#[tauri::command]
pub async fn list_screenshots(directory: String) -> Result<Vec<ScreenshotEntry>, String> {
    run_blocking(move || watcher::list_screenshots(&PathBuf::from(directory))).await?
}

#[tauri::command]
pub async fn check_for_update(
    channel: Option<String>,
    installed_build: Option<String>,
) -> Result<UpdateCheckResult, String> {
    updater::check_for_update(channel, installed_build).await
}

#[tauri::command]
pub async fn download_and_install_update(
    app: tauri::AppHandle,
    channel: Option<String>,
) -> Result<String, String> {
    updater::download_and_install_update(app, channel).await
}

#[tauri::command]
pub fn open_url(url: String) -> Result<(), String> {
    updater::open_release_url(&url)
}
