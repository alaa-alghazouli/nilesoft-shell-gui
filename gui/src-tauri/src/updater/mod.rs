use chrono::Utc;
use futures_util::StreamExt;
use reqwest::redirect::Policy;
use reqwest::{Client, Url};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};
use tauri::Emitter;
use tokio::io::AsyncWriteExt;

pub const GITHUB_REPO: &str = "alaa-alghazouli/nilesoft-shell-gui";
pub const CURRENT_VERSION: &str = env!("CARGO_PKG_VERSION");
pub const PROGRESS_EVENT: &str = "updater://progress";

const MAX_INSTALLER_BYTES: u64 = 250 * 1024 * 1024;
const ALLOWED_DOWNLOAD_HOSTS: &[&str] = &[
    "github.com",
    "objects.githubusercontent.com",
    "release-assets.githubusercontent.com",
];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheckResult {
    pub current_version: String,
    pub latest_version: String,
    pub release_name: String,
    pub tag_name: String,
    pub is_prerelease: bool,
    pub update_available: bool,
    pub published_at: Option<String>,
    pub release_notes: String,
    pub release_url: String,
    pub asset_name: Option<String>,
    pub asset_url: Option<String>,
    pub asset_size: Option<u64>,
    pub expected_sha256: Option<String>,
    pub channel: String,
    pub checked_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProgressEvent {
    pub stage: String, // "downloading" | "verifying" | "installing" | "error"
    pub downloaded_bytes: u64,
    pub total_bytes: Option<u64>,
    pub percent: Option<u8>,
    pub speed_bps: u64,
    pub message: String,
}

#[derive(Debug, Clone, Deserialize)]
struct GhRelease {
    tag_name: String,
    name: Option<String>,
    body: Option<String>,
    html_url: String,
    prerelease: bool,
    #[serde(default)]
    draft: bool,
    published_at: Option<String>,
    #[serde(default)]
    assets: Vec<GhAsset>,
}

#[derive(Debug, Clone, Deserialize)]
struct GhAsset {
    name: String,
    browser_download_url: String,
    size: u64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct SemVer {
    major: u64,
    minor: u64,
    patch: u64,
    pre: Option<String>,
}

fn parse_semver(raw: &str) -> Option<SemVer> {
    let trimmed = raw.trim().trim_start_matches(['v', 'V']);
    if trimmed.is_empty() {
        return None;
    }
    let (core, pre) = match trimmed.split_once('-') {
        Some((c, p)) => {
            let p = p.split('+').next().unwrap_or(p).trim();
            (c, if p.is_empty() { None } else { Some(p.to_string()) })
        }
        None => (trimmed.split('+').next().unwrap_or(trimmed), None),
    };
    let mut parts = core.split('.');
    let major = parts.next()?.parse::<u64>().ok()?;
    let minor = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    let patch = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    if parts.next().is_some() {
        return None;
    }
    Some(SemVer {
        major,
        minor,
        patch,
        pre,
    })
}

fn compare_pre(a: &str, b: &str) -> std::cmp::Ordering {
    use std::cmp::Ordering;
    let mut ia = a.split('.');
    let mut ib = b.split('.');
    loop {
        match (ia.next(), ib.next()) {
            (None, None) => return Ordering::Equal,
            (None, Some(_)) => return Ordering::Less,
            (Some(_), None) => return Ordering::Greater,
            (Some(sa), Some(sb)) => {
                let ord = match (sa.parse::<u64>(), sb.parse::<u64>()) {
                    (Ok(na), Ok(nb)) => na.cmp(&nb),
                    (Ok(_), Err(_)) => Ordering::Less,
                    (Err(_), Ok(_)) => Ordering::Greater,
                    (Err(_), Err(_)) => sa.cmp(sb),
                };
                if ord != Ordering::Equal {
                    return ord;
                }
            }
        }
    }
}

pub fn is_newer_version(current: &str, candidate: &str) -> bool {
    let (Some(cur), Some(cand)) = (parse_semver(current), parse_semver(candidate)) else {
        return false;
    };
    match (cand.major, cand.minor, cand.patch).cmp(&(cur.major, cur.minor, cur.patch)) {
        std::cmp::Ordering::Greater => true,
        std::cmp::Ordering::Less => false,
        std::cmp::Ordering::Equal => match (&cur.pre, &cand.pre) {
            (Some(_), None) => true,
            (None, Some(_)) => false,
            (None, None) => false,
            (Some(a), Some(b)) => compare_pre(b, a) == std::cmp::Ordering::Greater,
        },
    }
}

pub fn current_arch_label() -> &'static str {
    match std::env::consts::ARCH {
        "aarch64" => "arm64",
        _ => "x64",
    }
}

fn select_installer_asset<'a>(assets: &'a [GhAsset], arch: &str) -> Option<&'a GhAsset> {
    let target = arch.to_ascii_lowercase();
    let is_arm = target == "arm64" || target == "aarch64";
    assets.iter().find(|asset| {
        let lower = asset.name.to_ascii_lowercase();
        if !lower.ends_with(".exe") {
            return false;
        }
        if is_arm {
            lower.contains("arm64") || lower.contains("aarch64")
        } else {
            lower.contains("x64") || lower.contains("x86_64") || lower.contains("amd64")
        }
    })
}

