pub mod commands;
pub mod compiler;
pub mod parser;
pub mod state;
pub mod updater;
pub mod watcher;
pub mod win;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Opportunistically sweep leftover temp update files/backups on a background thread.
    std::thread::spawn(|| {
        updater::cleanup_stale_update_artifacts();
        if let Some(dir) = win::detect_shell_dir(None) {
            state::store::cleanup_stale_temp_files(&dir);
        }
    });

    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            commands::get_system_status,
            commands::load_config,
            commands::save_config,
            commands::compile_preview,
            commands::apply_config,
            commands::read_existing_files,
            commands::validate_nss,
            commands::list_backups,
            commands::create_backup,
            commands::restore_backup,
            commands::list_profiles,
            commands::load_profile,
            commands::delete_profile,
            commands::write_asset_file,
            commands::run_shell_cli,
            commands::open_folder,
            commands::get_registry_diagnostics,
            commands::list_system_fonts,
            commands::get_active_window_info,
            commands::extract_icons,
            commands::discover_shell_menu_items,
            commands::ensure_win11_full_menu,
            commands::read_shell_log,
            commands::clear_shell_log,
            commands::list_screenshots,
            commands::check_for_update,
            commands::download_and_install_update,
            commands::open_url,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Nilesoft Shell GUI");
}
