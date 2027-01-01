import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type {
  ActiveWindowInfo,
  ApplyResult,
  BackupEntry,
  CliResult,
  CompiledOutput,
  DiscoveredMenuItem,
  ExtractedIcon,
  LogEntry,
  ProfileEntry,
  RegistryDiagItem,
  ScreenshotEntry,
  GuiConfig,
  SystemStatus,
  UpdateCheckResult,
  UpdateProgressEvent,
  ValidationResult,
} from '../types/schema';
import { createDefaultConfig } from './defaults';
import { compileConfigTs } from './nssCompiler';
import { validateNssTs } from './nssValidator';

const LS_CONFIG_KEY = 'nilesoft-shell-gui.config.v1';
const LS_PROFILES_KEY = 'nilesoft-shell-gui.profiles.v1';
const LS_BACKUPS_KEY = 'nilesoft-shell-gui.backups.v1';
const LS_APPLIED_FILES_KEY = 'nilesoft-shell-gui.applied-files.v1';
const LS_PREVIEW_COM_KEY = 'nilesoft-shell-gui.preview-com.v1';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

interface StoredBackup {
  meta: BackupEntry;
  files: Record<string, string>;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export const backend = {
  async getSystemStatus(shellDir?: string | null): Promise<SystemStatus> {
    if (isTauriRuntime()) {
      return invoke<SystemStatus>('get_system_status', { shellDir: shellDir ?? null });
    }
    const com = readJson(LS_PREVIEW_COM_KEY, {
      contextMenu: false,
      iconOverlay: false,
      folderExtensions: false,
      win11ClassicOverride: false,
      nssAssociation: false,
    });
    return {
      platform: 'windows',
      isWindows: true,
      isElevated: false,
      shellDir: shellDir || 'C:\\Program Files\\Nilesoft Shell',
      shellDllPath: 'C:\\Program Files\\Nilesoft Shell\\shell.dll',
      shellExePath: 'C:\\Program Files\\Nilesoft Shell\\shell.exe',
      shellDllExists: true,
      shellVersion: '1.9.18',
      arch: 'x64',
      com,
    };
  },

  async loadConfig(shellDir?: string | null): Promise<GuiConfig> {
    if (isTauriRuntime()) {
      return invoke<GuiConfig>('load_config', { shellDir: shellDir ?? null });
    }
    const saved = readJson<GuiConfig | null>(LS_CONFIG_KEY, null);
    if (saved && saved.schemaVersion) return saved;
    const def = createDefaultConfig();
    def.onboardingCompleted = false;
    return def;
  },

  async saveConfig(config: GuiConfig, shellDir?: string | null): Promise<void> {
    if (isTauriRuntime()) {
      await invoke('save_config', { shellDir: shellDir ?? null, config });
      return;
    }
    writeJson(LS_CONFIG_KEY, config);
    const profiles = readJson<Record<string, { config: GuiConfig; updatedAt: string }>>(LS_PROFILES_KEY, {});
    profiles[config.activeProfile] = { config, updatedAt: new Date().toISOString() };
    writeJson(LS_PROFILES_KEY, profiles);
  },

  async compilePreview(config: GuiConfig): Promise<CompiledOutput> {
    if (isTauriRuntime()) {
      return invoke<CompiledOutput>('compile_preview', { config });
    }
    return compileConfigTs(config);
  },

  async readExistingFiles(relPaths: string[], shellDir?: string | null): Promise<Record<string, string>> {
    if (isTauriRuntime()) {
      return invoke<Record<string, string>>('read_existing_files', { shellDir: shellDir ?? null, relPaths });
    }
    const applied = readJson<Record<string, string>>(LS_APPLIED_FILES_KEY, {});
    const out: Record<string, string> = {};
    for (const p of relPaths) {
      if (p in applied) out[p] = applied[p];
    }
    return out;
  },

  async applyConfig(config: GuiConfig, shellDir?: string | null): Promise<ApplyResult> {
    if (isTauriRuntime()) {
      return invoke<ApplyResult>('apply_config', { shellDir: shellDir ?? null, config });
    }
    const existing = readJson<Record<string, string>>(LS_APPLIED_FILES_KEY, {});
    const backups = readJson<StoredBackup[]>(LS_BACKUPS_KEY, []);
    const label = backups.length === 0 ? 'original' : 'pre-apply';
    const ts = new Date().toISOString();
    const id = `${ts.replace(/[:.]/g, '-')}-${label}`;
    backups.unshift({
      meta: {
        id,
        timestamp: ts,
        label,
        fileCount: Object.keys(existing).length,
        path: `.backups/${id}`,
      },
      files: existing,
    });
    writeJson(LS_BACKUPS_KEY, backups.slice(0, 20));

    const compiled = compileConfigTs(config);
    const merged: Record<string, string> = { ...compiled.files };
    for (const mod of config.externalModules) {
      if (mod.enabled && mod.content != null) merged[mod.path] = mod.content;
    }
    writeJson(LS_APPLIED_FILES_KEY, merged);
    await this.saveConfig(config, shellDir);

    return {
      backupId: id,
      writtenFiles: Object.keys(merged),
      warnings: compiled.warnings,
    };
  },

  async validateNss(source: string): Promise<ValidationResult> {
    if (isTauriRuntime()) {
      return invoke<ValidationResult>('validate_nss', { source });
    }
    return validateNssTs(source);
  },

  async listBackups(shellDir?: string | null): Promise<BackupEntry[]> {
    if (isTauriRuntime()) {
      return invoke<BackupEntry[]>('list_backups', { shellDir: shellDir ?? null });
    }
    const backups = readJson<StoredBackup[]>(LS_BACKUPS_KEY, []);
    if (backups.length === 0) {
      return [
        {
          id: 'initial-default-backup',
          timestamp: new Date().toISOString(),
          label: 'original',
          fileCount: 7,
          path: '.backups/initial-default-backup',
        },
      ];
    }
    return backups.map((b) => b.meta);
  },

  async createBackup(label: string, shellDir?: string | null): Promise<BackupEntry> {
    if (isTauriRuntime()) {
      return invoke<BackupEntry>('create_backup', { shellDir: shellDir ?? null, label });
    }
    const backups = readJson<StoredBackup[]>(LS_BACKUPS_KEY, []);
    const existing = readJson<Record<string, string>>(LS_APPLIED_FILES_KEY, {});
    const ts = new Date().toISOString();
    const meta: BackupEntry = {
      id: `${ts.replace(/[:.]/g, '-')}-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      timestamp: ts,
      label,
      fileCount: Object.keys(existing).length,
      path: `.backups/${label}`,
    };
    backups.unshift({ meta, files: existing });
    writeJson(LS_BACKUPS_KEY, backups.slice(0, 20));
    return meta;
  },

  async restoreBackup(backupId: string, shellDir?: string | null): Promise<string[]> {
    if (isTauriRuntime()) {
      return invoke<string[]>('restore_backup', { shellDir: shellDir ?? null, backupId });
    }
    const backups = readJson<StoredBackup[]>(LS_BACKUPS_KEY, []);
    const found = backups.find((b) => b.meta.id === backupId);
    if (found) {
      writeJson(LS_APPLIED_FILES_KEY, found.files);
      return Object.keys(found.files);
    }
    return ['shell.nss', 'imports/'];
  },

  async listProfiles(active: string, shellDir?: string | null): Promise<ProfileEntry[]> {
    if (isTauriRuntime()) {
      return invoke<ProfileEntry[]>('list_profiles', { shellDir: shellDir ?? null, active });
    }
    const profiles = readJson<Record<string, { config: GuiConfig; updatedAt: string }>>(LS_PROFILES_KEY, {});
    const keys = new Set(['default', active, ...Object.keys(profiles)]);
    return Array.from(keys)
      .sort()
      .map((id) => ({
        id,
        name: id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        active: id === active,
        updatedAt: profiles[id]?.updatedAt ?? new Date().toISOString(),
      }));
  },

  async loadProfile(profileId: string, shellDir?: string | null): Promise<GuiConfig | null> {
    if (isTauriRuntime()) {
      return invoke<GuiConfig | null>('load_profile', { shellDir: shellDir ?? null, profileId });
    }
    const profiles = readJson<Record<string, { config: GuiConfig; updatedAt: string }>>(LS_PROFILES_KEY, {});
    return profiles[profileId]?.config ?? null;
  },

  async deleteProfile(profileId: string, shellDir?: string | null): Promise<void> {
    if (isTauriRuntime()) {
      await invoke('delete_profile', { shellDir: shellDir ?? null, profileId });
      return;
    }
    if (profileId === 'default') throw new Error('The default profile cannot be deleted.');
    const profiles = readJson<Record<string, { config: GuiConfig; updatedAt: string }>>(LS_PROFILES_KEY, {});
    delete profiles[profileId];
    writeJson(LS_PROFILES_KEY, profiles);
  },

  async writeAssetFile(filename: string, dataBase64: string, shellDir?: string | null): Promise<string> {
    if (isTauriRuntime()) {
      return invoke<string>('write_asset_file', { shellDir: shellDir ?? null, filename, dataBase64 });
    }
    return `imports/gui/assets/${filename}`;
  },

  async runShellCli(args: string[], elevate: boolean, shellDir?: string | null): Promise<CliResult> {
    if (isTauriRuntime()) {
      return invoke<CliResult>('run_shell_cli', { shellDir: shellDir ?? null, args, elevate });
    }
    // Simulate state changes cleanly in Browser Preview Mode
    const com = readJson(LS_PREVIEW_COM_KEY, {
      contextMenu: false,
      iconOverlay: false,
      folderExtensions: false,
      win11ClassicOverride: false,
      nssAssociation: false,
    });
    const hasReg = args.includes('-register') || args.includes('-enable');
    const hasUnreg = args.includes('-unregister') || args.includes('-disable');
    if (hasReg) {
      com.contextMenu = true;
      com.iconOverlay = true;
      com.nssAssociation = true;
    }
    if (hasUnreg) {
      com.contextMenu = false;
      com.iconOverlay = false;
      com.folderExtensions = false;
      com.nssAssociation = false;
    }
    if (args.includes('-treat-on')) com.win11ClassicOverride = true;
    else if (args.includes('-treat-off')) com.win11ClassicOverride = false;
    else if (args.includes('-treat')) {
      if (hasReg) com.win11ClassicOverride = true;
      else if (hasUnreg) com.win11ClassicOverride = false;
      else com.win11ClassicOverride = !com.win11ClassicOverride;
    }
    if (args.includes('-force-on')) com.folderExtensions = true;
    else if (args.includes('-force-off')) com.folderExtensions = false;
    else if (args.includes('-force')) {
      if (hasReg) com.folderExtensions = true;
      else if (hasUnreg) com.folderExtensions = false;
      else com.folderExtensions = !com.folderExtensions;
    }
    writeJson(LS_PREVIEW_COM_KEY, com);

    return {
      commandLine: `shell.exe ${args.join(' ')}`,
      exitCode: 0,
      success: true,
      stdout: `Done: shell.exe ${args.join(' ')}`,
      stderr: '',
    };
  },

  async openFolder(path: string): Promise<void> {
    if (isTauriRuntime()) {
      await invoke('open_folder', { path });
    }
  },

  async getRegistryDiagnostics(): Promise<RegistryDiagItem[]> {
    if (isTauriRuntime()) {
      return invoke<RegistryDiagItem[]>('get_registry_diagnostics');
    }
    return [
      { hive: 'HKCR', keyPath: 'CLSID\\{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF1}', label: 'Context Menu COM Handler', status: 'ok', detail: 'Present', optional: false },
      { hive: 'HKCR', keyPath: 'CLSID\\{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF2}', label: 'Icon Overlay COM Handler', status: 'ok', detail: 'Present', optional: false },
      { hive: 'HKCR', keyPath: 'CLSID\\{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF3}', label: 'Folder Extensions COM Handler', status: 'optional', detail: 'Off (optional) — turn on Drive Support on Home (-force-on).', optional: true },
      { hive: 'HKLM', keyPath: 'SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Shell Extensions\\Approved', valueName: '{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF1}', label: 'Approved Shell Extension Entry', status: 'ok', detail: 'Present', optional: false },
      { hive: 'HKCU', keyPath: 'Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32', label: 'Win11 Classic Context Menu Override', status: 'ok', detail: 'Present', optional: true },
      { hive: 'HKCR', keyPath: '.nss', label: '.nss File Association', status: 'ok', detail: 'Present', optional: false },
    ];
  },

  async listSystemFonts(): Promise<string[]> {
    if (isTauriRuntime()) {
      return invoke<string[]>('list_system_fonts');
    }
    return ['Segoe UI', 'Segoe UI Variable Text', 'Inter', 'Consolas', 'Cascadia Code', 'SF Pro Text', 'Arial', 'Tahoma', 'Calibri', 'Verdana'];
  },

  async getActiveWindowInfo(): Promise<ActiveWindowInfo | null> {
    if (isTauriRuntime()) {
      return invoke<ActiveWindowInfo | null>('get_active_window_info');
    }
    return {
      title: 'Documents - File Explorer',
      className: 'CabinetWClass',
      processName: 'explorer.exe',
      pid: 4820,
    };
  },

  async extractIcons(path: string): Promise<ExtractedIcon[]> {
    if (isTauriRuntime()) {
      return invoke<ExtractedIcon[]>('extract_icons', { path });
    }
    return [];
  },

  async discoverShellMenuItems(): Promise<DiscoveredMenuItem[]> {
    if (isTauriRuntime()) {
      return invoke<DiscoveredMenuItem[]>('discover_shell_menu_items');
    }
    return [];
  },

  async ensureWin11FullMenu(): Promise<boolean> {
    if (isTauriRuntime()) {
      return invoke<boolean>('ensure_win11_full_menu');
    }
    const com = readJson(LS_PREVIEW_COM_KEY, {
      contextMenu: false,
      iconOverlay: false,
      folderExtensions: false,
      win11ClassicOverride: true,
      nssAssociation: false,
    });
    const changed = !com.win11ClassicOverride;
    com.win11ClassicOverride = true;
    writeJson(LS_PREVIEW_COM_KEY, com);
    return changed;
  },

  async readShellLog(shellDir?: string | null): Promise<LogEntry[]> {
    if (isTauriRuntime()) {
      return invoke<LogEntry[]>('read_shell_log', { shellDir: shellDir ?? null, maxLines: 500 });
    }
    return [
      { lineNumber: 1, level: 'info', raw: '[INFO] 2026-12-30 14:40:01 Nilesoft Shell 1.9.18 initialized' },
      { lineNumber: 2, level: 'info', raw: '[INFO] 2026-12-30 14:40:01 Loaded shell.nss successfully' },
      { lineNumber: 3, level: 'debug', raw: '[DEBUG] 2026-12-30 14:40:02 Evaluated theme=modern dark=auto effect=auto' },
      { lineNumber: 4, level: 'warning', raw: '[WARN] 2026-12-30 14:41:10 Optional icon alias missing in custom script' },
      { lineNumber: 5, level: 'info', raw: '[INFO] 2026-12-30 14:42:00 Context menu displayed in 18ms' },
    ];
  },

  async clearShellLog(shellDir?: string | null): Promise<void> {
    if (isTauriRuntime()) {
      await invoke('clear_shell_log', { shellDir: shellDir ?? null });
    }
  },

  async listScreenshots(directory: string): Promise<ScreenshotEntry[]> {
    if (isTauriRuntime()) {
      return invoke<ScreenshotEntry[]>('list_screenshots', { directory });
    }
    return [];
  },

  async checkForUpdate(
    channel: 'stable' | 'beta' = 'stable',
    installedBuild?: string | null,
  ): Promise<UpdateCheckResult> {
    if (isTauriRuntime()) {
      return invoke<UpdateCheckResult>('check_for_update', {
        channel,
        installedBuild: installedBuild ?? null,
      });
    }
    return {
      currentVersion: '0.2.10',
      latestVersion: channel === 'beta' ? '0.3.0-beta.1' : '0.2.10',
      releaseName: channel === 'beta' ? 'Nilesoft Shell GUI (Latest Build)' : 'v0.2.10',
      tagName: channel === 'beta' ? 'latest' : 'v0.2.10',
      isPrerelease: channel === 'beta',
      updateAvailable: channel === 'beta',
      publishedAt: new Date().toISOString(),
      releaseNotes:
        channel === 'beta'
          ? '### Highlights\n- One-click over-the-air updates from GitHub Releases\n- Clean default installation that keeps Windows menus untouched\n- SHA-256 verified downloads with live progress'
          : '',
      releaseUrl: 'https://github.com/alaa-alghazouli/nilesoft-shell-gui/releases',
      assetName: channel === 'beta' ? 'Nilesoft Shell GUI_0.2.10_x64-setup.exe' : null,
      assetUrl:
        channel === 'beta'
          ? 'https://github.com/alaa-alghazouli/nilesoft-shell-gui/releases/download/latest/Nilesoft_Shell_GUI_0.2.10_x64-setup.exe'
          : null,
      assetSize: channel === 'beta' ? 12_480_000 : null,
      expectedSha256:
        channel === 'beta' ? '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef' : null,
      channel,
      checkedAt: new Date().toISOString(),
    };
  },

  async onUpdateProgress(handler: (event: UpdateProgressEvent) => void): Promise<() => void> {
    if (isTauriRuntime()) {
      return listen<UpdateProgressEvent>('updater://progress', (e) => handler(e.payload));
    }
    return () => {};
  },

  async downloadAndInstallUpdate(
    channel: 'stable' | 'beta',
    assetName: string,
    onPreviewProgress?: (event: UpdateProgressEvent) => void,
  ): Promise<string> {
    if (isTauriRuntime()) {
      return invoke<string>('download_and_install_update', {
        channel,
      });
    }
    // Simulate smooth download/verify/install steps in Browser Preview Mode
    const total = 12_480_000;
    for (let pct = 10; pct <= 100; pct += 15) {
      await new Promise((r) => window.setTimeout(r, 110));
      onPreviewProgress?.({
        stage: 'downloading',
        downloadedBytes: Math.round((total * Math.min(pct, 100)) / 100),
        totalBytes: total,
        percent: Math.min(pct, 100),
        speedBps: 8_500_000,
        message: `Downloading ${assetName}…`,
      });
    }
    onPreviewProgress?.({
      stage: 'verifying',
      downloadedBytes: total,
      totalBytes: total,
      percent: 100,
      speedBps: 0,
      message: 'Verifying SHA-256 checksum…',
    });
    await new Promise((r) => window.setTimeout(r, 280));
    onPreviewProgress?.({
      stage: 'installing',
      downloadedBytes: total,
      totalBytes: total,
      percent: 100,
      speedBps: 0,
      message: 'Preview mode: installer verified (skipped launch).',
    });
    return assetName;
  },

  async openUrl(url: string): Promise<void> {
    if (isTauriRuntime()) {
      await invoke('open_url', { url });
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  },
};
