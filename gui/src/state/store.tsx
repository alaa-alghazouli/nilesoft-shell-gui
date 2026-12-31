import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  BackupEntry,
  CompiledOutput,
  PageId,
  ProfileEntry,
  StudioConfig,
  SystemStatus,
  UpdateCheckResult,
  UpdateProgressEvent,
  UpdateSettings,
} from '../types/schema';
import { backend, isTauriRuntime } from '../lib/backend';
import { createDefaultConfig } from '../lib/defaults';
import { compileConfigTs } from '../lib/nssCompiler';
import { isAutoCheckDue } from '../lib/formatters';
import { VALID_UI_THEME_IDS, type UiThemeId } from '../lib/uiThemes';

export interface ToastItem {
  id: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

export interface UpdateState {
  checking: boolean;
  installing: boolean;
  result: UpdateCheckResult | null;
  error: string | null;
  progress: UpdateProgressEvent | null;
  bannerDismissed: boolean;
}

const DEFAULT_UPDATE_SETTINGS: UpdateSettings = {
  autoCheck: true,
  channel: 'stable',
  lastCheckedAt: null,
  skippedVersion: null,
};

interface StudioContextValue {
  ready: boolean;
  config: StudioConfig;
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  updateConfig: (updater: (prev: StudioConfig) => StudioConfig, recordHistory?: boolean) => void;
  replaceConfig: (next: StudioConfig, recordHistory?: boolean) => void;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  dirty: boolean;
  applying: boolean;
  compiled: CompiledOutput;
  existingFiles: Record<string, string>;
  systemStatus: SystemStatus | null;
  backups: BackupEntry[];
  profiles: ProfileEntry[];
  systemFonts: string[];
  toasts: ToastItem[];
  notify: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
  refreshSystem: () => Promise<void>;
  applyNow: () => Promise<void>;
  createBackupNow: (label: string) => Promise<void>;
  restoreBackupNow: (backupId: string) => Promise<void>;
  switchProfile: (profileId: string) => Promise<void>;
  createProfile: (name: string) => Promise<void>;
  exportConfigJson: (kind: 'full' | 'theme') => void;
  importConfigJson: (raw: string, kind: 'full' | 'theme') => void;
  uiTheme: UiThemeId;
  setUiTheme: (t: UiThemeId) => void;
  previewMode: boolean;
  updateSettings: UpdateSettings;
  updateState: UpdateState;
  setUpdatePreferences: (patch: Partial<UpdateSettings>) => Promise<void>;
  checkForUpdates: (manual?: boolean, channelOverride?: 'stable' | 'beta') => Promise<void>;
  installAvailableUpdate: () => Promise<void>;
  dismissUpdateBanner: () => void;
  skipUpdateVersion: (version: string) => Promise<void>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

const MAX_HISTORY = 40;

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<StudioConfig>(() => createDefaultConfig());
  const [past, setPast] = useState<StudioConfig[]>([]);
  const [future, setFuture] = useState<StudioConfig[]>([]);
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [dirty, setDirty] = useState(false);
  const [applying, setApplying] = useState(false);
  const [compiled, setCompiled] = useState<CompiledOutput>(() => compileConfigTs(createDefaultConfig()));
  const [existingFiles, setExistingFiles] = useState<Record<string, string>>({});
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [profiles, setProfiles] = useState<ProfileEntry[]>([]);
  const [systemFonts, setSystemFonts] = useState<string[]>(['Segoe UI', 'Consolas', 'Inter']);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [uiTheme, setUiTheme] = useState<UiThemeId>(() => {
    try {
      const s = localStorage.getItem('nilesoft-studio.ui-theme');
      if (s && VALID_UI_THEME_IDS.has(s)) return s as UiThemeId;
    } catch {
      // ignore
    }
    return 'system';
  });
  const [updateState, setUpdateState] = useState<UpdateState>({
    checking: false,
    installing: false,
    result: null,
    error: null,
    progress: null,
    bannerDismissed: false,
  });

