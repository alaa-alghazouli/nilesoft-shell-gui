use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

pub const CLS_CONTEXT_MENU: &str = "{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF1}";
pub const CLS_ICON_OVERLAY: &str = "{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF2}";
pub const CLS_FOLDER_EXTENSIONS: &str = "{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF3}";
pub const CLS_WIN11_MODERN_MENU: &str = "{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ComStatus {
    pub context_menu: bool,
    pub icon_overlay: bool,
    pub folder_extensions: bool,
    pub win11_classic_override: bool,
    pub nss_association: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemStatus {
    pub platform: String,
    pub is_windows: bool,
    pub is_elevated: bool,
    pub shell_dir: Option<String>,
    pub shell_dll_path: Option<String>,
    pub shell_exe_path: Option<String>,
    pub shell_dll_exists: bool,
    pub shell_version: Option<String>,
    pub arch: String,
    pub com: ComStatus,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegistryDiagItem {
    pub hive: String,
    pub key_path: String,
    pub value_name: Option<String>,
    pub label: String,
    pub status: String, // "ok" | "optional" | "missing" | "unavailable"
    pub detail: String,
    #[serde(default)]
    pub optional: bool,
}

#[cfg(any(windows, test))]
pub(crate) fn build_diag_item(
    hive: &str,
    key_path: String,
    value_name: Option<String>,
    label: &str,
    ok: bool,
    optional: bool,
    off_detail: &str,
) -> RegistryDiagItem {
    let status = if ok {
        "ok"
    } else if optional {
        "optional"
    } else {
        "missing"
    };
    let detail = if ok {
        "Present".to_string()
    } else {
        off_detail.to_string()
    };
    RegistryDiagItem {
        hive: hive.to_string(),
        key_path,
        value_name,
        label: label.to_string(),
        status: status.to_string(),
        detail,
        optional,
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CliResult {
    pub command_line: String,
    pub exit_code: Option<i32>,
    pub success: bool,
    pub stdout: String,
    pub stderr: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActiveWindowInfo {
    pub title: String,
    pub class_name: String,
    pub process_name: String,
    pub pid: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtractedIcon {
    pub index: usize,
    pub data_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DiscoveredMenuItem {
    pub id: String,
    pub label: String,
    /// "verb" | "handler"
    pub source: String,
    /// FSO contexts where Windows shows this item (e.g. "file", "dir", "back.dir")
    pub contexts: Vec<String>,
    pub clsid: Option<String>,
    pub command: Option<String>,
    pub scope: String,
    /// True when the verb has the `Extended` value (Shift + Right-click only)
    pub extended: bool,
    pub app_name: Option<String>,
}

pub fn detect_shell_dir(override_dir: Option<&str>) -> Option<PathBuf> {
    if let Some(dir) = override_dir {
        let p = PathBuf::from(dir);
        if p.exists() {
            return Some(p);
        }
    }
    #[cfg(windows)]
    {
        // Prefer the bundled shell.dll/shell.exe installed right beside the GUI
        if let Ok(exe) = std::env::current_exe() {
            if let Some(parent) = exe.parent() {
                if parent.join("shell.dll").exists() || parent.join("shell.exe").exists() {
                    return Some(parent.to_path_buf());
                }
            }
        }
        let candidates = [
            r"C:\Program Files\Nilesoft Shell GUI",
            r"C:\Program Files\Nilesoft Shell",
            r"C:\Program Files (x86)\Nilesoft Shell",
        ];
        for c in candidates {
            let p = PathBuf::from(c);
            if p.join("shell.dll").exists() || p.join("shell.exe").exists() {
                return Some(p);
            }
        }
    }
    #[cfg(not(windows))]
    {
        if let Ok(cwd) = std::env::current_dir() {
            let candidate = cwd.join(".shell-preview");
            let _ = std::fs::create_dir_all(&candidate);
            return Some(candidate);
        }
    }
    None
}

pub fn get_system_status(override_dir: Option<&str>) -> SystemStatus {
    let dir = detect_shell_dir(override_dir);
    let shell_dll = dir.as_ref().map(|d| d.join("shell.dll"));
    let shell_exe = dir.as_ref().map(|d| d.join("shell.exe"));
    let dll_exists = shell_dll.as_ref().is_some_and(|p| p.exists());

    #[cfg(windows)]
    let (com, is_elevated) = (query_com_status_win(), is_process_elevated_win());
    #[cfg(not(windows))]
    let (com, is_elevated) = (
        ComStatus {
            context_menu: false,
            icon_overlay: false,
            folder_extensions: false,
            win11_classic_override: false,
            nss_association: false,
        },
        false,
    );

    SystemStatus {
        platform: std::env::consts::OS.to_string(),
        is_windows: cfg!(windows),
        is_elevated,
        shell_dir: dir.as_ref().map(|p| p.to_string_lossy().into_owned()),
        shell_dll_path: shell_dll.as_ref().map(|p| p.to_string_lossy().into_owned()),
        shell_exe_path: shell_exe.as_ref().map(|p| p.to_string_lossy().into_owned()),
        shell_dll_exists: dll_exists,
        shell_version: if dll_exists {
            Some("1.9.x".to_string())
        } else {
            None
        },
        arch: std::env::consts::ARCH.to_string(),
        com,
    }
}

pub fn get_registry_diagnostics() -> Vec<RegistryDiagItem> {
    #[cfg(windows)]
    {
        return get_registry_diagnostics_win();
    }
    #[cfg(not(windows))]
    {
        vec![
            RegistryDiagItem {
                hive: "HKCR".into(),
                key_path: format!("CLSID\\{CLS_CONTEXT_MENU}"),
                value_name: None,
                label: "Context Menu COM Handler".into(),
                status: "unavailable".into(),
                detail: "Registry inspection requires Windows.".into(),
                optional: false,
            },
            RegistryDiagItem {
                hive: "HKCR".into(),
                key_path: format!("CLSID\\{CLS_ICON_OVERLAY}"),
                value_name: None,
                label: "Icon Overlay COM Handler".into(),
                status: "unavailable".into(),
                detail: "Registry inspection requires Windows.".into(),
                optional: false,
            },
            RegistryDiagItem {
                hive: "HKCR".into(),
                key_path: format!("CLSID\\{CLS_FOLDER_EXTENSIONS}"),
                value_name: None,
                label: "Folder Extensions COM Handler".into(),
                status: "unavailable".into(),
                detail: "Registry inspection requires Windows.".into(),
                optional: true,
            },
            RegistryDiagItem {
                hive: "HKCU".into(),
                key_path: format!(r"Software\Classes\CLSID\{CLS_WIN11_MODERN_MENU}\InprocServer32"),
                value_name: None,
                label: "Win11 Classic Context Menu Override".into(),
                status: "unavailable".into(),
                detail: "Registry inspection requires Windows.".into(),
                optional: true,
            },
            RegistryDiagItem {
                hive: "HKLM".into(),
                key_path: r"SOFTWARE\Microsoft\Windows\CurrentVersion\Shell Extensions\Approved".into(),
                value_name: Some(CLS_CONTEXT_MENU.into()),
                label: "Approved Shell Extension Entry".into(),
                status: "unavailable".into(),
                detail: "Registry inspection requires Windows.".into(),
                optional: false,
            },
            RegistryDiagItem {
                hive: "HKCR".into(),
                key_path: ".nss".into(),
                value_name: None,
                label: ".nss File Association".into(),
                status: "unavailable".into(),
                detail: "Registry inspection requires Windows.".into(),
                optional: false,
            },
        ]
    }
}

fn is_unc_path(raw: &str) -> bool {
    let trimmed = raw.trim();
    trimmed.starts_with(r"\\") || trimmed.starts_with("//")
}

#[cfg(windows)]
fn quote_windows_arg(arg: &str) -> String {
    if !arg.is_empty() && !arg.chars().any(|c| matches!(c, ' ' | '\t' | '\n' | '\r' | '"')) {
        return arg.to_string();
    }
    let mut out = String::from("\"");
    let mut backslashes = 0usize;
    for ch in arg.chars() {
        match ch {
            '\\' => backslashes += 1,
            '"' => {
                out.extend(std::iter::repeat('\\').take(backslashes * 2 + 1));
                out.push('"');
                backslashes = 0;
            }
            _ => {
                out.extend(std::iter::repeat('\\').take(backslashes));
                out.push(ch);
                backslashes = 0;
            }
        }
    }
    out.extend(std::iter::repeat('\\').take(backslashes * 2));
    out.push('"');
    out
}

const ALLOWED_SHELL_CLI_FLAGS: &[&str] = &[
    "-register",
    "-unregister",
    "-enable",
    "-disable",
    "-treat",
    "-treat-on",
    "-treat-off",
    "-force",
    "-force-on",
    "-force-off",
    "-silent",
    "-restart",
    "-help",
    "-version",
    "-?",
    "-v",
    "-r",
    "-u",
    "-s",
    "-t",
    "-f",
    "-d",
    "-e",
];

fn validate_shell_cli_args(args: &[String]) -> Result<(), String> {
    if args.is_empty() {
        return Err("No shell.exe arguments provided.".to_string());
    }
    for arg in args {
        let lower = arg.trim().to_ascii_lowercase();
        if !ALLOWED_SHELL_CLI_FLAGS.contains(&lower.as_str()) {
            return Err(format!("Unsupported shell.exe flag: '{arg}'."));
        }
    }
    Ok(())
}

pub fn run_shell_cli(
    shell_dir: &Path,
    args: &[String],
    elevate: bool,
    parent_hwnd: Option<isize>,
) -> Result<CliResult, String> {
    validate_shell_cli_args(args)?;
    let exe = shell_dir.join("shell.exe");
    let cmd_line = format!("{} {}", exe.display(), args.join(" "));

    #[cfg(windows)]
    {
        if !exe.exists() {
            return Err(format!("shell.exe not found at '{}'.", exe.display()));
        }
        if elevate && !is_process_elevated_win() {
            return shell_execute_elevated_win(&exe, args, &cmd_line, parent_hwnd);
        }
        let output = std::process::Command::new(&exe)
            .args(args)
            .current_dir(shell_dir)
            .output()
            .map_err(|e| format!("Failed to launch shell.exe: {e}"))?;
        Ok(CliResult {
            command_line: cmd_line,
            exit_code: output.status.code(),
            success: output.status.success(),
            stdout: String::from_utf8_lossy(&output.stdout).into_owned(),
            stderr: String::from_utf8_lossy(&output.stderr).into_owned(),
        })
    }
    #[cfg(not(windows))]
    {
        let _ = (elevate, shell_dir, parent_hwnd);
        Err(format!(
            "Cannot execute shell.exe on non-Windows host ({}). Command prepared: {cmd_line}",
            std::env::consts::OS
        ))
    }
}

pub fn open_folder(path: &Path) -> Result<(), String> {
    let raw = path.to_string_lossy();
    if raw.trim().is_empty() || is_unc_path(&raw) {
        return Err("Refusing to open empty or network UNC folder path.".to_string());
    }
    if !path.exists() || !path.is_dir() {
        return Err(format!("Folder does not exist: '{}'.", path.display()));
    }
    let canon = std::fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
    #[cfg(windows)]
    {
        std::process::Command::new("explorer.exe")
            .arg(&canon)
            .spawn()
            .map_err(|e| format!("Failed to open Explorer: {e}"))?;
        Ok(())
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&canon)
            .spawn()
            .map_err(|e| format!("Failed to open Finder: {e}"))?;
        Ok(())
    }
    #[cfg(all(not(windows), not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(&canon)
            .spawn()
            .map_err(|e| format!("Failed to open folder: {e}"))?;
        Ok(())
    }
}

pub fn list_system_fonts() -> Vec<String> {
    #[cfg(windows)]
    {
        let mut fonts = list_fonts_win();
        fonts.sort();
        fonts.dedup();
        if !fonts.is_empty() {
            return fonts;
        }
    }
    vec![
        "Segoe UI".into(),
        "Segoe UI Variable Text".into(),
        "Consolas".into(),
        "Cascadia Code".into(),
        "Tahoma".into(),
        "Arial".into(),
        "Calibri".into(),
        "Verdana".into(),
        "Inter".into(),
    ]
}

pub fn get_active_window_info() -> Option<ActiveWindowInfo> {
    #[cfg(windows)]
    {
        return get_active_window_win();
    }
    #[cfg(not(windows))]
    {
        None
    }
}

pub fn extract_icons_from_binary(path: &str) -> Result<Vec<ExtractedIcon>, String> {
    if path.trim().is_empty() || is_unc_path(path) {
        return Err("Refusing to extract icons from empty or network UNC path.".into());
    }
    #[cfg(windows)]
    {
        return extract_icons_win(path);
    }
    #[cfg(not(windows))]
    {
        Err(format!(
            "Extracting embedded icons from '{path}' requires Windows Win32 APIs (ExtractIconExW)."
        ))
    }
}

/// Ensure the per-user Windows 11 full context menu override is active in HKCU
/// (`Software\Classes\CLSID\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\InprocServer32 = ""`).
/// Requires no UAC prompt because it only writes to the current user's HKCU hive.
/// Returns `Ok(true)` if the override was newly enabled, `Ok(false)` if already active or non-Windows.
pub fn ensure_win11_full_menu() -> Result<bool, String> {
    #[cfg(windows)]
    {
        return ensure_win11_full_menu_win();
    }
    #[cfg(not(windows))]
    {
        Ok(false)
    }
}

/// Discover third-party context menu items (static `shell\` verbs and COM
/// `shellex\ContextMenuHandlers\` extensions) registered in `HKCR`.
/// Strictly read-only; returns an empty list on non-Windows hosts.
pub fn discover_shell_menu_items() -> Vec<DiscoveredMenuItem> {
    #[cfg(windows)]
    {
        return discover_shell_menu_items_win();
    }
    #[cfg(not(windows))]
    {
        Vec::new()
    }
}

/// Strip Windows menu accelerator ampersands (`&Open` -> `Open`, `Save && Exit` -> `Save & Exit`).
pub fn clean_menu_label(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut chars = raw.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '&' {
            if chars.peek() == Some(&'&') {
                out.push('&');
                chars.next();
            }
            continue;
        }
        out.push(c);
    }
    out.trim().to_string()
}

/// Derive a clean human label from an `InprocServer32` DLL path (e.g. `C:\Program Files\7-Zip\7-zip.dll` -> `7-zip`).
pub fn friendly_from_dll_path(path: &str) -> Option<String> {
    let trimmed = path.trim().trim_matches('"');
    if trimmed.is_empty() {
        return None;
    }
    let file_name = trimmed.rsplit(['\\', '/']).next()?;
    let stem = file_name
        .strip_suffix(".dll")
        .or_else(|| file_name.strip_suffix(".DLL"))
        .or_else(|| file_name.strip_suffix(".exe"))
        .or_else(|| file_name.strip_suffix(".EXE"))
        .unwrap_or(file_name)
        .trim();
    if stem.is_empty() {
        None
    } else {
        Some(stem.to_string())
    }
}

/// Return true for built-in Windows/Nilesoft verbs already represented in the preview or hidden internally.
pub fn should_skip_verb(verb_key: &str) -> bool {
    let v = verb_key.trim().to_ascii_lowercase();
    if v.is_empty() || v.starts_with('.') || v.contains("nilesoft") {
        return true;
    }
    if v.starts_with("updateencryptionsettings")
        || v.starts_with("windowsdefender")
        || v.starts_with("troubleshoot")
        || v.starts_with("openwith")
        || v.starts_with("pinto")
    {
        return true;
    }
    matches!(
        v.as_str(),
        "open"
            | "opennew"
            | "opennewwindow"
            | "opennewprocess"
            | "opennewtab"
            | "openas"
            | "openwith"
            | "print"
            | "printto"
            | "edit"
            | "explore"
            | "find"
            | "runas"
            | "runasuser"
            | "copyaspath"
            | "cmd"
            | "powershell"
            | "pin"
            | "pintohome"
            | "pintostartscreen"
            | "properties"
            | "delete"
            | "rename"
            | "cut"
            | "copy"
            | "paste"
            | "share"
            | "play"
            | "preview"
            | "setdesktopwallpaper"
            | "rotate90"
            | "rotate270"
            | "format"
            | "eject"
            | "manage"
            | "empty"
            | "addtonet"
            | "windowsterminal"
            | "restore"
            | "includeinlibrary"
            | "workfolders"
            | "compatibility"
            | "send"
            | "sendto"
    )
}

/// Return true if a DLL path points inside the Windows system directory (built-in OS extension).
pub fn is_windows_system_dll(path: &str) -> bool {
    let normalized = path
        .trim()
        .trim_matches('"')
        .replace('/', "\\")
        .to_ascii_lowercase();
    normalized.contains("\\windows\\system32\\")
        || normalized.contains("\\windows\\syswow64\\")
        || normalized.contains("\\windows\\winsxs\\")
        || normalized.starts_with("%systemroot%\\system32\\")
        || normalized.starts_with("%windir%\\system32\\")
}

/// Return true for Nilesoft Shell's own CLSIDs or generic Windows internal handlers.
pub fn should_skip_handler(handler_name: &str, clsid: Option<&str>) -> bool {
    let name_l = handler_name.trim().to_ascii_lowercase();
    if name_l.contains("nilesoft") {
        return true;
    }
    if let Some(id) = clsid {
        let up = id.trim().to_ascii_uppercase();
        if up == CLS_CONTEXT_MENU || up == CLS_ICON_OVERLAY || up == CLS_FOLDER_EXTENSIONS {
            return true;
        }
    }
    if name_l.starts_with("pinto")
        || name_l.starts_with("modernsharing")
        || name_l.starts_with("encryption")
        || name_l.starts_with("storagesense")
        || name_l.starts_with("filesync")
        || name_l.starts_with("enhancedstorage")
        || name_l.starts_with("playto")
        || name_l.starts_with("workfolder")
        || name_l.starts_with("open with")
        || name_l.starts_with("igfx")
        || name_l.starts_with("ace")
        || name_l.starts_with("nvcpl")
    {
        return true;
    }
    matches!(
        name_l.as_str(),
        "sendto"
            | "sharing"
            | "compatibility"
            | "new"
            | "library location"
            | "briefcase menu"
            | "offline files"
            | "epp"
            | "contextmenu"
            | "context menu"
            | "shell folder"
            | "defender"
    )
}

/// Merge duplicate discovered entries (same normalized label + CLSID) by combining their FSO contexts.
pub fn merge_discovered_items(raw: Vec<DiscoveredMenuItem>) -> Vec<DiscoveredMenuItem> {
    let mut out: Vec<DiscoveredMenuItem> = Vec::new();
    for item in raw {
        let label_key = item.label.to_ascii_lowercase();
        let clsid_key = item.clsid.as_deref().map(|s| s.to_ascii_uppercase());
        if let Some(existing) = out.iter_mut().find(|e| {
            e.label.to_ascii_lowercase() == label_key
                && e.clsid.as_deref().map(|s| s.to_ascii_uppercase()) == clsid_key
                && e.extended == item.extended
        }) {
            for ctx in item.contexts {
                if !existing.contexts.contains(&ctx) {
                    existing.contexts.push(ctx);
                }
            }
            if existing.command.is_none() && item.command.is_some() {
                existing.command = item.command;
            }
            if existing.app_name.is_none() && item.app_name.is_some() {
                existing.app_name = item.app_name;
            }
        } else {
            out.push(item);
        }
    }
    out.sort_by(|a, b| a.label.to_ascii_lowercase().cmp(&b.label.to_ascii_lowercase()));
    out
}

#[cfg(windows)]
fn to_wide(s: &str) -> Vec<u16> {
    use std::os::windows::ffi::OsStrExt;
    std::ffi::OsStr::new(s).encode_wide().chain(Some(0)).collect()
}

#[cfg(windows)]
fn reg_key_exists(root: windows_sys::Win32::System::Registry::HKEY, subkey: &str) -> bool {
    use windows_sys::Win32::Foundation::ERROR_SUCCESS;
    use windows_sys::Win32::System::Registry::{
        RegCloseKey, RegOpenKeyExW, HKEY, KEY_READ, KEY_WOW64_64KEY,
    };
    let mut hkey: HKEY = std::ptr::null_mut();
    let wide = to_wide(subkey);
    unsafe {
        let status = RegOpenKeyExW(root, wide.as_ptr(), 0, KEY_READ | KEY_WOW64_64KEY, &mut hkey);
        if status == ERROR_SUCCESS {
            RegCloseKey(hkey);
            true
        } else {
            false
        }
    }
}

#[cfg(windows)]
fn reg_value_exists(
    root: windows_sys::Win32::System::Registry::HKEY,
    subkey: &str,
    value_name: &str,
) -> bool {
    use windows_sys::Win32::Foundation::ERROR_SUCCESS;
    use windows_sys::Win32::System::Registry::{
        RegCloseKey, RegOpenKeyExW, RegQueryValueExW, HKEY, KEY_READ, KEY_WOW64_64KEY,
    };
    let mut hkey: HKEY = std::ptr::null_mut();
    let wide_key = to_wide(subkey);
    let wide_val = to_wide(value_name);
    unsafe {
        if RegOpenKeyExW(root, wide_key.as_ptr(), 0, KEY_READ | KEY_WOW64_64KEY, &mut hkey)
            != ERROR_SUCCESS
        {
            return false;
        }
        let res = RegQueryValueExW(
            hkey,
            wide_val.as_ptr(),
            std::ptr::null(),
            std::ptr::null_mut(),
            std::ptr::null_mut(),
            std::ptr::null_mut(),
        );
        RegCloseKey(hkey);
        res == ERROR_SUCCESS
    }
}

#[cfg(windows)]
fn query_com_status_win() -> ComStatus {
    use windows_sys::Win32::System::Registry::{
        HKEY_CLASSES_ROOT, HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE,
    };
    let drive_ext = format!(r"SOFTWARE\Classes\Drive\shellex\FolderExtensions\{CLS_FOLDER_EXTENSIONS}");
    let hkcu_inproc = format!(r"Software\Classes\CLSID\{CLS_WIN11_MODERN_MENU}\InprocServer32");
    let hkcr_treat = format!("CLSID\\{CLS_WIN11_MODERN_MENU}\\TreatAs");
    let hkcu_treat = format!(r"Software\Classes\CLSID\{CLS_WIN11_MODERN_MENU}\TreatAs");
    ComStatus {
        context_menu: reg_key_exists(HKEY_CLASSES_ROOT, &format!("CLSID\\{CLS_CONTEXT_MENU}")),
        icon_overlay: reg_key_exists(HKEY_CLASSES_ROOT, &format!("CLSID\\{CLS_ICON_OVERLAY}")),
        folder_extensions: reg_key_exists(
            HKEY_CLASSES_ROOT,
            &format!("CLSID\\{CLS_FOLDER_EXTENSIONS}"),
        ) || reg_key_exists(HKEY_LOCAL_MACHINE, &drive_ext),
        win11_classic_override: reg_key_exists(HKEY_CURRENT_USER, &hkcu_inproc)
            || reg_key_exists(HKEY_CLASSES_ROOT, &hkcr_treat)
            || reg_key_exists(HKEY_CURRENT_USER, &hkcu_treat),
        nss_association: reg_key_exists(HKEY_CLASSES_ROOT, ".nss"),
    }
}

#[cfg(windows)]
fn get_registry_diagnostics_win() -> Vec<RegistryDiagItem> {
    use windows_sys::Win32::System::Registry::{
        HKEY_CLASSES_ROOT, HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE,
    };
    let approved_path = r"SOFTWARE\Microsoft\Windows\CurrentVersion\Shell Extensions\Approved";
    let drive_ext = format!(r"SOFTWARE\Classes\Drive\shellex\FolderExtensions\{CLS_FOLDER_EXTENSIONS}");
    let overlay_path = r"SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\ShellIconOverlayIdentifiers\ @nilesoft.shell";
    let hkcu_inproc = format!(r"Software\Classes\CLSID\{CLS_WIN11_MODERN_MENU}\InprocServer32");
    let hkcr_treat = format!("CLSID\\{CLS_WIN11_MODERN_MENU}\\TreatAs");
    let hkcu_treat = format!(r"Software\Classes\CLSID\{CLS_WIN11_MODERN_MENU}\TreatAs");
    let win11_override_active = reg_key_exists(HKEY_CURRENT_USER, &hkcu_inproc)
        || reg_key_exists(HKEY_CLASSES_ROOT, &hkcr_treat)
        || reg_key_exists(HKEY_CURRENT_USER, &hkcu_treat);

    let checks = vec![
        build_diag_item("HKCR", format!("CLSID\\{CLS_CONTEXT_MENU}"), None, "Context Menu COM Handler", reg_key_exists(HKEY_CLASSES_ROOT, &format!("CLSID\\{CLS_CONTEXT_MENU}")), false, "Not registered — click Turn On Shell on Home."),
        build_diag_item("HKCR", format!("CLSID\\{CLS_ICON_OVERLAY}"), None, "Icon Overlay COM Handler", reg_key_exists(HKEY_CLASSES_ROOT, &format!("CLSID\\{CLS_ICON_OVERLAY}")), false, "Not registered — click Turn On Shell on Home."),
        build_diag_item("HKCR", format!("CLSID\\{CLS_FOLDER_EXTENSIONS}"), None, "Folder Extensions COM Handler", reg_key_exists(HKEY_CLASSES_ROOT, &format!("CLSID\\{CLS_FOLDER_EXTENSIONS}")), true, "Off (optional) — turn on Drive Support on Home (-force-on)."),
        build_diag_item("HKLM", approved_path.to_string(), Some(CLS_CONTEXT_MENU.to_string()), "Approved Shell Extension", reg_value_exists(HKEY_LOCAL_MACHINE, approved_path, CLS_CONTEXT_MENU), false, "Not registered — click Turn On Shell on Home."),
        build_diag_item("HKLM", drive_ext.clone(), None, "Drive Folder Extensions", reg_key_exists(HKEY_LOCAL_MACHINE, &drive_ext), true, "Off (optional) — turn on Drive Support on Home (-force-on)."),
        build_diag_item("HKLM", overlay_path.to_string(), None, "Explorer Icon Overlay Entry", reg_key_exists(HKEY_LOCAL_MACHINE, overlay_path), false, "Not registered — click Turn On Shell on Home."),
        build_diag_item("HKCU", hkcu_inproc, None, "Win11 Classic Menu Override", win11_override_active, true, "Off (optional) — turn on Win11 Full Menu on Home (-treat-on) to skip \"Show more options\"."),
        build_diag_item("HKCR", ".nss".to_string(), None, ".nss File Association", reg_key_exists(HKEY_CLASSES_ROOT, ".nss"), false, "Not registered — click Turn On Shell on Home."),
    ];

    checks
}

#[cfg(windows)]
fn is_process_elevated_win() -> bool {
    use windows_sys::Win32::Foundation::{CloseHandle, HANDLE};
    use windows_sys::Win32::Security::{
        GetTokenInformation, TokenElevation, TOKEN_ELEVATION, TOKEN_QUERY,
    };
    use windows_sys::Win32::System::Threading::{GetCurrentProcess, OpenProcessToken};
    unsafe {
        let mut token: HANDLE = std::ptr::null_mut();
        if OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) == 0 {
            return false;
        }
        let mut elevation = TOKEN_ELEVATION { TokenIsElevated: 0 };
        let mut ret_len = 0u32;
        let ok = GetTokenInformation(
            token,
            TokenElevation,
            (&mut elevation as *mut TOKEN_ELEVATION).cast(),
            std::mem::size_of::<TOKEN_ELEVATION>() as u32,
            &mut ret_len,
        );
        CloseHandle(token);
        ok != 0 && elevation.TokenIsElevated != 0
    }
}

#[cfg(windows)]
fn shell_execute_elevated_win(
    exe: &Path,
    args: &[String],
    cmd_line: &str,
    parent_hwnd: Option<isize>,
) -> Result<CliResult, String> {
    use windows_sys::Win32::Foundation::{
        CloseHandle, GetLastError, ERROR_CANCELLED, HWND, WAIT_OBJECT_0, WAIT_TIMEOUT,
    };
    use windows_sys::Win32::System::Threading::{GetExitCodeProcess, WaitForSingleObject};
    use windows_sys::Win32::UI::Shell::{ShellExecuteExW, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW};
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, SW_HIDE, SW_SHOWNORMAL};

    let verb = to_wide("runas");
    let file = to_wide(&exe.to_string_lossy());
    let quoted_args: Vec<String> = args.iter().map(|a| quote_windows_arg(a)).collect();
    let params = to_wide(&quoted_args.join(" "));
    let dir = exe.parent().map(|p| to_wide(&p.to_string_lossy()));
    let dir_ptr = dir.as_ref().map_or(std::ptr::null(), |v| v.as_ptr());
    let is_silent = args.iter().any(|a| a.eq_ignore_ascii_case("-silent") || a.eq_ignore_ascii_case("-s"));

    let hwnd: HWND = match parent_hwnd {
        Some(raw) if raw != 0 => raw as HWND,
        _ => unsafe { GetForegroundWindow() },
    };

    let mut sei: SHELLEXECUTEINFOW = unsafe { std::mem::zeroed() };
    sei.cbSize = std::mem::size_of::<SHELLEXECUTEINFOW>() as u32;
    sei.fMask = SEE_MASK_NOCLOSEPROCESS;
    sei.hwnd = hwnd;
    sei.lpVerb = verb.as_ptr();
    sei.lpFile = file.as_ptr();
    sei.lpParameters = params.as_ptr();
    sei.lpDirectory = dir_ptr;
    sei.nShow = if is_silent { SW_HIDE } else { SW_SHOWNORMAL };

    let launched = unsafe { ShellExecuteExW(&mut sei) };
    if launched == 0 {
        let err = unsafe { GetLastError() };
        let msg = if err == ERROR_CANCELLED {
            "Administrator (UAC) approval was cancelled.".to_string()
        } else {
            format!("Failed to request Administrator approval (Windows error {err}).")
        };
        return Ok(CliResult {
            command_line: cmd_line.to_string(),
            exit_code: Some(err as i32),
            success: false,
            stdout: String::new(),
            stderr: msg,
        });
    }

    if sei.hProcess.is_null() {
        return Ok(CliResult {
            command_line: cmd_line.to_string(),
            exit_code: Some(0),
            success: true,
            stdout: "Elevated shell.exe command dispatched via UAC.".into(),
            stderr: String::new(),
        });
    }

    let wait_res = unsafe { WaitForSingleObject(sei.hProcess, 60_000) };
    let mut exit_code: u32 = 1;
    let (ok, stderr) = if wait_res == WAIT_OBJECT_0 {
        let got = unsafe { GetExitCodeProcess(sei.hProcess, &mut exit_code) };
        if got != 0 && exit_code == 0 {
            (true, String::new())
        } else if got != 0 {
            (false, format!("shell.exe exited with code {exit_code}."))
        } else {
            (false, "Could not read elevated shell.exe exit code.".to_string())
        }
    } else if wait_res == WAIT_TIMEOUT {
        (false, "Timed out waiting for elevated shell.exe to finish.".to_string())
    } else {
        (false, format!("Failed waiting for elevated shell.exe (wait status {wait_res})."))
    };

    unsafe { CloseHandle(sei.hProcess) };

    Ok(CliResult {
        command_line: cmd_line.to_string(),
        exit_code: Some(exit_code as i32),
        success: ok,
        stdout: if ok {
            "Elevated shell.exe command completed.".into()
        } else {
            String::new()
        },
        stderr,
    })
}

#[cfg(windows)]
fn list_fonts_win() -> Vec<String> {
    use windows_sys::Win32::Graphics::Gdi::{
        EnumFontFamiliesExW, GetDC, ReleaseDC, DEFAULT_CHARSET, LOGFONTW,
    };
    unsafe extern "system" fn enum_proc(
        lf: *const LOGFONTW,
        _tm: *const windows_sys::Win32::Graphics::Gdi::TEXTMETRICW,
        _font_type: u32,
        lparam: isize,
    ) -> i32 {
        if lf.is_null() || lparam == 0 {
            return 1;
        }
        let res = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            let fonts = &mut *(lparam as *mut Vec<String>);
            let name_slice = &(*lf).lfFaceName;
            let len = name_slice.iter().position(|&c| c == 0).unwrap_or(name_slice.len());
            let name = String::from_utf16_lossy(&name_slice[..len]);
            if !name.is_empty() && !name.starts_with('@') {
                fonts.push(name);
            }
        }));
        if res.is_ok() { 1 } else { 0 }
    }
    let mut fonts: Vec<String> = Vec::new();
    unsafe {
        let hdc = GetDC(std::ptr::null_mut());
        if !hdc.is_null() {
            let mut lf: LOGFONTW = std::mem::zeroed();
            lf.lfCharSet = DEFAULT_CHARSET as u8;
            EnumFontFamiliesExW(
                hdc,
                &lf,
                Some(enum_proc),
                (&mut fonts as *mut Vec<String>) as isize,
                0,
            );
            ReleaseDC(std::ptr::null_mut(), hdc);
        }
    }
    fonts
}