pub fn extract_sha256_for_asset(release_body: &str, asset_name: &str) -> Option<String> {
    let needle = asset_name.to_ascii_lowercase();
    for line in release_body.lines() {
        let trimmed = line.trim();
        if !trimmed.to_ascii_lowercase().contains(&needle) {
            continue;
        }
        // Match Markdown table rows like: | `File_x64-setup.exe` | `<64-hex>` |
        // or plain checksum lines like: SHA256  <64-hex>  <file>
        for token in trimmed.split(|c: char| !c.is_ascii_hexdigit()) {
            if token.len() == 64 {
                return Some(token.to_ascii_lowercase());
            }
        }
    }
    None
}

fn is_allowed_download_host(url: &Url) -> bool {
    if url.scheme() != "https" || !url.username().is_empty() || url.password().is_some() {
        return false;
    }
    let Some(host) = url.host_str() else {
        return false;
    };
    let lower = host.to_ascii_lowercase();
    ALLOWED_DOWNLOAD_HOSTS.iter().any(|allowed| lower == *allowed)
}

pub fn validate_download_url(raw: &str) -> Result<Url, String> {
    let url = Url::parse(raw).map_err(|e| format!("Invalid update URL: {e}"))?;
    if !is_allowed_download_host(&url) {
        return Err("Refusing to download update from an untrusted host or non-HTTPS URL.".into());
    }
    if !url.path().to_ascii_lowercase().ends_with(".exe") {
        return Err("Update asset URL must point to a Windows .exe installer.".into());
    }
    Ok(url)
}

pub fn validate_release_url(raw: &str) -> Result<String, String> {
    let url = Url::parse(raw).map_err(|e| format!("Invalid URL: {e}"))?;
    let expected_prefix = format!("/{GITHUB_REPO}");
    let host_ok = url
        .host_str()
        .is_some_and(|h| h.eq_ignore_ascii_case("github.com"));
    if url.scheme() != "https"
        || !host_ok
        || !url.username().is_empty()
        || url.password().is_some()
        || !url.path().starts_with(&expected_prefix)
    {
        return Err("Blocked URL outside the official GitHub repository.".into());
    }
    Ok(url.to_string())
}

fn sanitize_asset_filename(name: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty()
        || trimmed.contains('/')
        || trimmed.contains('\\')
        || trimmed.contains("..")
        || !trimmed.to_ascii_lowercase().ends_with(".exe")
    {
        return Err("Invalid installer filename.".into());
    }
    let safe: String = trimmed
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_' | ' ') {
                c
            } else {
                '_'
            }
        })
        .collect();
    Ok(safe)
}