  const compileTimer = useRef<number | null>(null);
  const savedJsonRef = useRef<string | null>(null);
  const autoCheckedRef = useRef(false);
  const previewMode = !isTauriRuntime();
  const updateSettings = useMemo<UpdateSettings>(
    () => ({ ...DEFAULT_UPDATE_SETTINGS, ...(config.updates ?? {}) }),
    [config.updates],
  );

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (uiTheme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', uiTheme);
    try {
      localStorage.setItem('nilesoft-studio.ui-theme', uiTheme);
    } catch {
      // ignore
    }
  }, [uiTheme]);

  const refreshSystem = useCallback(async (dirOverride?: string | null, profileName?: string) => {
    const targetDir = dirOverride !== undefined ? dirOverride : config.shellInstallDir;
    const targetProfile = profileName ?? config.activeProfile;
    try {
      const [status, bks, profs, fonts] = await Promise.all([
        backend.getSystemStatus(targetDir),
        backend.listBackups(targetDir),
        backend.listProfiles(targetProfile, targetDir),
        backend.listSystemFonts(),
      ]);
      setSystemStatus(status);
      setBackups(bks);
      setProfiles(profs);
      setSystemFonts(fonts);
    } catch (err) {
      notify(String(err), 'warning');
    }
  }, [config.activeProfile, config.shellInstallDir, notify]);