#[cfg(windows)]
fn get_active_window_win() -> Option<ActiveWindowInfo> {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetClassNameW, GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId,
    };
    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.is_null() {
            return None;
        }
        let mut title_buf = [0u16; 256];
        let t_len = GetWindowTextW(hwnd, title_buf.as_mut_ptr(), title_buf.len() as i32) as usize;
        let mut class_buf = [0u16; 256];
        let c_len = GetClassNameW(hwnd, class_buf.as_mut_ptr(), class_buf.len() as i32) as usize;
        let mut pid = 0u32;
        GetWindowThreadProcessId(hwnd, &mut pid);
        Some(ActiveWindowInfo {
            title: String::from_utf16_lossy(&title_buf[..t_len]),
            class_name: String::from_utf16_lossy(&class_buf[..c_len]),
            process_name: String::new(),
            pid,
        })
    }
}

#[cfg(windows)]
fn hicon_to_bmp_data_url(hicon: windows_sys::Win32::UI::WindowsAndMessaging::HICON) -> Option<String> {
    use base64::Engine;
    use windows_sys::Win32::Graphics::Gdi::{
        CreateCompatibleDC, DeleteDC, DeleteObject, GetDIBits, GetObjectW, BITMAP,
        BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetIconInfo, ICONINFO};

    unsafe {
        let mut info: ICONINFO = std::mem::zeroed();
        if GetIconInfo(hicon, &mut info) == 0 {
            return None;
        }
        let hbm = if !info.hbmColor.is_null() {
            info.hbmColor
        } else {
            info.hbmMask
        };
        if hbm.is_null() {
            if !info.hbmMask.is_null() {
                DeleteObject(info.hbmMask);
            }
            return None;
        }

        let mut bmp: BITMAP = std::mem::zeroed();
        if GetObjectW(
            hbm,
            std::mem::size_of::<BITMAP>() as i32,
            (&mut bmp as *mut BITMAP).cast(),
        ) == 0
        {
            if !info.hbmColor.is_null() {
                DeleteObject(info.hbmColor);
            }
            if !info.hbmMask.is_null() {
                DeleteObject(info.hbmMask);
            }
            return None;
        }

        let width = bmp.bmWidth;
        // Monochrome icons (null hbmColor) store AND+XOR masks stacked vertically in hbmMask.
        let height = if info.hbmColor.is_null() {
            bmp.bmHeight.abs() / 2
        } else {
            bmp.bmHeight.abs()
        };
        if width <= 0 || height <= 0 || width > 256 || height > 256 {
            if !info.hbmColor.is_null() {
                DeleteObject(info.hbmColor);
            }
            if !info.hbmMask.is_null() {
                DeleteObject(info.hbmMask);
            }
            return None;
        }

        let hdc = CreateCompatibleDC(std::ptr::null_mut());
        if hdc.is_null() {
            if !info.hbmColor.is_null() {
                DeleteObject(info.hbmColor);
            }
            if !info.hbmMask.is_null() {
                DeleteObject(info.hbmMask);
            }
            return None;
        }

        let mut bmi: BITMAPINFO = std::mem::zeroed();
        bmi.bmiHeader = BITMAPINFOHEADER {
            biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: width,
            biHeight: height, // bottom-up BMP
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB,
            biSizeImage: 0,
            biXPelsPerMeter: 0,
            biYPelsPerMeter: 0,
            biClrUsed: 0,
            biClrImportant: 0,
        };

        let pixel_bytes = (width as usize) * (height as usize) * 4;
        let mut pixels = vec![0u8; pixel_bytes];
        let lines = GetDIBits(
            hdc,
            hbm,
            0,
            height as u32,
            pixels.as_mut_ptr().cast(),
            &mut bmi,
            DIB_RGB_COLORS,
        );

        DeleteDC(hdc);
        if !info.hbmColor.is_null() {
            DeleteObject(info.hbmColor);
        }
        if !info.hbmMask.is_null() {
            DeleteObject(info.hbmMask);
        }

        if lines == 0 {
            return None;
        }

        // Build standard 54-byte BMP header + 32-bit BGRA pixel payload
        let file_size = 54u32 + pixel_bytes as u32;
        let mut out = Vec::with_capacity(file_size as usize);
        out.extend_from_slice(b"BM");
        out.extend_from_slice(&file_size.to_le_bytes());
        out.extend_from_slice(&0u32.to_le_bytes()); // reserved
        out.extend_from_slice(&54u32.to_le_bytes()); // pixel offset
        out.extend_from_slice(&40u32.to_le_bytes()); // DIB header size
        out.extend_from_slice(&width.to_le_bytes());
        out.extend_from_slice(&height.to_le_bytes());
        out.extend_from_slice(&1u16.to_le_bytes()); // planes
        out.extend_from_slice(&32u16.to_le_bytes()); // bpp
        out.extend_from_slice(&0u32.to_le_bytes()); // BI_RGB
        out.extend_from_slice(&(pixel_bytes as u32).to_le_bytes());
        out.extend_from_slice(&0i32.to_le_bytes());
        out.extend_from_slice(&0i32.to_le_bytes());
        out.extend_from_slice(&0u32.to_le_bytes());
        out.extend_from_slice(&0u32.to_le_bytes());
        out.extend_from_slice(&pixels);

        let encoded = base64::engine::general_purpose::STANDARD.encode(&out);
        Some(format!("data:image/bmp;base64,{encoded}"))
    }
}