fn bytes_to_hex(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut out = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        out.push(HEX[(b >> 4) as usize] as char);
        out.push(HEX[(b & 0x0f) as usize] as char);
    }
    out
}

fn build_api_client() -> Result<Client, String> {
    Client::builder()
        .user_agent(format!("NilesoftShellStudio/{CURRENT_VERSION}"))
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {e}"))
}

fn build_download_client() -> Result<Client, String> {
    let policy = Policy::custom(|attempt| {
        if attempt.previous().len() >= 8 {
            return attempt.error("Too many redirects while downloading update.");
        }
        if !is_allowed_download_host(attempt.url()) {
            return attempt.error("Blocked redirect to untrusted host or non-HTTPS URL.");
        }
        attempt.follow()
    });
    Client::builder()
        .user_agent(format!("NilesoftShellStudio/{CURRENT_VERSION}"))
        .connect_timeout(Duration::from_secs(20))
        .redirect(policy)
        .build()
        .map_err(|e| format!("Failed to initialize download client: {e}"))
}

fn extract_build_number(name: &str, body: &str) -> Option<u64> {
    for text in [name, body] {
        let lower = text.to_ascii_lowercase();
        if let Some(idx) = lower.find("build #") {
            let digits: String = text[idx + 7..]
                .chars()
                .take_while(|c| c.is_ascii_digit())
                .collect();
            if let Ok(n) = digits.parse::<u64>() {
                return Some(n);
            }
        }
    }
    None
}

fn release_to_result(release: GhRelease, channel: &str) -> UpdateCheckResult {
    let arch = current_arch_label();
    let asset = select_installer_asset(&release.assets, arch);
    let body = release.body.unwrap_or_default();
    let expected_sha256 = asset.and_then(|a| extract_sha256_for_asset(&body, &a.name));
    let release_name = release
        .name
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| release.tag_name.clone());
    let latest_version = if release.tag_name.eq_ignore_ascii_case("latest") {
        match extract_build_number(&release_name, &body) {
            Some(build) => format!("{CURRENT_VERSION}-build.{build}"),
            None => "latest".to_string(),
        }
    } else {
        release.tag_name.trim_start_matches(['v', 'V']).to_string()
    };
    let update_available = if release.tag_name.eq_ignore_ascii_case("latest") && channel == "beta" {
        // Rolling prerelease tag from main: available whenever an installer exists for this arch.
        asset.is_some()
    } else {
        is_newer_version(CURRENT_VERSION, &release.tag_name)
    };

    UpdateCheckResult {
        current_version: CURRENT_VERSION.to_string(),
        latest_version,
        release_name,
        tag_name: release.tag_name,
        is_prerelease: release.prerelease,
        update_available,
        published_at: release.published_at,
        release_notes: body,
        release_url: release.html_url,
        asset_name: asset.map(|a| a.name.clone()),
        asset_url: asset.map(|a| a.browser_download_url.clone()),
        asset_size: asset.map(|a| a.size),
        expected_sha256,
        channel: channel.to_string(),
        checked_at: Utc::now().to_rfc3339(),
    }
}

