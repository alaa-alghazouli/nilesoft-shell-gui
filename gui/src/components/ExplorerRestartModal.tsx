import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw, RotateCcw, X } from 'lucide-react';
import { useGui } from '../state/store';

export function ExplorerRestartBanner() {
  const { explorerRestart, restartingExplorer, restartExplorerNow, dismissExplorerRestart } = useGui();

  if (!explorerRestart) return null;

  return (
    <div
      role="alert"
      className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5 text-xs"
      style={{
        borderColor: 'color-mix(in oklab, var(--status-warn) 45%, var(--border-color))',
        background: 'color-mix(in oklab, var(--status-warn) 12%, var(--surface-panel))',
      }}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <AlertTriangle size={15} className="shrink-0" style={{ color: 'var(--status-warn)' }} aria-hidden="true" />
        <div className="min-w-0">
          <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            Restart Windows Explorer required:
          </span>{' '}
          <span style={{ color: 'var(--text-muted)' }}>
            {explorerRestart.reason} Changes will not take effect until Explorer restarts.
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          className="gui-btn gui-btn-primary px-3 py-1 text-xs"
          disabled={restartingExplorer}
          onClick={() => void restartExplorerNow()}
        >
          {restartingExplorer ? (
            <Loader2 size={13} className="animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw size={13} aria-hidden="true" />
          )}
          <span>{restartingExplorer ? 'Restarting…' : 'Restart Explorer Now'}</span>
        </button>
        <button
          type="button"
          aria-label="Dismiss Explorer restart notice"
          className="rounded-md p-1 opacity-70 hover:opacity-100"
          onClick={dismissExplorerRestart}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function ExplorerRestartDialog() {
  const { explorerRestart, restartingExplorer, restartExplorerNow, dismissExplorerRestartModal } = useGui();

  const open = Boolean(explorerRestart?.modalOpen);

  useEffect(() => {
    if (!open || restartingExplorer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissExplorerRestartModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dismissExplorerRestartModal, open, restartingExplorer]);

  if (!open || !explorerRestart) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0, 0, 0, 0.55)', backdropFilter: 'blur(4px)' }}
      onClick={() => {
        if (!restartingExplorer) dismissExplorerRestartModal();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="explorer-restart-title"
        className="gui-card w-full max-w-md space-y-4 p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
              style={{
                borderColor: 'color-mix(in oklab, var(--status-warn) 45%, var(--border-color))',
                background: 'color-mix(in oklab, var(--status-warn) 12%, transparent)',
                color: 'var(--status-warn)',
              }}
            >
              <AlertTriangle size={18} aria-hidden="true" />
            </div>
            <div>
              <h2 id="explorer-restart-title" className="text-sm font-semibold">
                Restart Windows Explorer
              </h2>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {explorerRestart.reason}
              </p>
            </div>
          </div>
          {!restartingExplorer && (
            <button
              type="button"
              aria-label="Close dialog"
              className="rounded-md p-1 opacity-70 hover:opacity-100"
              onClick={dismissExplorerRestartModal}
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          className="rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed"
          style={{
            borderColor: 'var(--border-color)',
            background: 'var(--surface-elevated)',
            color: 'var(--text-muted)',
          }}
        >
          Windows caches context menu registrations and Windows 11 menu settings inside{' '}
          <strong style={{ color: 'var(--text-primary)' }}>explorer.exe</strong>. Your taskbar will
          blink for 1–2 seconds and reopen automatically — running apps stay open.
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            className="gui-btn px-3.5 py-1.5 text-xs"
            disabled={restartingExplorer}
            onClick={dismissExplorerRestartModal}
          >
            Later
          </button>
          <button
            type="button"
            className="gui-btn gui-btn-primary px-4 py-1.5 text-xs"
            disabled={restartingExplorer}
            onClick={() => void restartExplorerNow()}
          >
            {restartingExplorer ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw size={14} aria-hidden="true" />
            )}
            <span>{restartingExplorer ? 'Restarting Explorer…' : 'Restart Explorer Now'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function RestoreDefaultDialog() {
  const { restoreDefaultOpen, restoringDefault, closeRestoreDefaultDialog, restoreWindowsDefault } = useGui();
  const [resetAppConfig, setResetAppConfig] = useState(false);

  useEffect(() => {
    if (!restoreDefaultOpen) {
      setResetAppConfig(false);
      return;
    }
    if (restoringDefault) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRestoreDefaultDialog();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeRestoreDefaultDialog, restoreDefaultOpen, restoringDefault]);

  if (!restoreDefaultOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0, 0, 0, 0.55)', backdropFilter: 'blur(4px)' }}
      onClick={() => {
        if (!restoringDefault) closeRestoreDefaultDialog();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="restore-default-title"
        className="gui-card w-full max-w-md space-y-4 p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
              style={{
                borderColor: 'color-mix(in oklab, var(--status-err) 45%, var(--border-color))',
                background: 'color-mix(in oklab, var(--status-err) 10%, transparent)',
                color: 'var(--status-err)',
              }}
            >
              <RotateCcw size={18} aria-hidden="true" />
            </div>
            <div>
              <h2 id="restore-default-title" className="text-sm font-semibold">
                Restore Windows Default Context Menu
              </h2>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                This removes all Nilesoft Shell hooks and restores the original Windows right-click
                menu everywhere on your PC.
              </p>
            </div>
          </div>
          {!restoringDefault && (
            <button
              type="button"
              aria-label="Close dialog"
              className="rounded-md p-1 opacity-70 hover:opacity-100"
              onClick={closeRestoreDefaultDialog}
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>

        <ul
          className="space-y-1.5 rounded-xl border px-3.5 py-2.5 text-xs"
          style={{
            borderColor: 'var(--border-color)',
            background: 'var(--surface-elevated)',
            color: 'var(--text-muted)',
          }}
        >
          <li>• Unregisters context menu, icon overlay, and drive menu handlers</li>
          <li>• Restores the original Windows 11 &ldquo;Show more options&rdquo; menu</li>
          <li>• Removes the <code>.nss</code> file association and saves a backup first</li>
        </ul>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs" style={{ borderColor: 'var(--border-color)' }}>
          <input
            type="checkbox"
            checked={resetAppConfig}
            disabled={restoringDefault}
            onChange={(e) => setResetAppConfig(e.target.checked)}
            className="mt-0.5 accent-[var(--accent)]"
          />
          <span>
            <span className="block font-medium" style={{ color: 'var(--text-primary)' }}>
              Also reset my saved menus, cleanup rules, and theme to clean defaults
            </span>
            <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Leave unchecked to keep your edits safely inside this app in case you turn Shell back on later.
            </span>
          </span>
        </label>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            className="gui-btn px-3.5 py-1.5 text-xs"
            disabled={restoringDefault}
            onClick={closeRestoreDefaultDialog}
          >
            Cancel
          </button>
          <button
            type="button"
            className="gui-btn px-4 py-1.5 text-xs font-semibold"
            disabled={restoringDefault}
            onClick={() => void restoreWindowsDefault(resetAppConfig)}
            style={{
              borderColor: 'var(--status-err)',
              background: 'color-mix(in oklab, var(--status-err) 16%, transparent)',
              color: 'var(--status-err)',
            }}
          >
            {restoringDefault ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <RotateCcw size={14} aria-hidden="true" />
            )}
            <span>{restoringDefault ? 'Restoring…' : 'Restore Windows Default'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