#[cfg(windows)]
fn extract_icons_win(path: &str) -> Result<Vec<ExtractedIcon>, String> {
    use windows_sys::Win32::UI::Shell::ExtractIconExW;
    use windows_sys::Win32::UI::WindowsAndMessaging::{DestroyIcon, HICON};

    let wide = to_wide(path);
    let count = unsafe { ExtractIconExW(wide.as_ptr(), -1, std::ptr::null_mut(), std::ptr::null_mut(), 0) };
    if count == 0 || count == u32::MAX {
        return Ok(vec![]);
    }
    let capped = count.min(64) as usize;
    let mut large: Vec<HICON> = vec![std::ptr::null_mut(); capped];
    let extracted = unsafe {
        ExtractIconExW(
            wide.as_ptr(),
            0,
            large.as_mut_ptr(),
            std::ptr::null_mut(),
            capped as u32,
        )
    };
    let mut out = Vec::new();
    for (idx, hicon) in large.into_iter().take(extracted as usize).enumerate() {
        if !hicon.is_null() {
            if let Some(data_url) = hicon_to_bmp_data_url(hicon) {
                out.push(ExtractedIcon { index: idx, data_url });
            }
            unsafe { DestroyIcon(hicon) };
        }
    }
    Ok(out)
}

#[cfg(windows)]
fn reg_read_string(
    root: windows_sys::Win32::System::Registry::HKEY,
    subkey: &str,
    value_name: Option<&str>,
) -> Option<String> {
    use windows_sys::Win32::Foundation::ERROR_SUCCESS;
    use windows_sys::Win32::System::Registry::{
        RegCloseKey, RegOpenKeyExW, RegQueryValueExW, HKEY, KEY_READ, KEY_WOW64_64KEY,
        REG_EXPAND_SZ, REG_SZ,
    };
    let mut hkey: HKEY = std::ptr::null_mut();
    let wide_key = to_wide(subkey);
    let wide_val = value_name.map(to_wide);
    let val_ptr = wide_val.as_ref().map_or(std::ptr::null(), |v| v.as_ptr());
    unsafe {
        if RegOpenKeyExW(root, wide_key.as_ptr(), 0, KEY_READ | KEY_WOW64_64KEY, &mut hkey)
            != ERROR_SUCCESS
        {
            return None;
        }
        let mut reg_type = 0u32;
        let mut byte_len = 0u32;
        let q1 = RegQueryValueExW(
            hkey,
            val_ptr,
            std::ptr::null(),
            &mut reg_type,
            std::ptr::null_mut(),
            &mut byte_len,
        );
        if q1 != ERROR_SUCCESS || byte_len == 0 || (reg_type != REG_SZ && reg_type != REG_EXPAND_SZ) {
            RegCloseKey(hkey);
            return None;
        }
        let mut buf = vec![0u16; (byte_len as usize / 2) + 1];
        let mut actual_len = (buf.len() * 2) as u32;
        let q2 = RegQueryValueExW(
            hkey,
            val_ptr,
            std::ptr::null(),
            &mut reg_type,
            buf.as_mut_ptr().cast(),
            &mut actual_len,
        );
        RegCloseKey(hkey);
        if q2 != ERROR_SUCCESS {
            return None;
        }
        let units = (actual_len as usize) / 2;
        let slice = &buf[..units.min(buf.len())];
        let end = slice.iter().position(|&c| c == 0).unwrap_or(slice.len());
        let text = String::from_utf16_lossy(&slice[..end]).trim().to_string();
        if text.is_empty() {
            None
        } else {
            Some(text)
        }
    }
}