pub async fn check_for_update(channel: Option<String>) -> Result<UpdateCheckResult, String> {
    let norm_channel = match channel.as_deref() {
        Some("beta") => "beta",
        _ => "stable",
    };
    let client = build_api_client()?;

    if norm_channel == "stable" {
        let url = format!("https://api.github.com/repos/{GITHUB_REPO}/releases/latest");
        let resp = client
            .get(url)
            .header("Accept", "application/vnd.github+json")
            .send()
            .await
            .map_err(|e| format!("Could not reach GitHub Releases: {e}"))?;

        if resp.status() == reqwest::StatusCode::NOT_FOUND {
            // No stable tagged release published yet.
            return Ok(UpdateCheckResult {
                current_version: CURRENT_VERSION.to_string(),
                latest_version: CURRENT_VERSION.to_string(),
                release_name: format!("v{CURRENT_VERSION}"),
                tag_name: format!("v{CURRENT_VERSION}"),
                is_prerelease: false,
                update_available: false,
                published_at: None,
                release_notes: String::new(),
                release_url: format!("https://github.com/{GITHUB_REPO}/releases"),
                asset_name: None,
                asset_url: None,
                asset_size: None,
                expected_sha256: None,
                channel: norm_channel.to_string(),
                checked_at: Utc::now().to_rfc3339(),
            });
        }
        if !resp.status().is_success() {
            return Err(format!("GitHub returned HTTP {} while checking for updates.", resp.status()));
        }
        let release: GhRelease = resp
            .json()
            .await
            .map_err(|e| format!("Invalid GitHub release payload: {e}"))?;
        return Ok(release_to_result(release, norm_channel));
    }

    let url = format!("https://api.github.com/repos/{GITHUB_REPO}/releases?per_page=10");
    let resp = client
        .get(url)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| format!("Could not reach GitHub Releases: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("GitHub returned HTTP {} while checking for updates.", resp.status()));
    }
    let releases: Vec<GhRelease> = resp
        .json()
        .await
        .map_err(|e| format!("Invalid GitHub releases payload: {e}"))?;

    let chosen = releases
        .into_iter()
        .filter(|r| !r.draft)
        .find(|r| select_installer_asset(&r.assets, current_arch_label()).is_some())
        .ok_or_else(|| "No compatible installer release found on GitHub.".to_string())?;

    Ok(release_to_result(chosen, norm_channel))
}

fn emit_progress(app: &tauri::AppHandle, event: UpdateProgressEvent) {
    let _ = app.emit(PROGRESS_EVENT, event);
}

#[cfg(windows)]
fn launch_installer_and_relaunch(installer_path: &Path) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let studio_exe = std::env::current_exe()
        .map_err(|e| format!("Could not resolve current executable path: {e}"))?;

    // Pass both paths through environment variables so no string interpolation occurs.
    std::process::Command::new("powershell.exe")
        .creation_flags(CREATE_NO_WINDOW)
        .env("NSS_UPDATER_EXE", installer_path.as_os_str())
        .env("NSS_STUDIO_EXE", studio_exe.as_os_str())
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-WindowStyle",
            "Hidden",
            "-Command",
            "Start-Sleep -Milliseconds 600; $p = Start-Process -FilePath $env:NSS_UPDATER_EXE -ArgumentList '/S /UPDATE' -Verb RunAs -Wait -PassThru; if ($p -and $p.ExitCode -eq 0) { Start-Process -FilePath $env:NSS_STUDIO_EXE }",
        ])
        .spawn()
        .map_err(|e| format!("Failed to launch update installer: {e}"))?;
    Ok(())
}

#[cfg(not(windows))]
fn launch_installer_and_relaunch(_installer_path: &Path) -> Result<(), String> {
    Err("One-click installer execution is only available on Windows.".into())
}

