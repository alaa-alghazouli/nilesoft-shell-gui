import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  BackupEntry,
  CleanupRule,
  CompiledOutput,
  DiscoveredMenuItem,
  PageId,
  ProfileEntry,
  GuiConfig,
  SystemStatus,
  UpdateCheckResult,
  UpdateProgressEvent,
  UpdateSettings,
} from '../types/schema';
import { backend, isTauriRuntime } from '../lib/backend';
import { createCuratedCleanupRules, createDefaultConfig, uid } from '../lib/defaults';
import {
  deleteNodeById,
  findNodeById,
  findParentAndIndex,
  reorderInParent,
  updateNodeById,
} from '../lib/menuTree';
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
  installedBuild: null,
};

const MAX_HISTORY = 40;
const UI_THEME_STORAGE_KEY = 'nilesoft-shell-gui.ui-theme';

function isValidProfileShape(parsed: unknown): parsed is GuiConfig {
  if (!parsed || typeof parsed !== 'object') return false;
  const obj = parsed as Record<string, unknown>;
  return (
    typeof obj.schemaVersion === 'number' &&
    Boolean(obj.settings && typeof obj.settings === 'object') &&
    Boolean(obj.theme && typeof obj.theme === 'object') &&
    Boolean(obj.language && typeof obj.language === 'object') &&
    Array.isArray(obj.menus) &&
    Array.isArray(obj.cleanupRules) &&
    Array.isArray(obj.variables) &&
    Array.isArray(obj.assets) &&
    Array.isArray(obj.externalModules)
  );
}

function isEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if ((el as HTMLElement).isContentEditable) return true;
  if (el.closest?.('.cm-editor, [contenteditable="true"]')) return true;
  return false;
}

interface ToastContextValue {
  toasts: ToastItem[];
  notify: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
}

interface UpdateContextValue {
  updateSettings: UpdateSettings;
  updateState: UpdateState;
  setUpdatePreferences: (patch: Partial<UpdateSettings>) => Promise<void>;
  checkForUpdates: (manual?: boolean, channelOverride?: 'stable' | 'beta') => Promise<void>;
  installAvailableUpdate: () => Promise<void>;
  dismissUpdateBanner: () => void;
  skipUpdateVersion: (version: string) => Promise<void>;
}

export interface ExplorerRestartState {
  reason: string;
  modalOpen: boolean;
}

export interface CleanupFocusTarget {
  id?: string;
  label: string;
  clsid?: string | null;
  source: 'windows' | 'app';
}

export interface QuickCleanupTarget {
  id?: string;
  label: string;
  clsid?: string | null;
  source: 'windows' | 'app';
}

export type QuickCleanupAction =
  | { type: 'remove' }
  | { type: 'hidden' }
  | { type: 'move'; moveTo?: string }
  | { type: 'position'; position: string }
  | { type: 'rename'; rename: string }
  | { type: 'keep' };

interface GuiContextValue extends ToastContextValue, UpdateContextValue {
  ready: boolean;
  config: GuiConfig;
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  updateConfig: (updater: (prev: GuiConfig) => GuiConfig, recordHistory?: boolean) => void;
  replaceConfig: (next: GuiConfig, recordHistory?: boolean) => void;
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
  discoveredItems: DiscoveredMenuItem[];
  discoveringItems: boolean;
  previewContext: string;
  setPreviewContext: (ctx: string) => void;
  previewHoldShift: boolean;
  setPreviewHoldShift: (v: boolean) => void;
  refreshDiscoveredItems: () => Promise<void>;
  quickCleanupDiscovered: (item: DiscoveredMenuItem, action: 'remove' | 'hidden' | 'move') => void;
  quickCleanupTarget: (target: QuickCleanupTarget, action: QuickCleanupAction) => void;
  focusedMenuNodeId: string | null;
  navigateToMenuNode: (nodeId: string) => void;
  clearFocusedMenuNode: () => void;
  focusedCleanupTarget: CleanupFocusTarget | null;
  navigateToCleanupItem: (target: CleanupFocusTarget) => void;
  clearFocusedCleanupTarget: () => void;
  reorderCustomNode: (activeId: string, overId: string) => boolean;
  moveCustomNode: (nodeId: string, direction: -1 | 1) => boolean;
  duplicateCustomNode: (nodeId: string) => string | null;
  deleteCustomNode: (nodeId: string) => void;
  updateCustomNode: (nodeId: string, updater: (node: GuiConfig['menus'][number]) => GuiConfig['menus'][number]) => void;
  refreshSystem: (dirOverride?: string | null, profileName?: string) => Promise<SystemStatus | null>;
  explorerRestart: ExplorerRestartState | null;
  restartingExplorer: boolean;
  requireExplorerRestart: (reason: string, openModal?: boolean) => void;
  dismissExplorerRestartModal: () => void;
  dismissExplorerRestart: () => void;
  restartExplorerNow: () => Promise<void>;
  restoreDefaultOpen: boolean;
  restoringDefault: boolean;
  openRestoreDefaultDialog: () => void;
  closeRestoreDefaultDialog: () => void;
  restoreWindowsDefault: (resetAppConfig: boolean) => Promise<void>;
  applyNow: () => Promise<void>;
  createBackupNow: (label: string) => Promise<void>;
  restoreBackupNow: (backupId: string) => Promise<void>;
  switchProfile: (profileId: string) => Promise<void>;
  createProfile: (name: string) => Promise<void>;
  deleteProfile: (profileId: string) => Promise<void>;
  exportConfigJson: (kind: 'full' | 'theme') => void;
  importConfigJson: (raw: string, kind: 'full' | 'theme') => void;
  uiTheme: UiThemeId;
  setUiTheme: (t: UiThemeId) => void;
  previewMode: boolean;
}