#[cfg(windows)]
fn reg_enum_subkeys(
    root: windows_sys::Win32::System::Registry::HKEY,
    subkey: &str,
) -> Vec<String> {
    use windows_sys::Win32::Foundation::{ERROR_NO_MORE_ITEMS, ERROR_SUCCESS};
    use windows_sys::Win32::System::Registry::{
        RegCloseKey, RegEnumKeyExW, RegOpenKeyExW, HKEY, KEY_READ, KEY_WOW64_64KEY,
    };
    let mut hkey: HKEY = std::ptr::null_mut();
    let wide_key = to_wide(subkey);
    let mut names = Vec::new();
    unsafe {
        if RegOpenKeyExW(root, wide_key.as_ptr(), 0, KEY_READ | KEY_WOW64_64KEY, &mut hkey)
            != ERROR_SUCCESS
        {
            return names;
        }
        let mut idx = 0u32;
        let mut buf = [0u16; 260];
        loop {
            let mut len = buf.len() as u32;
            let status = RegEnumKeyExW(
                hkey,
                idx,
                buf.as_mut_ptr(),
                &mut len,
                std::ptr::null(),
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                std::ptr::null_mut(),
            );
            if status == ERROR_NO_MORE_ITEMS || status != ERROR_SUCCESS {
                break;
            }
            if len > 0 {
                names.push(String::from_utf16_lossy(&buf[..len as usize]));
            }
            idx += 1;
            if idx > 1024 {
                break;
            }
        }
        RegCloseKey(hkey);
    }
    names
}