pub async fn download_and_install_update(
    app: tauri::AppHandle,
    asset_url: String,
    asset_name: String,
    expected_sha256: Option<String>,
) -> Result<String, String> {
    let parsed_url = validate_download_url(&asset_url)?;
    let safe_name = sanitize_asset_filename(&asset_name)?;
    let expected_hash = expected_sha256
        .map(|h| h.trim().to_ascii_lowercase())
        .filter(|h| h.len() == 64 && h.chars().all(|c| c.is_ascii_hexdigit()))
        .ok_or_else(|| {
            "This release does not include a verified SHA-256 checksum. Please download it manually from GitHub Releases."
                .to_string()
        })?;

    let update_dir: PathBuf = std::env::temp_dir().join("nilesoft-shell-studio-update");
    tokio::fs::create_dir_all(&update_dir)
        .await
        .map_err(|e| format!("Failed to prepare update folder: {e}"))?;
    let installer_path = update_dir.join(&safe_name);

    emit_progress(
        &app,
        UpdateProgressEvent {
            stage: "downloading".into(),
            downloaded_bytes: 0,
            total_bytes: None,
            percent: Some(0),
            speed_bps: 0,
            message: format!("Connecting to GitHub to download {safe_name}…"),
        },
    );

    let client = build_download_client()?;
    let resp = client
        .get(parsed_url)
        .send()
        .await
        .map_err(|e| format!("Download failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Download failed with HTTP {}.", resp.status()));
    }
    let total_bytes = resp.content_length();
    if let Some(total) = total_bytes {
        if total > MAX_INSTALLER_BYTES {
            return Err("Update installer exceeds the maximum allowed size.".into());
        }
    }

    let mut file = tokio::fs::File::create(&installer_path)
        .await
        .map_err(|e| format!("Failed to create temp installer file: {e}"))?;
    let mut hasher = Sha256::new();
    let mut stream = resp.bytes_stream();
    let mut downloaded: u64 = 0;
    let start = Instant::now();
    let mut last_emit = Instant::now();

    while let Some(item) = stream.next().await {
        let chunk = match item {
            Ok(bytes) => bytes,
            Err(e) => {
                drop(file);
                let _ = tokio::fs::remove_file(&installer_path).await;
                return Err(format!("Download interrupted: {e}"));
            }
        };
        downloaded = downloaded.saturating_add(chunk.len() as u64);
        if downloaded > MAX_INSTALLER_BYTES {
            drop(file);
            let _ = tokio::fs::remove_file(&installer_path).await;
            return Err("Update installer exceeded the maximum allowed size.".into());
        }
        if let Err(e) = file.write_all(&chunk).await {
            drop(file);
            let _ = tokio::fs::remove_file(&installer_path).await;
            return Err(format!("Failed writing update installer: {e}"));
        }
        hasher.update(&chunk);

        if last_emit.elapsed() >= Duration::from_millis(120) {
            let elapsed = start.elapsed().as_secs_f64().max(0.001);
            let speed_bps = (downloaded as f64 / elapsed) as u64;
            let percent = total_bytes.and_then(|t| {
                if t > 0 {
                    Some(((downloaded as f64 / t as f64) * 100.0).min(100.0) as u8)
                } else {
                    None
                }
            });
            emit_progress(
                &app,
                UpdateProgressEvent {
                    stage: "downloading".into(),
                    downloaded_bytes: downloaded,
                    total_bytes,
                    percent,
                    speed_bps,
                    message: format!("Downloading {safe_name}…"),
                },
            );
            last_emit = Instant::now();
        }
    }

    file.flush()
        .await
        .map_err(|e| format!("Failed flushing installer to disk: {e}"))?;
    drop(file);

    emit_progress(
        &app,
        UpdateProgressEvent {
            stage: "verifying".into(),
            downloaded_bytes: downloaded,
            total_bytes: total_bytes.or(Some(downloaded)),
            percent: Some(100),
            speed_bps: 0,
            message: "Verifying SHA-256 checksum…".into(),
        },
    );

    let actual_hash = bytes_to_hex(&hasher.finalize());
    if actual_hash != expected_hash {
        let _ = tokio::fs::remove_file(&installer_path).await;
        return Err("Checksum mismatch — the downloaded file was rejected for your safety.".into());
    }

    emit_progress(
        &app,
        UpdateProgressEvent {
            stage: "installing".into(),
            downloaded_bytes: downloaded,
            total_bytes: total_bytes.or(Some(downloaded)),
            percent: Some(100),
            speed_bps: 0,
            message: "Launching installer and restarting Studio…".into(),
        },
    );

    launch_installer_and_relaunch(&installer_path)?;
    app.exit(0);
    Ok(installer_path.to_string_lossy().into_owned())
}

