import { Suspense, lazy, useState } from 'react';
import {
  ArrowUpCircle,
  CheckCircle2,
  Code2,
  Filter,
  Home,
  Image as ImageIcon,
  ListTree,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Redo2,
  RefreshCw,
  Save,
  Settings,
  Undo2,
  X,
} from 'lucide-react';
import { GuiProvider, useGui } from './state/store';
import { LiveMenuPreview } from './components/LiveMenuPreview';
import { Win11CompactMenuPreview } from './components/Win11CompactMenuPreview';
import { getWin11CompactMenu } from './lib/windowsMenus';
import { backend } from './lib/backend';
import { InfoHint } from './components/InfoHint';
import { ReleaseNotesDialog, UpdateBanner } from './components/UpdateUi';
import {
  ExplorerRestartBanner,
  ExplorerRestartDialog,
  RestoreDefaultDialog,
} from './components/ExplorerRestartModal';
import { languagesCatalog } from './lib/catalogs';
import { PREVIEW_CONTEXT_GROUPS, PREVIEW_CONTEXTS } from './lib/windowsMenus';
import type { PageId } from './types/schema';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const MenusPage = lazy(() => import('./pages/MenusPage').then((m) => ({ default: m.MenusPage })));
const CleanupPage = lazy(() => import('./pages/CleanupPage').then((m) => ({ default: m.CleanupPage })));
const ThemePage = lazy(() => import('./pages/ThemePage').then((m) => ({ default: m.ThemePage })));
const IconsPage = lazy(() => import('./pages/IconsPage').then((m) => ({ default: m.IconsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const DeveloperPage = lazy(() => import('./pages/DeveloperPage').then((m) => ({ default: m.DeveloperPage })));

function GuiShell() {
  const {
    ready,
    config,
    activePage,
    setActivePage,
    canUndo,
    canRedo,
    undo,
    redo,
    dirty,
    applying,
    restartingExplorer,
    applyNow,
    systemStatus,
    refreshSystem,
    requireExplorerRestart,
    notify,
    toasts,
    dismissToast,
    updateSettings,
    updateState,
    installAvailableUpdate,
    dismissUpdateBanner,
    skipUpdateVersion,
    discoveredItems,
    discoveringItems,
    refreshDiscoveredItems,
    quickCleanupDiscovered,
    quickCleanupTarget,
    navigateToCleanupItem,
    navigateToMenuNode,
    reorderCustomNode,
    moveCustomNode,
    updateCustomNode,
    duplicateCustomNode,
    deleteCustomNode,
    previewMode,
  } = useGui();

  const [previewContext, setPreviewContext] = useState<string>('file');
  const [previewMenuMode, setPreviewMenuMode] = useState<'auto' | 'compact' | 'full'>('auto');
  const [enablingFullMenu, setEnablingFullMenu] = useState(false);
  const [customOnlyPreview, setCustomOnlyPreview] = useState(false);
  const [showExtensionsPreview, setShowExtensionsPreview] = useState(false);
  const [holdShiftPreview, setHoldShiftPreview] = useState(false);
  const [multiSelectPreview, setMultiSelectPreview] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(true);
  const [releaseNotesOpen, setReleaseNotesOpen] = useState(false);

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>
        Loading Nilesoft Shell GUI…
      </div>
    );
  }

  const navItems: Array<{ id: PageId; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Home', icon: <Home size={15} aria-hidden="true" /> },
    { id: 'menus', label: 'Menus', icon: <ListTree size={15} aria-hidden="true" /> },
    { id: 'cleanup', label: 'Clean Up', icon: <Filter size={15} aria-hidden="true" /> },
    { id: 'theme', label: 'Appearance', icon: <Palette size={15} aria-hidden="true" /> },
    { id: 'icons', label: 'Icons', icon: <ImageIcon size={15} aria-hidden="true" /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={15} aria-hidden="true" /> },
    ...(config.developerMode
      ? [{ id: 'developer' as const, label: 'Developer', icon: <Code2 size={15} aria-hidden="true" /> }]
      : []),
  ];

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'menus':
        return <MenusPage />;
      case 'cleanup':
        return <CleanupPage />;
      case 'theme':
        return <ThemePage />;
      case 'icons':
        return <IconsPage />;
      case 'settings':
        return <SettingsPage />;
      case 'developer':
        return config.developerMode ? <DeveloperPage /> : <DashboardPage />;
    }
  };

  const selectedLang = languagesCatalog.find((l) => l.code === config.language.mode);
  const activeCleanupCount = config.cleanupRules.filter((r) => r.enabled).length;
  const discoveredHandlerCount = discoveredItems.filter((i) => i.source === 'handler').length;
  const win11FullMenuOn = Boolean(systemStatus?.com.win11ClassicOverride);
  const hasCompactContext = getWin11CompactMenu(previewContext).supportsShowMore;
  const showCompactPreview =
    hasCompactContext &&
    !customOnlyPreview &&
    (previewMenuMode === 'compact' || (previewMenuMode === 'auto' && !win11FullMenuOn));
  const blockedClsidCount = config.cleanupRules.filter(
    (r) => r.enabled && r.visibility === 'remove' && Boolean(r.clsid?.trim()),
  ).length;

  const enableWin11FullMenuFromPreview = async () => {
    setEnablingFullMenu(true);
    try {
      const res = await backend.runShellCli(['-treat-on', '-silent'], true, config.shellInstallDir);
      const after = await refreshSystem();
      if (!res.success || (after && !after.com.win11ClassicOverride)) {
        notify(res.stderr || res.stdout || 'Could not enable Win11 Full Menu. Approve the Administrator prompt and try again.', 'error');
        return;
      }
      setPreviewMenuMode('auto');
      requireExplorerRestart('Windows 11 full context menu has been turned On.');
    } catch (err) {
      notify(String(err), 'error');
    } finally {
      setEnablingFullMenu(false);
    }
  };
  const availableUpdate = updateState.result?.updateAvailable ? updateState.result : null;
  const isUpdateSkipped =
    availableUpdate != null && updateSettings.skippedVersion === availableUpdate.latestVersion;
  const showUpdateBanner =
    availableUpdate != null && (updateState.installing || (!updateState.bannerDismissed && !isUpdateSkipped));

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Compact Frosted-Glass Top Header with Primary Navigation */}
      <header className="gui-header flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-2 lg:flex-nowrap">
        {/* Brand */}
        <div className="flex shrink-0 items-center gap-2.5">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border"
            style={{
              background: 'linear-gradient(145deg, rgba(20, 220, 254, 0.18), rgba(20, 101, 255, 0.16))',
              borderColor: 'color-mix(in oklab, var(--accent) 36%, var(--border-color))',
              boxShadow: 'inset 0 1px 0 var(--glass-highlight), 0 4px 14px color-mix(in oklab, var(--accent) 20%, transparent)',
            }}
          >
            <img src="/favicon.png" alt="" width={20} height={20} aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold tracking-tight">
              <span>Shell GUI</span>
              {previewMode && (
                <span
                  className="rounded-full border px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wider"
                  style={{
                    color: 'var(--accent)',
                    borderColor: 'color-mix(in oklab, var(--accent) 40%, var(--border-color))',
                    background: 'var(--accent-soft)',
                  }}
                >
                  Preview
                </span>
              )}
            </div>
            <div className="hidden whitespace-nowrap text-[10px] sm:block" style={{ color: 'var(--text-muted)' }}>
              {config.activeProfile} · {config.developerMode ? 'Dev' : 'Simple'}
            </div>
          </div>
        </div>

        {/* Navigation tabs inside header */}
        <nav
          aria-label="Primary"
          className="order-3 flex w-full items-center gap-1 overflow-x-auto pb-0.5 lg:order-2 lg:w-auto lg:justify-center lg:overflow-visible lg:pb-0"
        >
          {navItems.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActivePage(item.id)}
                className="gui-top-nav-item"
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Save status + actions */}
        <div className="order-2 flex shrink-0 items-center gap-1.5 lg:order-3">
          {availableUpdate && !showUpdateBanner && (
            <button
              type="button"
              onClick={() => setActivePage('settings')}
              className="gui-pill whitespace-nowrap transition-opacity hover:opacity-85"
              style={{
                color: 'var(--accent)',
                borderColor: 'color-mix(in oklab, var(--accent) 42%, var(--border-color))',
                background: 'var(--accent-soft)',
              }}
              title={`Update v${availableUpdate.latestVersion} available — click to open Settings`}
            >
              <ArrowUpCircle size={12} aria-hidden="true" />
              <span className="hidden sm:inline">v{availableUpdate.latestVersion}</span>
            </button>
          )}
          {dirty ? (
            <span
              className="gui-pill hidden whitespace-nowrap sm:inline-flex"
              style={{
                color: 'var(--status-warn)',
                borderColor: 'color-mix(in oklab, var(--status-warn) 35%, var(--border-color))',
                background: 'color-mix(in oklab, var(--status-warn) 10%, transparent)',
              }}
            >
              ● Unsaved
            </span>
          ) : (
            <span
              className="gui-pill hidden whitespace-nowrap sm:inline-flex"
              style={{
                color: 'var(--status-ok)',
                borderColor: 'color-mix(in oklab, var(--status-ok) 35%, var(--border-color))',
                background: 'color-mix(in oklab, var(--status-ok) 10%, transparent)',
              }}
            >
              <CheckCircle2 size={12} aria-hidden="true" /> Saved
            </span>
          )}
          <button
            type="button"
            className="gui-btn p-1.5"
            onClick={() => setPreviewOpen((v) => !v)}
            aria-pressed={previewOpen}
            aria-label={previewOpen ? 'Hide live preview panel' : 'Show live preview panel'}
            title={previewOpen ? 'Hide live preview panel' : 'Show live preview panel'}
          >
            {previewOpen ? <PanelLeftClose size={14} /> : <PanelLeftOpen size={14} />}
          </button>
          <button type="button" className="gui-btn p-1.5" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)">
            <Undo2 size={14} />
          </button>
          <button type="button" className="gui-btn p-1.5" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">
            <Redo2 size={14} />
          </button>
          <button
            type="button"
            className="gui-btn gui-btn-primary whitespace-nowrap px-3 py-1.5 text-xs"
            disabled={applying || restartingExplorer}
            onClick={() => void applyNow()}
            title={
              config.autoRestartExplorer !== false
                ? 'Save, apply, and automatically restart Explorer (Ctrl+S)'
                : 'Compile and apply your changes (Ctrl+S)'
            }
          >
            <Save size={14} />
            <span>{restartingExplorer ? 'Restarting…' : applying ? 'Saving…' : 'Save & Apply'}</span>
          </button>
        </div>
      </header>

      {showUpdateBanner && availableUpdate && (
        <UpdateBanner
          result={availableUpdate}
          installing={updateState.installing}
          progress={updateState.progress}
          onInstall={() => void installAvailableUpdate()}
          onViewNotes={() => setReleaseNotesOpen(true)}
          onDismiss={dismissUpdateBanner}
        />
      )}

      <ExplorerRestartBanner />

      {/* Body: Collapsible Left Real-Time Preview Rail + Scrollable Right Workspace */}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {previewOpen && (
        <aside
          aria-label="Always-visible context menu preview"
          className="gui-preview-rail scroller flex shrink-0 flex-col gap-3 overflow-y-auto border-b p-4 md:w-[320px] md:border-r md:border-b-0 xl:w-[356px]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Windows Menu Preview
              </h2>
              <InfoHint label="About Windows Menu Preview">
                Interactive preview for every Windows right-click case. <strong>Drag</strong> custom items to reorder, <strong>right-click</strong> any row to edit, remove, hide, pin, or move it, and <strong>double-click</strong> any row to jump straight to it in Menus or Clean Up. Opaque COM shell extensions are hidden by default so the preview matches your actual Windows menu.
              </InfoHint>
            </div>
            {!previewMode && (
              <button
                type="button"
                className="rounded-md border p-1 opacity-75 transition-opacity hover:opacity-100"
                style={{ borderColor: 'var(--border-color)', color: 'var(--text-muted)' }}
                onClick={() => void refreshDiscoveredItems()}
                disabled={discoveringItems}
                aria-label="Rescan installed Windows menu items"
                title="Rescan installed Windows app menu items"
              >
                <RefreshCw size={11} className={discoveringItems ? 'animate-spin' : undefined} />
              </button>
            )}
          </div>
          <div className="space-y-2">
            <label className="block">
              <span className="sr-only">Preview context menu case</span>
              <select
                aria-label="Preview context menu case"
                value={previewContext}
                onChange={(e) => setPreviewContext(e.target.value)}
                className="gui-input w-full py-1.5 text-xs font-medium"
              >
                {PREVIEW_CONTEXT_GROUPS.map((grp) => (
                  <optgroup key={grp.id} label={grp.label}>
                    {PREVIEW_CONTEXTS.filter((c) => c.group === grp.id).map((ctx) => (
                      <option key={ctx.value} value={ctx.value}>
                        {ctx.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {hasCompactContext && !win11FullMenuOn && (
                  <button
                    type="button"
                    aria-pressed={showCompactPreview}
                    onClick={() => setPreviewMenuMode(showCompactPreview ? 'full' : 'compact')}
                    title="Switch between the Windows 11 compact glass menu and the editable full menu"
                    className="rounded-lg border px-2 py-0.5 text-[10px] font-medium transition-colors"
                    style={{
                      borderColor: showCompactPreview
                        ? 'color-mix(in oklab, var(--status-warn) 45%, var(--border-color))'
                        : 'color-mix(in oklab, var(--accent) 45%, var(--border-color))',
                      background: showCompactPreview
                        ? 'color-mix(in oklab, var(--status-warn) 12%, transparent)'
                        : 'var(--accent-soft)',
                      color: showCompactPreview ? 'var(--status-warn)' : 'var(--accent)',
                    }}
                  >
                    {showCompactPreview ? 'Win11 Compact' : 'Full Menu'}
                  </button>
                )}
                <button
                  type="button"
                  aria-pressed={customOnlyPreview}
                  onClick={() => {
                    setCustomOnlyPreview((v) => !v);
                    setPreviewMenuMode('full');
                  }}
                  className="rounded-lg border px-2 py-0.5 text-[10px] font-medium transition-colors"
                  style={{
                    borderColor: customOnlyPreview
                      ? 'color-mix(in oklab, var(--accent) 45%, var(--border-color))'
                      : 'var(--border-color)',
                    background: customOnlyPreview ? 'var(--accent-soft)' : 'var(--surface-input)',
                    color: customOnlyPreview ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  {customOnlyPreview ? 'Custom Only' : 'All Items'}
                </button>
                {!showCompactPreview && !customOnlyPreview && discoveredHandlerCount > 0 && (
                  <button
                    type="button"
                    aria-pressed={showExtensionsPreview}
                    onClick={() => setShowExtensionsPreview((v) => !v)}
                    title="Show or hide third-party COM shell extensions (disabled by default to match Windows)"
                    className="rounded-lg border px-2 py-0.5 text-[10px] font-medium transition-colors"
                    style={{
                      borderColor: showExtensionsPreview
                        ? 'color-mix(in oklab, var(--accent) 45%, var(--border-color))'
                        : 'var(--border-color)',
                      background: showExtensionsPreview ? 'var(--accent-soft)' : 'var(--surface-input)',
                      color: showExtensionsPreview ? 'var(--accent)' : 'var(--text-muted)',
                    }}
                  >
                    Extensions ({discoveredHandlerCount})
                  </button>
                )}
              </div>
              {!showCompactPreview && (
                <div className="flex items-center gap-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                    <input
                      type="checkbox"
                      checked={multiSelectPreview}
                      onChange={(e) => setMultiSelectPreview(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                    <span>Multi</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                    <input
                      type="checkbox"
                      checked={holdShiftPreview}
                      onChange={(e) => setHoldShiftPreview(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                    <span>Shift</span>
                  </label>
                </div>
              )}
            </div>
          </div>

          {showCompactPreview ? (
            <Win11CompactMenuPreview
              contextType={previewContext}
              darkMode={config.theme.dark}
              blockedClsidCount={blockedClsidCount}
              enablingFullMenu={enablingFullMenu}
              onShowMore={() => setPreviewMenuMode('full')}
              onEnableFullMenu={() => void enableWin11FullMenuFromPreview()}
            />
          ) : (
            <LiveMenuPreview
            theme={config.theme}
            tipSettings={config.settings.tip}
            sampleNodes={config.menus}
            cleanupRules={config.cleanupRules}
            discoveredItems={discoveredItems}
            includeAppExtensions={showExtensionsPreview}
            onQuickCleanup={quickCleanupDiscovered}
            onQuickCleanupTarget={quickCleanupTarget}
            onEditCleanupItem={navigateToCleanupItem}
            onEditCustomNode={navigateToMenuNode}
            onReorderCustomNode={reorderCustomNode}
            onMoveCustomNode={moveCustomNode}
            onUpdateCustomNode={updateCustomNode}
            onDuplicateCustomNode={duplicateCustomNode}
            onDeleteCustomNode={deleteCustomNode}
            newItemsEnabled={config.settings.newItems.enabled}
            newItemsImage={config.settings.newItems.image}
            modifyEnabled={config.settings.modify.enabled}
            modifyImage={config.settings.modify.image}
            modifyTitle={config.settings.modify.title}
            modifyVisibility={config.settings.modify.visibility}
            modifyParent={config.settings.modify.parent}
            priority={config.settings.priority}
            languageOverrides={config.language.overrides}
            contextType={previewContext}
            selectionMode={multiSelectPreview ? 'multiple' : 'single'}
            mode={customOnlyPreview ? 'mine' : 'windows'}
            holdShift={holdShiftPreview}
            stacked
            showTooltip
            delayMs={config.settings.showDelay}
            highlightLabel={
              <>
                Tip: <strong>{config.settings.tip.opacity}%</strong> · <strong>{config.settings.tip.time}s</strong>
              </>
            }
          />
          )}

          {/* Compact live configuration summary */}
          <div className="gui-subcard flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2 text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
            <span>Theme: <strong className="capitalize" style={{ color: 'var(--text-primary)' }}>{config.theme.name}</strong></span>
            <span>Rules: <strong style={{ color: 'var(--text-primary)' }}>{activeCleanupCount}</strong></span>
            <span>Delay: <strong style={{ color: 'var(--text-primary)' }}>{config.settings.showDelay}ms</strong></span>
            <span>{selectedLang ? selectedLang.name : 'Auto'}</span>
          </div>

          <p className="hidden text-[11px] leading-relaxed md:block" style={{ color: 'var(--text-muted)' }}>
            Right-click any row to edit, remove, hide, or move it. Drag custom items to reorder, or double-click to jump straight to its settings.
          </p>
        </aside>
        )}

        <main className="scroller min-h-0 min-w-0 flex-1 overflow-y-auto p-5 md:p-6">
          <Suspense
            fallback={
              <div className="flex h-48 items-center justify-center text-xs" style={{ color: 'var(--text-muted)' }}>
                Loading view…
              </div>
            }
          >
            {renderPage()}
          </Suspense>
        </main>
      </div>

      <ReleaseNotesDialog
        open={releaseNotesOpen}
        result={availableUpdate}
        installing={updateState.installing}
        progress={updateState.progress}
        onInstall={() => void installAvailableUpdate()}
        onSkip={() => {
          if (availableUpdate) void skipUpdateVersion(availableUpdate.latestVersion);
          setReleaseNotesOpen(false);
        }}
        onClose={() => setReleaseNotesOpen(false)}
      />

      <ExplorerRestartDialog />
      <RestoreDefaultDialog />

      {/* Live Region Toasts */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="gui-card pointer-events-auto flex items-start justify-between gap-2 p-3 text-xs"
            style={{
              borderColor:
                t.tone === 'error'
                  ? 'var(--status-err)'
                  : t.tone === 'warning'
                  ? 'var(--status-warn)'
                  : t.tone === 'success'
                  ? 'var(--status-ok)'
                  : 'var(--accent)',
            }}
          >
            <span>{t.message}</span>
            <button type="button" aria-label="Dismiss notification" className="opacity-65 hover:opacity-100" onClick={() => dismissToast(t.id)}>
              <X size={13} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function App() {
  return (
    <GuiProvider>
      <GuiShell />
    </GuiProvider>
  );
}

export default App;