#[cfg(windows)]
fn ensure_win11_full_menu_win() -> Result<bool, String> {
    use windows_sys::Win32::Foundation::ERROR_SUCCESS;
    use windows_sys::Win32::System::Registry::{
        RegCloseKey, RegCreateKeyExW, RegDeleteTreeW, RegSetValueExW, HKEY, HKEY_CURRENT_USER,
        KEY_SET_VALUE, KEY_WOW64_64KEY, REG_OPTION_NON_VOLATILE, REG_SZ,
    };

    let hkcu_inproc = format!(r"Software\Classes\CLSID\{CLS_WIN11_MODERN_MENU}\InprocServer32");
    if reg_key_exists(HKEY_CURRENT_USER, &hkcu_inproc) {
        return Ok(false);
    }

    let hkcu_treat = format!(r"Software\Classes\CLSID\{CLS_WIN11_MODERN_MENU}\TreatAs");
    let wide_treat = to_wide(&hkcu_treat);
    unsafe {
        let _ = RegDeleteTreeW(HKEY_CURRENT_USER, wide_treat.as_ptr());
    }

    let wide_key = to_wide(&hkcu_inproc);
    let mut hkey: HKEY = std::ptr::null_mut();
    let mut disp = 0u32;
    let create_res = unsafe {
        RegCreateKeyExW(
            HKEY_CURRENT_USER,
            wide_key.as_ptr(),
            0,
            std::ptr::null(),
            REG_OPTION_NON_VOLATILE,
            KEY_SET_VALUE | KEY_WOW64_64KEY,
            std::ptr::null(),
            &mut hkey,
            &mut disp,
        )
    };
    if create_res != ERROR_SUCCESS {
        return Err(format!(
            "Failed to enable Windows 11 full context menu (error {create_res})."
        ));
    }
    let empty: [u16; 1] = [0];
    let set_res = unsafe {
        RegSetValueExW(
            hkey,
            std::ptr::null(),
            0,
            REG_SZ,
            empty.as_ptr().cast(),
            std::mem::size_of_val(&empty) as u32,
        )
    };
    unsafe { RegCloseKey(hkey) };
    if set_res != ERROR_SUCCESS {
        return Err(format!(
            "Failed to set Windows 11 full context menu value (error {set_res})."
        ));
    }
    Ok(true)
}