const ToastContext = createContext<ToastContextValue | null>(null);
const UpdateContext = createContext<UpdateContextValue | null>(null);
const GuiContext = createContext<GuiContextValue | null>(null);

export function GuiProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<GuiConfig>(() => createDefaultConfig());
  const [past, setPast] = useState<GuiConfig[]>([]);
  const [future, setFuture] = useState<GuiConfig[]>([]);
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [dirty, setDirty] = useState(false);
  const [applying, setApplying] = useState(false);
  const [compiled, setCompiled] = useState<CompiledOutput>(() => compileConfigTs(createDefaultConfig()));
  const [existingFiles, setExistingFiles] = useState<Record<string, string>>({});
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [explorerRestart, setExplorerRestart] = useState<ExplorerRestartState | null>(null);
  const [restartingExplorer, setRestartingExplorer] = useState(false);
  const [restoreDefaultOpen, setRestoreDefaultOpen] = useState(false);
  const [restoringDefault, setRestoringDefault] = useState(false);
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [profiles, setProfiles] = useState<ProfileEntry[]>([]);
  const [systemFonts, setSystemFonts] = useState<string[]>(['Segoe UI', 'Consolas', 'Inter']);
  const [discoveredItems, setDiscoveredItems] = useState<DiscoveredMenuItem[]>([]);
  const [discoveringItems, setDiscoveringItems] = useState(false);
  const [previewContext, setPreviewContext] = useState<string>('file');
  const [previewHoldShift, setPreviewHoldShift] = useState(false);
  const [focusedMenuNodeId, setFocusedMenuNodeId] = useState<string | null>(null);
  const [focusedCleanupTarget, setFocusedCleanupTarget] = useState<CleanupFocusTarget | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [uiTheme, setUiTheme] = useState<UiThemeId>(() => {
    try {
      const s = localStorage.getItem(UI_THEME_STORAGE_KEY);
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

  // Refs keep history/dirty/save operations pure outside React state updaters (StrictMode-safe).
  const configRef = useRef<GuiConfig>(config);
  const pastRef = useRef<GuiConfig[]>(past);
  const futureRef = useRef<GuiConfig[]>(future);
  const dirtyRef = useRef<boolean>(dirty);
  const savedJsonRef = useRef<string | null>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const compileTimer = useRef<number | null>(null);
  const autoCheckedRef = useRef(false);
  const previewMode = !isTauriRuntime();

  configRef.current = config;
  pastRef.current = past;
  futureRef.current = future;
  dirtyRef.current = dirty;

  const updateSettings = useMemo<UpdateSettings>(
    () => ({ ...DEFAULT_UPDATE_SETTINGS, ...(config.updates ?? {}) }),
    [config.updates],
  );

  const enqueueConfigSave = useCallback((cfg: GuiConfig) => {
    saveQueueRef.current = saveQueueRef.current
      .then(() => backend.saveConfig(cfg, cfg.shellInstallDir))
      .catch(() => {
        // callers handle user-visible errors where needed
      });
    return saveQueueRef.current;
  }, []);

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
      localStorage.setItem(UI_THEME_STORAGE_KEY, uiTheme);
    } catch {
      // ignore
    }
  }, [uiTheme]);

  // Warn before closing tab/window with unsaved edits
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const refreshDiscoveredItems = useCallback(async () => {
    setDiscoveringItems(true);
    try {
      const items = await backend.discoverShellMenuItems();
      setDiscoveredItems(items);
    } catch {
      // non-fatal on non-Windows hosts
    } finally {
      setDiscoveringItems(false);
    }
  }, []);

  const refreshSystem = useCallback(async (dirOverride?: string | null, profileName?: string): Promise<SystemStatus | null> => {
    const targetDir = dirOverride !== undefined ? dirOverride : configRef.current.shellInstallDir;
    const targetProfile = profileName ?? configRef.current.activeProfile;
    try {
      const [status, bks, profs, fonts, disc] = await Promise.all([
        backend.getSystemStatus(targetDir),
        backend.listBackups(targetDir),
        backend.listProfiles(targetProfile, targetDir),
        backend.listSystemFonts(),
        backend.discoverShellMenuItems().catch(() => [] as DiscoveredMenuItem[]),
      ]);
      setSystemStatus(status);
      setBackups(bks);
      setProfiles(profs);
      setSystemFonts(fonts);
      setDiscoveredItems(disc);
      return status;
    } catch (err) {
      notify(String(err), 'warning');
      return null;
    }
  }, [notify]);

  const requireExplorerRestart = useCallback((reason: string, openModal = true) => {
    setExplorerRestart({ reason, modalOpen: openModal });
  }, []);

  const dismissExplorerRestartModal = useCallback(() => {
    setExplorerRestart((prev) => (prev ? { ...prev, modalOpen: false } : null));
  }, []);

  const dismissExplorerRestart = useCallback(() => {
    setExplorerRestart(null);
  }, []);

  const restartExplorerNow = useCallback(async () => {
    setRestartingExplorer(true);
    try {
      let res = await backend.runShellCli(['-restart', '-silent'], false, configRef.current.shellInstallDir);
      // If unelevated restart failed (e.g. an Explorer process is elevated), retry elevated with real HWND.
      if (!res.success && !systemStatus?.isElevated) {
        res = await backend.runShellCli(['-restart', '-silent'], true, configRef.current.shellInstallDir);
      }
      if (res.success) {
        setExplorerRestart(null);
        await refreshSystem();
        notify('Windows Explorer restarted — your changes are now active.', 'success');
      } else {
        notify(res.stderr || res.stdout || 'Failed to restart Windows Explorer.', 'error');
      }
    } catch (err) {
      notify(`Failed to restart Explorer: ${String(err)}`, 'error');
    } finally {
      setRestartingExplorer(false);
    }
  }, [notify, refreshSystem, systemStatus?.isElevated]);

  const openRestoreDefaultDialog = useCallback(() => {
    setRestoreDefaultOpen(true);
  }, []);

  const closeRestoreDefaultDialog = useCallback(() => {
    setRestoreDefaultOpen(false);
  }, []);

  const restoreWindowsDefault = useCallback(async (resetAppConfig: boolean) => {
    const current = configRef.current;
    const dir = current.shellInstallDir;
    setRestoringDefault(true);
    try {
      // Save a backup snapshot before touching anything (ignore if directory is empty).
      try {
        await backend.createBackup('before-restore-default', dir);
      } catch {
        // non-fatal
      }

      const res = await backend.runShellCli(['-unregister', '-treat-off', '-silent'], true, dir);
      const after = await refreshSystem(dir);

      if (resetAppConfig) {
        const clean = createDefaultConfig();
        clean.shellInstallDir = current.shellInstallDir;
        clean.developerMode = current.developerMode;
        clean.updates = current.updates;
        clean.onboardingCompleted = true;
        await backend.applyConfig(clean, dir);
        configRef.current = clean;
        setConfig(clean);
        pastRef.current = [];
        futureRef.current = [];
        setPast([]);
        setFuture([]);
        savedJsonRef.current = JSON.stringify(clean);
        dirtyRef.current = false;
        setDirty(false);
        const out = await backend.compilePreview(clean);
        setCompiled(out);
        setExistingFiles(await backend.readExistingFiles(Object.keys(out.files), dir));
        setBackups(await backend.listBackups(dir));
      }

      const stillActive = after
        ? after.com.contextMenu || after.com.folderExtensions || after.com.win11ClassicOverride
        : !res.success;

      if (!res.success || stillActive) {
        const remaining: string[] = [];
        if (after?.com.contextMenu) remaining.push('Right-Click Menu');
        if (after?.com.folderExtensions) remaining.push('Drive Support');
        if (after?.com.win11ClassicOverride) remaining.push('Win11 Full Menu override');
        const detail = !res.success && res.stderr
          ? res.stderr
          : remaining.length
            ? `Still active: ${remaining.join(', ')}. Restart Windows Explorer or retry.`
            : (res.stdout || 'Administrator permission was declined or failed.');
        notify(`Could not fully restore Windows defaults. ${detail}`, 'error');
        return;
      }

      setRestoreDefaultOpen(false);
      notify('Windows default context menu restored.', 'success');
      requireExplorerRestart('Windows default context menu has been restored.');
    } catch (err) {
      notify(`Restore failed: ${String(err)}`, 'error');
    } finally {
      setRestoringDefault(false);
    }
  }, [notify, refreshSystem, requireExplorerRestart]);

  // Initial load
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const rawLoaded = await backend.loadConfig();
        const loaded: GuiConfig = rawLoaded.cleanupRules.some((r) => r.curated)
          ? rawLoaded
          : { ...rawLoaded, cleanupRules: [...createCuratedCleanupRules(), ...rawLoaded.cleanupRules] };
        if (!mounted) return;
        configRef.current = loaded;
        setConfig(loaded);
        savedJsonRef.current = JSON.stringify(loaded);
        dirtyRef.current = false;
        setDirty(false);
        const out = await backend.compilePreview(loaded);
        if (!mounted) return;
        setCompiled(out);
        const existing = await backend.readExistingFiles(Object.keys(out.files), loaded.shellInstallDir);
        if (!mounted) return;
        setExistingFiles(existing);
        const [status, bks, profs, fonts, disc] = await Promise.all([
          backend.getSystemStatus(loaded.shellInstallDir),
          backend.listBackups(loaded.shellInstallDir),
          backend.listProfiles(loaded.activeProfile, loaded.shellInstallDir),
          backend.listSystemFonts(),
          backend.discoverShellMenuItems().catch(() => [] as DiscoveredMenuItem[]),
        ]);
        if (!mounted) return;
        let resolvedStatus = status;
        if (isTauriRuntime() && status.isWindows && !status.com.win11ClassicOverride) {
          try {
            const changed = await backend.ensureWin11FullMenu();
            if (changed) {
              resolvedStatus = await backend.getSystemStatus(loaded.shellInstallDir);
              if (mounted) {
                setExplorerRestart({
                  reason: 'Windows 11 full menu was enabled automatically in the background.',
                  modalOpen: false,
                });
              }
            }
          } catch {
            // non-fatal; will retry on Turn On Shell
          }
        }
        if (!mounted) return;
        setSystemStatus(resolvedStatus);
        setBackups(bks);
        setProfiles(profs);
        setSystemFonts(fonts);
        setDiscoveredItems(disc);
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

  const computeDirty = (next: GuiConfig) =>
    savedJsonRef.current === null ? true : JSON.stringify(next) !== savedJsonRef.current;

  const updateConfig = useCallback((updater: (prev: GuiConfig) => GuiConfig, recordHistory = true) => {
    const prev = configRef.current;
    const next = updater(prev);
    if (next === prev) return;
    configRef.current = next;
    setConfig(next);
    if (recordHistory) {
      const nextPast = [...pastRef.current.slice(-(MAX_HISTORY - 1)), prev];
      pastRef.current = nextPast;
      futureRef.current = [];
      setPast(nextPast);
      setFuture([]);
    }
    const nextDirty = computeDirty(next);
    dirtyRef.current = nextDirty;
    setDirty(nextDirty);
  }, []);

  const replaceConfig = useCallback((next: GuiConfig, recordHistory = true) => {
    const prev = configRef.current;
    configRef.current = next;
    setConfig(next);
    if (recordHistory) {
      const nextPast = [...pastRef.current.slice(-(MAX_HISTORY - 1)), prev];
      pastRef.current = nextPast;
      futureRef.current = [];
      setPast(nextPast);
      setFuture([]);
    }
    const nextDirty = computeDirty(next);
    dirtyRef.current = nextDirty;
    setDirty(nextDirty);
  }, []);

  const navigateToMenuNode = useCallback((nodeId: string) => {
    setFocusedMenuNodeId(nodeId);
    setActivePage('menus');
  }, []);

  const clearFocusedMenuNode = useCallback(() => {
    setFocusedMenuNodeId(null);
  }, []);

  const navigateToCleanupItem = useCallback((target: CleanupFocusTarget) => {
    setFocusedCleanupTarget(target);
    setActivePage('cleanup');
  }, []);

  const clearFocusedCleanupTarget = useCallback(() => {
    setFocusedCleanupTarget(null);
  }, []);

  const reorderCustomNode = useCallback((activeId: string, overId: string): boolean => {
    const menus = configRef.current.menus;
    const fromLoc = findParentAndIndex(menus, activeId);
    const toLoc = findParentAndIndex(menus, overId);
    if (!fromLoc || !toLoc || fromLoc.parentId !== toLoc.parentId || fromLoc.index === toLoc.index) {
      return false;
    }
    updateConfig((prev) => ({
      ...prev,
      menus: reorderInParent(prev.menus, fromLoc.parentId, fromLoc.index, toLoc.index),
    }));
    return true;
  }, [updateConfig]);

  const moveCustomNode = useCallback((nodeId: string, direction: -1 | 1): boolean => {
    const loc = findParentAndIndex(configRef.current.menus, nodeId);
    if (!loc) return false;
    const to = loc.index + direction;
    if (to < 0 || to >= loc.siblings.length) return false;
    updateConfig((prev) => ({
      ...prev,
      menus: reorderInParent(prev.menus, loc.parentId, loc.index, to),
    }));
    return true;
  }, [updateConfig]);

  const duplicateCustomNode = useCallback((nodeId: string): string | null => {
    const menus = configRef.current.menus;
    const node = findNodeById(menus, nodeId);
    const loc = findParentAndIndex(menus, nodeId);
    if (!node || !loc) return null;
    const clone = structuredClone(node);
    const reId = (n: typeof node): typeof node => {
      const base = { ...n, id: uid(n.kind) };
      if (base.kind === 'menu') {
        delete base.starterPack;
        base.children = base.children.map(reId);
      } else if (base.kind === 'loop') {
        base.children = base.children.map(reId);
      }
      return base;
    };
    const nextNode = reId(clone);
    updateConfig((prev) => {
      const clonedList = structuredClone(prev.menus);
      if (loc.parentId === null) {
        clonedList.splice(loc.index + 1, 0, nextNode);
        return { ...prev, menus: clonedList };
      }
      const parent = findNodeById(clonedList, loc.parentId);
      if (parent && (parent.kind === 'menu' || parent.kind === 'loop')) {
        parent.children.splice(loc.index + 1, 0, nextNode);
        return { ...prev, menus: clonedList };
      }
      return { ...prev, menus: [...clonedList, nextNode] };
    });
    notify('Duplicated menu item.', 'info');
    return nextNode.id;
  }, [notify, updateConfig]);

  const deleteCustomNode = useCallback((nodeId: string) => {
    const target = findNodeById(configRef.current.menus, nodeId);
    if (!target) return;
    if (
      (target.kind === 'menu' || target.kind === 'loop') &&
      target.children.length > 0 &&
      !window.confirm(`Delete "${target.kind === 'menu' ? target.title || 'Submenu' : 'Loop'}" and its ${target.children.length} nested item(s)?`)
    ) {
      return;
    }
    updateConfig((prev) => ({ ...prev, menus: deleteNodeById(prev.menus, nodeId) }));
    notify(`Deleted "${target.kind === 'separator' ? 'Separator' : target.kind === 'loop' ? target.loopKind : target.title || 'Untitled'}".`, 'info');
  }, [notify, updateConfig]);

  const updateCustomNode = useCallback((nodeId: string, updater: (node: GuiConfig['menus'][number]) => GuiConfig['menus'][number]) => {
    updateConfig((prev) => ({ ...prev, menus: updateNodeById(prev.menus, nodeId, updater) }));
  }, [updateConfig]);

  const quickCleanupTarget = useCallback((target: QuickCleanupTarget, action: QuickCleanupAction) => {
    const clsidUpper = target.clsid?.trim().toUpperCase() || null;
    const labelLower = target.label.trim().toLowerCase();
    const targetId = target.id?.trim() || null;
    const isBuiltinId = Boolean(targetId && (targetId.startsWith('id.') || targetId.startsWith('sys.')));

    let rulePatch: Partial<CleanupRule>;
    let actionLabel: string;
    switch (action.type) {
      case 'remove':
        rulePatch = { visibility: 'remove', moveTo: null };
        actionLabel = 'Removed';
        break;
      case 'hidden':
        rulePatch = { visibility: 'hidden', moveTo: null };
        actionLabel = 'Hidden (Shift-only)';
        break;
      case 'move': {
        const dest = action.moveTo?.trim() || 'More options';
        rulePatch = { visibility: 'keep', moveTo: dest };
        actionLabel = `Moved to "${dest}"`;
        break;
      }
      case 'position':
        rulePatch = { position: action.position };
        actionLabel = `Set position to "${action.position}"`;
        break;
      case 'rename':
        rulePatch = { rename: action.rename.trim() || null };
        actionLabel = action.rename.trim() ? `Renamed to "${action.rename.trim()}"` : 'Cleared rename';
        break;
      case 'keep':
        rulePatch = { visibility: 'keep', moveTo: null, rename: null, position: null };
        actionLabel = 'Restored default';
        break;
    }

    updateConfig((prev) => {
      const existingIdx = prev.cleanupRules.findIndex((r) => {
        if (isBuiltinId && targetId && r.targetIds.includes(targetId)) return true;
        if (clsidUpper && r.clsid?.trim().toUpperCase() === clsidUpper) return true;
        if (!isBuiltinId && !clsidUpper && r.findText?.trim().toLowerCase() === labelLower) return true;
        return false;
      });

      const nextRules = [...prev.cleanupRules];
      if (existingIdx >= 0) {
        nextRules[existingIdx] = {
          ...nextRules[existingIdx],
          enabled: action.type !== 'keep',
          ...rulePatch,
        };
      } else {
        const prefix =
          action.type === 'remove'
            ? 'Remove'
            : action.type === 'hidden'
            ? 'Hide'
            : action.type === 'move'
            ? 'Move'
            : action.type === 'rename'
            ? 'Rename'
            : 'Adjust';
        nextRules.push({
          id: uid('modify'),
          enabled: action.type !== 'keep',
          label: `${prefix} ${target.label}`,
          curated: false,
          targetIds: isBuiltinId && targetId ? [targetId] : [],
          findText: isBuiltinId || clsidUpper ? null : target.label,
          findMode: isBuiltinId || clsidUpper ? null : 'contains',
          clsid: clsidUpper ? target.clsid!.trim() : null,
          types: [],
          visibility: action.type === 'remove' ? 'remove' : action.type === 'hidden' ? 'hidden' : 'keep',
          moveTo: action.type === 'move' ? action.moveTo?.trim() || 'More options' : null,
          position: action.type === 'position' ? action.position : null,
          rename: action.type === 'rename' ? action.rename.trim() || null : null,
        });
      }

      return {
        ...prev,
        settings: {
          ...prev.settings,
          modify: {
            ...prev.settings.modify,
            enabled: true,
            visibility: true,
            parent: action.type === 'move' ? true : prev.settings.modify.parent,
            position: action.type === 'position' ? true : prev.settings.modify.position,
            title: action.type === 'rename' ? true : prev.settings.modify.title,
          },
        },
        cleanupRules: nextRules,
      };
    });

    notify(`${actionLabel}: "${target.label}". Click Save & Apply to update Windows.`, 'success');
  }, [notify, updateConfig]);

  const quickCleanupDiscovered = useCallback((item: DiscoveredMenuItem, action: 'remove' | 'hidden' | 'move') => {
    quickCleanupTarget(
      { id: item.id, label: item.label, clsid: item.clsid ?? null, source: 'app' },
      action === 'move' ? { type: 'move', moveTo: 'More options' } : { type: action },
    );
  }, [quickCleanupTarget]);

  const undo = useCallback(() => {
    const curPast = pastRef.current;
    if (curPast.length === 0) return;
    const previous = curPast[curPast.length - 1];
    const current = configRef.current;
    const nextPast = curPast.slice(0, -1);
    const nextFuture = [current, ...futureRef.current.slice(0, MAX_HISTORY - 1)];
    pastRef.current = nextPast;
    futureRef.current = nextFuture;
    configRef.current = previous;
    setPast(nextPast);
    setFuture(nextFuture);
    setConfig(previous);
    const nextDirty = computeDirty(previous);
    dirtyRef.current = nextDirty;
    setDirty(nextDirty);
  }, []);

  const redo = useCallback(() => {
    const curFuture = futureRef.current;
    if (curFuture.length === 0) return;
    const next = curFuture[0];
    const current = configRef.current;
    const nextPast = [...pastRef.current.slice(-(MAX_HISTORY - 1)), current];
    const nextFuture = curFuture.slice(1);
    pastRef.current = nextPast;
    futureRef.current = nextFuture;
    configRef.current = next;
    setPast(nextPast);
    setFuture(nextFuture);
    setConfig(next);
    const nextDirty = computeDirty(next);
    dirtyRef.current = nextDirty;
    setDirty(nextDirty);
  }, []);

  const applyNow = useCallback(async () => {
    const snapshot = configRef.current;
    setApplying(true);
    try {
      const res = await backend.applyConfig(snapshot, snapshot.shellInstallDir);
      savedJsonRef.current = JSON.stringify(snapshot);
      dirtyRef.current = false;
      setDirty(false);
      const out = await backend.compilePreview(snapshot);
      setCompiled(out);
      setExistingFiles(await backend.readExistingFiles(Object.keys(out.files), snapshot.shellInstallDir));
      setBackups(await backend.listBackups(snapshot.shellInstallDir));
      setProfiles(await backend.listProfiles(snapshot.activeProfile, snapshot.shellInstallDir));
      const warnSuffix = res.warnings.length
        ? ` — ${res.warnings[0]}${res.warnings.length > 1 ? ` (+${res.warnings.length - 1} more)` : ''}`
        : '';
      const shouldAutoRestart = Boolean(systemStatus?.com.contextMenu) && snapshot.autoRestartExplorer !== false;
      if (shouldAutoRestart) {
        setRestartingExplorer(true);
        try {
          let restartRes = await backend.runShellCli(['-restart', '-silent'], false, snapshot.shellInstallDir);
          if (!restartRes.success && !systemStatus?.isElevated) {
            restartRes = await backend.runShellCli(['-restart', '-silent'], true, snapshot.shellInstallDir);
          }
          if (restartRes.success) {
            setExplorerRestart(null);
            await refreshSystem(snapshot.shellInstallDir, snapshot.activeProfile);
            notify(
              `Saved & applied! Explorer restarted so your changes are live${warnSuffix}`,
              res.warnings.length ? 'warning' : 'success',
            );
          } else {
            requireExplorerRestart('Saved changes need an Explorer restart to fully take effect.', false);
            notify(
              `Saved! Auto-restart Explorer failed — click "Restart Explorer Now" in the banner${warnSuffix}`,
              'warning',
            );
          }
        } catch {
          requireExplorerRestart('Saved changes need an Explorer restart to fully take effect.', false);
          notify(
            `Saved! Restart Explorer from the banner to apply cached theme/menu changes${warnSuffix}`,
            'warning',
          );
        } finally {
          setRestartingExplorer(false);
        }
      } else if (systemStatus?.com.contextMenu) {
        requireExplorerRestart('Changes were saved. Restart Explorer to refresh cached themes or menu items.', false);
        notify(`Saved! Restart Explorer or hold Ctrl + Right-click to see updates${warnSuffix}`, res.warnings.length ? 'warning' : 'success');
      } else {
        notify(`Saved! Turn On Shell on the Home page when you're ready to activate your menu${warnSuffix}`, res.warnings.length ? 'warning' : 'info');
      }
    } catch (err) {
      notify(`Apply failed: ${String(err)}`, 'error');
    } finally {
      setApplying(false);
    }
  }, [notify, refreshSystem, requireExplorerRestart, systemStatus?.com.contextMenu, systemStatus?.isElevated]);

  const createBackupNow = useCallback(async (label: string) => {
    const dir = configRef.current.shellInstallDir;
    try {
      const bk = await backend.createBackup(label, dir);
      setBackups(await backend.listBackups(dir));
      notify(`Created backup snapshot "${bk.label}".`, 'success');
    } catch (err) {
      notify(`Backup failed: ${String(err)}`, 'error');
    }
  }, [notify]);

  const restoreBackupNow = useCallback(async (backupId: string) => {
    const dir = configRef.current.shellInstallDir;
    try {
      const restored = await backend.restoreBackup(backupId, dir);
      const reloaded = await backend.loadConfig(dir);
      configRef.current = reloaded;
      setConfig(reloaded);
      savedJsonRef.current = JSON.stringify(reloaded);
      pastRef.current = [];
      futureRef.current = [];
      setPast([]);
      setFuture([]);
      dirtyRef.current = false;
      setDirty(false);
      const out = await backend.compilePreview(reloaded);
      setCompiled(out);
      const existing = await backend.readExistingFiles(Object.keys(out.files), dir);
      setExistingFiles(existing);
      notify(`Restored ${restored.join(', ')} from backup ${backupId}.`, 'success');
    } catch (err) {
      notify(`Restore failed: ${String(err)}`, 'error');
    }
  }, [notify]);

  const switchProfile = useCallback(async (profileId: string) => {
    const current = configRef.current;
    try {
      await enqueueConfigSave(current);
      const loaded = await backend.loadProfile(profileId, current.shellInstallDir);
      if (!loaded && profileId !== current.activeProfile) {
        notify(`Profile "${profileId}" could not be loaded.`, 'warning');
        return;
      }
      const next = loaded ? { ...loaded, activeProfile: profileId } : { ...current, activeProfile: profileId };
      configRef.current = next;
      setConfig(next);
      pastRef.current = [];
      futureRef.current = [];
      setPast([]);
      setFuture([]);
      await enqueueConfigSave(next);
      setProfiles(await backend.listProfiles(profileId, next.shellInstallDir));
      savedJsonRef.current = JSON.stringify(next);
      dirtyRef.current = false;
      setDirty(false);
      notify(`Switched to profile "${profileId}".`, 'info');
    } catch (err) {
      notify(`Profile switch failed: ${String(err)}`, 'error');
    }
  }, [enqueueConfigSave, notify]);

  const createProfile = useCallback(async (rawName: string) => {
    const trimmed = rawName.trim();
    const id = trimmed.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'custom';
    const next = { ...configRef.current, activeProfile: id };
    try {
      await backend.saveConfig(next, next.shellInstallDir);
      configRef.current = next;
      setConfig(next);
      pastRef.current = [];
      futureRef.current = [];
      setPast([]);
      setFuture([]);
      savedJsonRef.current = JSON.stringify(next);
      dirtyRef.current = false;
      setDirty(false);
      setProfiles(await backend.listProfiles(id, next.shellInstallDir));
      notify(`Created profile "${trimmed || id}".`, 'success');
    } catch (err) {
      notify(`Failed to create profile: ${String(err)}`, 'error');
    }
  }, [notify]);

  const deleteProfile = useCallback(async (profileId: string) => {
    const current = configRef.current;
    try {
      await backend.deleteProfile(profileId, current.shellInstallDir);
      if (current.activeProfile === profileId) {
        await switchProfile('default');
      } else {
        setProfiles(await backend.listProfiles(current.activeProfile, current.shellInstallDir));
      }
      notify(`Deleted profile "${profileId}".`, 'info');
    } catch (err) {
      notify(`Delete profile failed: ${String(err)}`, 'error');
    }
  }, [notify, switchProfile]);

  const exportConfigJson = useCallback((kind: 'full' | 'theme') => {
    const current = configRef.current;
    const payload = kind === 'theme' ? { kind: 'nss-theme', schemaVersion: 1, theme: current.theme } : current;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = kind === 'theme' ? `${current.theme.presetId || 'custom'}.nss-theme.json` : `${current.activeProfile}.nss-profile.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${a.download}.`, 'success');
  }, [notify]);

  const importConfigJson = useCallback((raw: string, kind: 'full' | 'theme') => {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (kind === 'theme') {
        const obj = (parsed as { theme?: Record<string, unknown> })?.theme ?? (parsed as Record<string, unknown>);
        if (!obj || typeof obj !== 'object' || typeof obj.name !== 'string') {
          throw new Error('Invalid theme JSON file.');
        }
        updateConfig((prev) => ({ ...prev, theme: { ...prev.theme, ...obj } }));
        notify('Imported theme pack.', 'success');
      } else {
        if (!isValidProfileShape(parsed)) {
          throw new Error('Invalid profile JSON file (missing required config sections).');
        }
        replaceConfig(parsed);
        notify(`Imported profile "${parsed.activeProfile ?? 'imported'}".`, 'success');
      }
    } catch (err) {
      notify(`Import failed: ${String(err)}`, 'error');
    }
  }, [notify, replaceConfig, updateConfig]);

  const setUpdatePreferences = useCallback(async (patch: Partial<UpdateSettings>) => {
    const current = configRef.current;
    const merged: UpdateSettings = { ...DEFAULT_UPDATE_SETTINGS, ...(current.updates ?? {}), ...patch };
    const nextConfig: GuiConfig = { ...current, updates: merged };
    configRef.current = nextConfig;
    setConfig(nextConfig);
    if (savedJsonRef.current !== null && !dirtyRef.current) {
      savedJsonRef.current = JSON.stringify(nextConfig);
    }
    try {
      await enqueueConfigSave(nextConfig);
    } catch (err) {
      notify(`Could not save update preference: ${String(err)}`, 'warning');
    }
  }, [enqueueConfigSave, notify]);

  const checkForUpdates = useCallback(async (manual = false, channelOverride?: 'stable' | 'beta') => {
    const curUpdates = { ...DEFAULT_UPDATE_SETTINGS, ...(configRef.current.updates ?? {}) };
    const channel = channelOverride ?? curUpdates.channel;
    setUpdateState((prev) => ({ ...prev, checking: true, error: null }));
    try {
      const res = await backend.checkForUpdate(channel, curUpdates.installedBuild);
      setUpdateState((prev) => ({
        ...prev,
        checking: false,
        result: res,
        error: null,
        bannerDismissed: manual ? false : prev.bannerDismissed,
      }));
      // Persist lastCheckedAt quietly via serialized queue without flipping dirty state.
      const latestCfg = configRef.current;
      const merged: UpdateSettings = {
        ...DEFAULT_UPDATE_SETTINGS,
        ...(latestCfg.updates ?? {}),
        channel,
        lastCheckedAt: res.checkedAt,
      };
      const updated = { ...latestCfg, updates: merged };
      configRef.current = updated;
      setConfig(updated);
      if (savedJsonRef.current !== null && !dirtyRef.current) {
        savedJsonRef.current = JSON.stringify(updated);
      }
      void enqueueConfigSave(updated);

      const skippedVersion = latestCfg.updates?.skippedVersion;
      const isSkipped = !manual && res.updateAvailable && skippedVersion && skippedVersion === res.latestVersion;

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
  }, [enqueueConfigSave, notify]);

  const installAvailableUpdate = useCallback(async () => {
    const res = updateState.result;
    if (!res || !res.assetName) {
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
        res.channel,
        res.assetName,
        (event) => setUpdateState((prev) => ({ ...prev, progress: event })),
      );
      if (previewMode) {
        notify('Preview mode verified update flow cleanly.', 'success');
      }
      setUpdateState((prev) => ({ ...prev, installing: false }));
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

  // Global keyboard shortcuts (never hijack CodeMirror or text inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        void applyNow();
        return;
      }
      if (isEditableElement(document.activeElement)) return;
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyNow, redo, undo]);

  const toastValue = useMemo<ToastContextValue>(
    () => ({ toasts, notify, dismissToast }),
    [toasts, notify, dismissToast],
  );

  const updateValue = useMemo<UpdateContextValue>(
    () => ({
      updateSettings,
      updateState,
      setUpdatePreferences,
      checkForUpdates,
      installAvailableUpdate,
      dismissUpdateBanner,
      skipUpdateVersion,
    }),
    [
      updateSettings,
      updateState,
      setUpdatePreferences,
      checkForUpdates,
      installAvailableUpdate,
      dismissUpdateBanner,
      skipUpdateVersion,
    ],
  );

  const value = useMemo<GuiContextValue>(() => ({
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
    discoveredItems,
    discoveringItems,
    previewContext,
    setPreviewContext,
    previewHoldShift,
    setPreviewHoldShift,
    refreshDiscoveredItems,
    quickCleanupDiscovered,
    quickCleanupTarget,
    focusedMenuNodeId,
    navigateToMenuNode,
    clearFocusedMenuNode,
    focusedCleanupTarget,
    navigateToCleanupItem,
    clearFocusedCleanupTarget,
    reorderCustomNode,
    moveCustomNode,
    duplicateCustomNode,
    deleteCustomNode,
    updateCustomNode,
    refreshSystem,
    explorerRestart,
    restartingExplorer,
    requireExplorerRestart,
    dismissExplorerRestartModal,
    dismissExplorerRestart,
    restartExplorerNow,
    restoreDefaultOpen,
    restoringDefault,
    openRestoreDefaultDialog,
    closeRestoreDefaultDialog,
    restoreWindowsDefault,
    applyNow,
    createBackupNow,
    restoreBackupNow,
    switchProfile,
    createProfile,
    deleteProfile,
    exportConfigJson,
    importConfigJson,
    uiTheme,
    setUiTheme,
    previewMode,
    ...toastValue,
    ...updateValue,
  }), [
    ready, config, activePage, updateConfig, replaceConfig, past.length, future.length,
    undo, redo, dirty, applying, compiled, existingFiles, systemStatus, backups, profiles,
    systemFonts, discoveredItems, discoveringItems, previewContext, previewHoldShift, refreshDiscoveredItems, quickCleanupDiscovered, quickCleanupTarget,
    focusedMenuNodeId, navigateToMenuNode, clearFocusedMenuNode,
    focusedCleanupTarget, navigateToCleanupItem, clearFocusedCleanupTarget,
    reorderCustomNode, moveCustomNode, duplicateCustomNode, deleteCustomNode, updateCustomNode,
    refreshSystem, explorerRestart, restartingExplorer, requireExplorerRestart,
    dismissExplorerRestartModal, dismissExplorerRestart, restartExplorerNow, restoreDefaultOpen,
    restoringDefault, openRestoreDefaultDialog, closeRestoreDefaultDialog, restoreWindowsDefault,
    applyNow, createBackupNow, restoreBackupNow, switchProfile,
    createProfile, deleteProfile, exportConfigJson, importConfigJson, uiTheme, previewMode,
    toastValue, updateValue,
  ]);

  return (
    <ToastContext.Provider value={toastValue}>
      <UpdateContext.Provider value={updateValue}>
        <GuiContext.Provider value={value}>{children}</GuiContext.Provider>
      </UpdateContext.Provider>
    </ToastContext.Provider>
  );
}

export function useToasts(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToasts must be used inside GuiProvider');
  return ctx;
}

export function useUpdater(): UpdateContextValue {
  const ctx = useContext(UpdateContext);
  if (!ctx) throw new Error('useUpdater must be used inside GuiProvider');
  return ctx;
}

export function useGui(): GuiContextValue {
  const ctx = useContext(GuiContext);
  if (!ctx) throw new Error('useGui must be used inside GuiProvider');
  return ctx;
}