  // Initial load
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const loaded = await backend.loadConfig();
        if (!mounted) return;
        setConfig(loaded);
        savedJsonRef.current = JSON.stringify(loaded);
        const out = await backend.compilePreview(loaded);
        if (!mounted) return;
        setCompiled(out);
        const existing = await backend.readExistingFiles(Object.keys(out.files), loaded.shellInstallDir);
        if (!mounted) return;
        setExistingFiles(existing);
        const [status, bks, profs, fonts] = await Promise.all([
          backend.getSystemStatus(loaded.shellInstallDir),
          backend.listBackups(loaded.shellInstallDir),
          backend.listProfiles(loaded.activeProfile, loaded.shellInstallDir),
          backend.listSystemFonts(),
        ]);
        if (!mounted) return;
        setSystemStatus(status);
        setBackups(bks);
        setProfiles(profs);
        setSystemFonts(fonts);
      } catch (err) {
        notify(`Initial load failed: ${String(err)}`, 'error');
      } finally {
        if (mounted) setReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [notify]);

  // Live compile preview on config edits
  useEffect(() => {
    if (!ready) return;
    if (compileTimer.current) window.clearTimeout(compileTimer.current);
    compileTimer.current = window.setTimeout(async () => {
      try {
        const out = await backend.compilePreview(config);
        setCompiled(out);
      } catch {
        setCompiled(compileConfigTs(config));
      }
    }, 120);
    return () => {
      if (compileTimer.current) window.clearTimeout(compileTimer.current);
    };
  }, [config, ready]);

  // Keyboard shortcuts: Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z redo, Ctrl/Cmd+S apply
  const updateConfig = useCallback((updater: (prev: StudioConfig) => StudioConfig, recordHistory = true) => {
    setConfig((prev) => {
      const next = updater(prev);
      if (recordHistory) {
        setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
        setFuture([]);
      }
      setDirty(savedJsonRef.current === null ? true : JSON.stringify(next) !== savedJsonRef.current);
      return next;
    });
  }, []);

  const replaceConfig = useCallback((next: StudioConfig, recordHistory = true) => {
    setConfig((prev) => {
      if (recordHistory) {
        setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
        setFuture([]);
      }
      setDirty(savedJsonRef.current === null ? true : JSON.stringify(next) !== savedJsonRef.current);
      return next;
    });
  }, []);

  const undo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setConfig((cur) => {
        setFuture((f) => [cur, ...f.slice(0, MAX_HISTORY - 1)]);
        return previous;
      });
      setDirty(savedJsonRef.current === null ? true : JSON.stringify(previous) !== savedJsonRef.current);
      return p.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setConfig((cur) => {
        setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), cur]);
        return next;
      });
      setDirty(savedJsonRef.current === null ? true : JSON.stringify(next) !== savedJsonRef.current);
      return f.slice(1);
    });
  }, []);

  const applyNow = useCallback(async () => {
    setApplying(true);
    try {
      const res = await backend.applyConfig(config, config.shellInstallDir);
      savedJsonRef.current = JSON.stringify(config);
      setDirty(false);
      const out = await backend.compilePreview(config);
      setCompiled(out);
      setExistingFiles(await backend.readExistingFiles(Object.keys(out.files), config.shellInstallDir));
      setBackups(await backend.listBackups(config.shellInstallDir));
      setProfiles(await backend.listProfiles(config.activeProfile, config.shellInstallDir));
      const warnSuffix = res.warnings.length ? ` (${res.warnings.length} note${res.warnings.length === 1 ? '' : 's'})` : '';
      notify(`Saved! Hold Ctrl + Right-click in File Explorer to see your changes${warnSuffix}.`, res.warnings.length ? 'warning' : 'success');
    } catch (err) {
      notify(`Apply failed: ${String(err)}`, 'error');
    } finally {
      setApplying(false);
    }
  }, [config, notify]);

  const createBackupNow = useCallback(async (label: string) => {
    try {
      const bk = await backend.createBackup(label, config.shellInstallDir);
      setBackups(await backend.listBackups(config.shellInstallDir));
      notify(`Created backup snapshot "${bk.label}".`, 'success');
    } catch (err) {
      notify(`Backup failed: ${String(err)}`, 'error');
    }
  }, [config.shellInstallDir, notify]);

  const restoreBackupNow = useCallback(async (backupId: string) => {
    try {
      const restored = await backend.restoreBackup(backupId, config.shellInstallDir);
      const existing = await backend.readExistingFiles(Object.keys(compiled.files), config.shellInstallDir);
      setExistingFiles(existing);
      notify(`Restored ${restored.join(', ')} from backup ${backupId}.`, 'success');
    } catch (err) {
      notify(`Restore failed: ${String(err)}`, 'error');
    }
  }, [compiled.files, config.shellInstallDir, notify]);

  const switchProfile = useCallback(async (profileId: string) => {
    try {
      await backend.saveConfig(config, config.shellInstallDir);
      const loaded = await backend.loadProfile(profileId);
      const next = loaded ? { ...loaded, activeProfile: profileId } : { ...config, activeProfile: profileId };
      setConfig(next);
      setPast([]);
      setFuture([]);
      await backend.saveConfig(next, next.shellInstallDir);
      setProfiles(await backend.listProfiles(profileId, next.shellInstallDir));
      savedJsonRef.current = JSON.stringify(next);
      setDirty(false);
      notify(`Switched to profile "${profileId}".`, 'info');
    } catch (err) {
      notify(`Profile switch failed: ${String(err)}`, 'error');
    }
  }, [config, notify]);

  const createProfile = useCallback(async (rawName: string) => {
    const id = rawName.trim().toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'custom';
    const next = { ...config, activeProfile: id };
    await backend.saveConfig(next, next.shellInstallDir);
    setConfig(next);
    setProfiles(await backend.listProfiles(id, next.shellInstallDir));
    notify(`Created profile "${rawName.trim()}".`, 'success');
  }, [config, notify]);

  const exportConfigJson = useCallback((kind: 'full' | 'theme') => {
    const payload = kind === 'theme' ? { kind: 'nss-theme', schemaVersion: 1, theme: config.theme } : config;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = kind === 'theme' ? `${config.theme.presetId || 'custom'}.nss-theme.json` : `${config.activeProfile}.nss-profile.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${a.download}.`, 'success');
  }, [config, notify]);

  const importConfigJson = useCallback((raw: string, kind: 'full' | 'theme') => {
    try {
      const parsed = JSON.parse(raw);
      if (kind === 'theme') {
        const themeObj = parsed.theme ?? parsed;
        if (!themeObj || typeof themeObj !== 'object' || !themeObj.name) {
          throw new Error('Invalid theme JSON file.');
        }
        updateConfig((prev) => ({ ...prev, theme: { ...prev.theme, ...themeObj } }));
        notify('Imported theme pack.', 'success');
      } else {
        if (!parsed.schemaVersion || !parsed.settings || !parsed.theme) {
          throw new Error('Invalid profile JSON file.');
        }
        replaceConfig(parsed as StudioConfig);
        notify(`Imported profile "${parsed.activeProfile ?? 'imported'}".`, 'success');
      }
    } catch (err) {
      notify(`Import failed: ${String(err)}`, 'error');
    }
  }, [notify, replaceConfig, updateConfig]);

  const setUpdatePreferences = useCallback(async (patch: Partial<UpdateSettings>) => {
    const merged: UpdateSettings = { ...DEFAULT_UPDATE_SETTINGS, ...(config.updates ?? {}), ...patch };
    const nextConfig: StudioConfig = { ...config, updates: merged };
    setConfig(nextConfig);
    if (savedJsonRef.current !== null && !dirty) {
      savedJsonRef.current = JSON.stringify(nextConfig);
    }
    try {
      await backend.saveConfig(nextConfig, nextConfig.shellInstallDir);
    } catch (err) {
      notify(`Could not save update preference: ${String(err)}`, 'warning');
    }
  }, [config, dirty, notify]);

  const checkForUpdates = useCallback(async (manual = false, channelOverride?: 'stable' | 'beta') => {
    const channel = channelOverride ?? updateSettings.channel;
    setUpdateState((prev) => ({ ...prev, checking: true, error: null }));
    try {
      const res = await backend.checkForUpdate(channel);
      setUpdateState((prev) => ({
        ...prev,
        checking: false,
        result: res,
        error: null,
        bannerDismissed: manual ? false : prev.bannerDismissed,
      }));
      // Persist lastCheckedAt quietly without flipping menu config dirty state
      setConfig((prev) => {
        const merged: UpdateSettings = {
          ...DEFAULT_UPDATE_SETTINGS,
          ...(prev.updates ?? {}),
          channel,
          lastCheckedAt: res.checkedAt,
        };
        const updated = { ...prev, updates: merged };
        if (savedJsonRef.current !== null && !dirty) {
          savedJsonRef.current = JSON.stringify(updated);
        }
        void backend.saveConfig(updated, updated.shellInstallDir).catch(() => {});
        return updated;
      });

      const isSkipped =
        !manual &&
        res.updateAvailable &&
        updateSettings.skippedVersion &&
        updateSettings.skippedVersion === res.latestVersion;

      if (manual) {
        if (res.updateAvailable) {
          notify(`Update v${res.latestVersion} is available!`, 'info');
        } else {
          notify(`You're up to date (v${res.currentVersion}).`, 'success');
        }
      } else if (res.updateAvailable && !isSkipped) {
        notify(`New release v${res.latestVersion} is ready to install.`, 'info');
      }
    } catch (err) {
      const msg = String(err);
      setUpdateState((prev) => ({ ...prev, checking: false, error: msg }));
      if (manual) {
        notify(`Update check failed: ${msg}`, 'error');
      }
    }
  }, [dirty, notify, updateSettings.channel, updateSettings.skippedVersion]);

  const installAvailableUpdate = useCallback(async () => {
    const res = updateState.result;
    if (!res || !res.assetUrl || !res.assetName) {
      notify('No compatible Windows installer found for this release.', 'error');
      return;
    }
    setUpdateState((prev) => ({
      ...prev,
      installing: true,
      error: null,
      bannerDismissed: false,
      progress: {
        stage: 'downloading',
        downloadedBytes: 0,
        totalBytes: res.assetSize ?? null,
        percent: 0,
        speedBps: 0,
        message: `Starting download of ${res.assetName}…`,
      },
    }));
    try {
      await backend.downloadAndInstallUpdate(
        res.assetUrl,
        res.assetName,
        res.expectedSha256,
        (event) => setUpdateState((prev) => ({ ...prev, progress: event })),
      );
      if (previewMode) {
        notify('Preview mode verified update flow cleanly.', 'success');
        setUpdateState((prev) => ({ ...prev, installing: false }));
      }
    } catch (err) {
      const msg = String(err);
      setUpdateState((prev) => ({
        ...prev,
        installing: false,
        error: msg,
        progress: prev.progress
          ? { ...prev.progress, stage: 'error', message: msg }
          : null,
      }));
      notify(`Update failed: ${msg}`, 'error');
    }
  }, [notify, previewMode, updateState.result]);

  const dismissUpdateBanner = useCallback(() => {
    setUpdateState((prev) => ({ ...prev, bannerDismissed: true }));
  }, []);

  const skipUpdateVersion = useCallback(async (version: string) => {
    await setUpdatePreferences({ skippedVersion: version });
    setUpdateState((prev) => ({ ...prev, bannerDismissed: true }));
    notify(`Skipped update v${version}. You can still install it anytime from Settings.`, 'info');
  }, [notify, setUpdatePreferences]);

  // Listen for streaming download/verify/install events from the Rust updater
  useEffect(() => {
    let unlisten: (() => void) | null = null;
    let active = true;
    void backend.onUpdateProgress((event) => {
      if (!active) return;
      setUpdateState((prev) => ({ ...prev, progress: event }));
    }).then((fn) => {
      if (active) unlisten = fn;
      else fn();
    });
    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  // Silent background auto-update check 2s after startup (throttled to every 6 hours)
  useEffect(() => {
    if (!ready || autoCheckedRef.current) return;
    if (!updateSettings.autoCheck) return;
    if (!isAutoCheckDue(updateSettings.lastCheckedAt)) return;
    autoCheckedRef.current = true;
    const timer = window.setTimeout(() => {
      void checkForUpdates(false);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [checkForUpdates, ready, updateSettings.autoCheck, updateSettings.lastCheckedAt]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        void applyNow();
      } else if (key === 'z' && !e.shiftKey && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        undo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
          e.preventDefault();
          redo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyNow, redo, undo]);

  const value = useMemo<StudioContextValue>(() => ({
    ready,
    config,
    activePage,
    setActivePage,
    updateConfig,
    replaceConfig,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    undo,
    redo,
    dirty,
    applying,
    compiled,
    existingFiles,
    systemStatus,
    backups,
    profiles,
    systemFonts,
    toasts,
    notify,
    dismissToast,
    refreshSystem: () => refreshSystem(),
    applyNow,
    createBackupNow,
    restoreBackupNow,
    switchProfile,
    createProfile,
    exportConfigJson,
    importConfigJson,
    uiTheme,
    setUiTheme,
    previewMode,
    updateSettings,
    updateState,
    setUpdatePreferences,
    checkForUpdates,
    installAvailableUpdate,
    dismissUpdateBanner,
    skipUpdateVersion,
  }), [
    ready, config, activePage, updateConfig, replaceConfig, past.length, future.length,
    undo, redo, dirty, applying, compiled, existingFiles, systemStatus, backups, profiles,
    systemFonts, toasts, notify, dismissToast, refreshSystem, applyNow, createBackupNow,
    restoreBackupNow, switchProfile, createProfile, exportConfigJson, importConfigJson,
    uiTheme, previewMode, updateSettings, updateState, setUpdatePreferences,
    checkForUpdates, installAvailableUpdate, dismissUpdateBanner, skipUpdateVersion,
  ]);

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}