#[cfg(windows)]
fn discover_shell_menu_items_win() -> Vec<DiscoveredMenuItem> {
    use windows_sys::Win32::System::Registry::HKEY_CLASSES_ROOT;

    let scopes: &[(&str, &[&str])] = &[
        ("*", &["file", "desktop"]),
        ("AllFileSystemObjects", &["file", "dir", "desktop"]),
        ("Directory", &["dir"]),
        ("Folder", &["dir"]),
        ("Directory\\Background", &["back", "back.dir"]),
        ("DesktopBackground", &["back.desktop"]),
        ("Drive", &["drive", "fixed", "usb", "vhd", "dvd", "removable", "remote"]),
        (
            "Drive\\Background",
            &[
                "back.drive",
                "back.fixed",
                "back.usb",
                "back.vhd",
                "back.dvd",
                "back.removable",
                "back.remote",
            ],
        ),
        ("CLSID\\{20D04FE0-3AEA-1069-A2D8-08002B30309D}", &["computer"]),
        ("CLSID\\{645FF040-5081-101B-9F08-00AA002F954E}", &["recyclebin"]),
    ];

    let mut raw: Vec<DiscoveredMenuItem> = Vec::new();

    for (scope, ctxs) in scopes {
        let contexts: Vec<String> = ctxs.iter().map(|s| (*s).to_string()).collect();

        // 1. Static shell\<verb> entries
        let shell_key = format!(r"{scope}\shell");
        for verb in reg_enum_subkeys(HKEY_CLASSES_ROOT, &shell_key) {
            if should_skip_verb(&verb) {
                continue;
            }
            let verb_path = format!(r"{shell_key}\{verb}");
            // Skip hidden/legacy/programmatic-only/suppressed verbs (keep CommandStateHandler
            // because third-party apps like PowerToys, TortoiseGit, and VS Code use it).
            if reg_value_exists(HKEY_CLASSES_ROOT, &verb_path, "LegacyDisable")
                || reg_value_exists(HKEY_CLASSES_ROOT, &verb_path, "ProgrammaticAccessOnly")
                || reg_value_exists(HKEY_CLASSES_ROOT, &verb_path, "Hidden")
                || reg_value_exists(HKEY_CLASSES_ROOT, &verb_path, "SuppressionPolicy")
                || reg_value_exists(HKEY_CLASSES_ROOT, &verb_path, "HideBasedOnVelocityId")
            {
                continue;
            }
            let command = reg_read_string(HKEY_CLASSES_ROOT, &format!(r"{verb_path}\command"), None);
            let has_delegate = reg_value_exists(
                HKEY_CLASSES_ROOT,
                &format!(r"{verb_path}\command"),
                "DelegateExecute",
            );
            let has_subcommands = reg_value_exists(HKEY_CLASSES_ROOT, &verb_path, "SubCommands")
                || reg_key_exists(HKEY_CLASSES_ROOT, &format!(r"{verb_path}\ExtendedSubCommandsKey"));
            if command.is_none() && !has_delegate && !has_subcommands {
                continue;
            }
            let app_name = command.as_deref().and_then(|c| {
                let first = if let Some(rest) = c.strip_prefix('"') {
                    rest.split('"').next().unwrap_or(rest)
                } else {
                    c.split_whitespace().next().unwrap_or(c)
                };
                friendly_from_dll_path(first)
            });
            let cmd_is_system = command.as_deref().is_some_and(is_windows_system_dll);
            let extended = reg_value_exists(HKEY_CLASSES_ROOT, &verb_path, "Extended");
            let raw_label = reg_read_string(HKEY_CLASSES_ROOT, &verb_path, Some("MUIVerb"))
                .or_else(|| reg_read_string(HKEY_CLASSES_ROOT, &verb_path, None));
            let label = match raw_label {
                Some(ref s) if !s.starts_with('@') => clean_menu_label(s),
                // Only skip unresolved @dll,-id strings when backed by a Windows system binary
                Some(_) if cmd_is_system => continue,
                Some(_) | None => clean_menu_label(&verb.replace('_', " ")),
            };
            if label.is_empty() || label.len() > 80 {
                continue;
            }

            raw.push(DiscoveredMenuItem {
                id: format!("verb:{verb_path}"),
                label,
                source: "verb".to_string(),
                contexts: contexts.clone(),
                clsid: None,
                command,
                scope: verb_path,
                extended,
                app_name,
            });
        }

        // 2. COM shellex\ContextMenuHandlers\<handler> entries
        let handlers_key = format!(r"{scope}\shellex\ContextMenuHandlers");
        for handler in reg_enum_subkeys(HKEY_CLASSES_ROOT, &handlers_key) {
            let handler_path = format!(r"{handlers_key}\{handler}");
            let clsid = reg_read_string(HKEY_CLASSES_ROOT, &handler_path, None)
                .filter(|s| s.starts_with('{'))
                .or_else(|| handler.starts_with('{').then(|| handler.clone()));
            if should_skip_handler(&handler, clsid.as_deref()) {
                continue;
            }
            let mut app_name = None;
            let mut label = if handler.starts_with('{') {
                String::new()
            } else {
                clean_menu_label(&handler.replace('_', " "))
            };
            if let Some(ref cid) = clsid {
                let clsid_key = format!(r"CLSID\{cid}");
                if let Some(dll) =
                    reg_read_string(HKEY_CLASSES_ROOT, &format!(r"{clsid_key}\InprocServer32"), None)
                {
                    if is_windows_system_dll(&dll) {
                        continue;
                    }
                    app_name = friendly_from_dll_path(&dll);
                }
                if let Some(friendly) = reg_read_string(HKEY_CLASSES_ROOT, &clsid_key, None) {
                    if app_name.is_none() {
                        app_name = Some(friendly.clone());
                    }
                    if label.is_empty() {
                        label = clean_menu_label(&friendly);
                    }
                }
                if label.is_empty() {
                    if let Some(ref name) = app_name {
                        label = name.clone();
                    }
                }
            }
            if label.is_empty() || label.len() > 80 {
                continue;
            }
            raw.push(DiscoveredMenuItem {
                id: format!("handler:{handler_path}"),
                label,
                source: "handler".to_string(),
                contexts: contexts.clone(),
                clsid,
                command: None,
                scope: handler_path,
                extended: false,
                app_name,
            });
        }
    }

    merge_discovered_items(raw)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_clean_menu_label_strips_accelerator_but_keeps_escaped_ampersand() {
        assert_eq!(clean_menu_label("Open with &Code"), "Open with Code");
        assert_eq!(clean_menu_label("Save && Exit"), "Save & Exit");
        assert_eq!(clean_menu_label("  &Git Bash Here  "), "Git Bash Here");
    }

    #[test]
    fn test_friendly_from_dll_path() {
        assert_eq!(
            friendly_from_dll_path(r#""C:\Program Files\7-Zip\7-zip.dll""#),
            Some("7-zip".to_string())
        );
        assert_eq!(
            friendly_from_dll_path("C:/Tools/App/Code.exe"),
            Some("Code".to_string())
        );
        assert_eq!(friendly_from_dll_path("   "), None);
    }

    #[test]
    fn test_skip_filters_block_builtins_and_nilesoft() {
        assert!(should_skip_verb("open"));
        assert!(should_skip_verb("Properties"));
        assert!(should_skip_verb("NilesoftShell"));
        assert!(should_skip_verb("UpdateEncryptionSettingsWork"));
        assert!(should_skip_verb("WindowsDefender"));
        assert!(!should_skip_verb("VSCode"));
        assert!(!should_skip_verb("git_shell"));
        assert!(should_skip_handler(" @nilesoft.shell", Some(CLS_CONTEXT_MENU)));
        assert!(should_skip_handler("Custom", Some(CLS_ICON_OVERLAY)));
        assert!(should_skip_handler("EPP", None));
        assert!(should_skip_handler("ModernSharing", None));
        assert!(should_skip_handler("FileSyncEx", None));
        assert!(is_windows_system_dll(r"C:\Windows\System32\shell32.dll"));
        assert!(is_windows_system_dll(r"%SystemRoot%\System32\twext.dll"));
        assert!(!is_windows_system_dll(r"C:\Program Files\7-Zip\7-zip.dll"));
        assert!(!should_skip_handler("7-Zip", Some("{23170F69-40C1-278A-1000-000100020000}")));
    }

    #[test]
    fn test_merge_discovered_items_combines_contexts_and_sorts() {
        let merged = merge_discovered_items(vec![
            DiscoveredMenuItem {
                id: "1".into(),
                label: "Open with Code".into(),
                source: "verb".into(),
                contexts: vec!["file".into()],
                clsid: None,
                command: None,
                scope: "*\\shell\\VSCode".into(),
                extended: false,
                app_name: Some("Code".into()),
            },
            DiscoveredMenuItem {
                id: "2".into(),
                label: "Open with Code".into(),
                source: "verb".into(),
                contexts: vec!["dir".into(), "file".into()],
                clsid: None,
                command: Some("code.exe".into()),
                scope: "Directory\\shell\\VSCode".into(),
                extended: false,
                app_name: None,
            },
            DiscoveredMenuItem {
                id: "3".into(),
                label: "7-Zip".into(),
                source: "handler".into(),
                contexts: vec!["file".into()],
                clsid: Some("{23170F69-40C1-278A-1000-000100020000}".into()),
                command: None,
                scope: "*\\shellex\\ContextMenuHandlers\\7-Zip".into(),
                extended: false,
                app_name: Some("7-Zip".into()),
            },
        ]);
        assert_eq!(merged.len(), 2);
        assert_eq!(merged[0].label, "7-Zip");
        assert_eq!(merged[1].label, "Open with Code");
        assert_eq!(merged[1].contexts, vec!["file", "dir"]);
        assert_eq!(merged[1].command.as_deref(), Some("code.exe"));
    }

    #[test]
    fn test_build_diag_item_distinguishes_optional_from_missing() {
        let ok = build_diag_item("HKCR", "k".into(), None, "Drive", true, true, "off");
        assert_eq!(ok.status, "ok");
        assert_eq!(ok.detail, "Present");
        assert!(ok.optional);

        let opt_off = build_diag_item("HKCR", "k".into(), None, "Drive", false, true, "Off (optional)");
        assert_eq!(opt_off.status, "optional");
        assert_eq!(opt_off.detail, "Off (optional)");
        assert!(opt_off.optional);

        let req_off = build_diag_item("HKCR", "k".into(), None, "Core", false, false, "Missing");
        assert_eq!(req_off.status, "missing");
        assert_eq!(req_off.detail, "Missing");
        assert!(!req_off.optional);
    }
}