pub fn open_release_url(url: &str) -> Result<(), String> {
    let safe_url = validate_release_url(url)?;
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        std::process::Command::new("rundll32.exe")
            .creation_flags(CREATE_NO_WINDOW)
            .args(["url.dll,FileProtocolHandler", &safe_url])
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&safe_url)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(&safe_url)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_semver_comparisons() {
        assert!(is_newer_version("0.1.0", "v0.2.0"));
        assert!(is_newer_version("0.1.0", "0.1.1"));
        assert!(is_newer_version("0.1.0-beta.1", "0.1.0"));
        assert!(is_newer_version("0.1.0-beta.1", "0.1.0-beta.2"));
        assert!(!is_newer_version("0.2.0", "0.1.9"));
        assert!(!is_newer_version("0.1.0", "v0.1.0"));
        assert!(!is_newer_version("0.1.0", "latest"));
    }

    #[test]
    fn test_extract_sha256_from_release_markdown() {
        let body = r#"
### SHA256 Checksums

| File | SHA256 |
| --- | --- |
| `Nilesoft Shell Studio_0.2.0_x64-setup.exe` | `0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef` |
| `Nilesoft Shell Studio_0.2.0_arm64-setup.exe` | `fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210` |
"#;
        assert_eq!(
            extract_sha256_for_asset(body, "Nilesoft Shell Studio_0.2.0_x64-setup.exe").as_deref(),
            Some("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef")
        );
        assert_eq!(
            extract_sha256_for_asset(body, "Nilesoft Shell Studio_0.2.0_arm64-setup.exe").as_deref(),
            Some("fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210")
        );
        assert!(extract_sha256_for_asset(body, "missing.exe").is_none());
    }

    #[test]
    fn test_select_installer_asset_by_arch() {
        let assets = vec![
            GhAsset {
                name: "Nilesoft Shell Studio_0.2.0_x64-setup.exe".into(),
                browser_download_url: "https://github.com/alaa-alghazouli/nilesoft-shell-gui/releases/download/v0.2.0/x64.exe".into(),
                size: 10,
            },
            GhAsset {
                name: "Nilesoft Shell Studio_0.2.0_arm64-setup.exe".into(),
                browser_download_url: "https://github.com/alaa-alghazouli/nilesoft-shell-gui/releases/download/v0.2.0/arm64.exe".into(),
                size: 10,
            },
        ];
        assert!(select_installer_asset(&assets, "x64").unwrap().name.contains("x64"));
        assert!(select_installer_asset(&assets, "arm64").unwrap().name.contains("arm64"));
    }

    #[test]
    fn test_extract_build_number() {
        assert_eq!(
            extract_build_number("Nilesoft Shell GUI (Latest Build #42)", ""),
            Some(42)
        );
        assert_eq!(
            extract_build_number("Latest", "Rolling prerelease built from `main` (build #108, commit `abcdef0`)."),
            Some(108)
        );
        assert_eq!(extract_build_number("v0.2.0", "Stable release"), None);
    }

    #[test]
    fn test_url_and_filename_validation() {
        assert!(validate_download_url("https://github.com/alaa-alghazouli/nilesoft-shell-gui/releases/download/v0.2.0/app.exe").is_ok());
        assert!(validate_download_url("https://objects.githubusercontent.com/some/path/setup.exe").is_ok());
        assert!(validate_download_url("http://github.com/a/b/app.exe").is_err());
        assert!(validate_download_url("https://evil.example.com/app.exe").is_err());
        assert!(validate_download_url("https://github.com/a/b/app.msi").is_err());
        assert!(validate_release_url("https://github.com/alaa-alghazouli/nilesoft-shell-gui/releases/tag/v0.2.0").is_ok());
        assert!(validate_release_url("https://github.com/other/repo").is_err());
        assert!(sanitize_asset_filename("../evil.exe").is_err());
        assert!(sanitize_asset_filename("app.bat").is_err());
    }
}
