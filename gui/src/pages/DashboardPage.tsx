import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FolderOpen,
  HardDrive,
  History,
  Layers,
  LayoutGrid,
  Plus,
  Power,
  PowerOff,
  RefreshCw,
  RotateCcw,
  Shield,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useGui } from '../state/store';
import { backend } from '../lib/backend';
import { InfoHint } from '../components/InfoHint';

export function DashboardPage() {
  const {
    config,
    systemStatus,
    backups,
    profiles,
    refreshSystem,
    explorerRestart,
    restartingExplorer,
    requireExplorerRestart,
    restartExplorerNow,
    openRestoreDefaultDialog,
    createBackupNow,
    restoreBackupNow,
    switchProfile,
    createProfile,
    deleteProfile,
    exportConfigJson,
    importConfigJson,
    notify,
  } = useGui();

  const [silent, setSilent] = useState(true);
  const [newProfileName, setNewProfileName] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const runAction = async (
    label: string,
    args: string[],
    opts?: {
      elevate?: boolean;
      restartReason?: string;
      verify?: (after: Awaited<ReturnType<typeof refreshSystem>>) => string | null;
    },
  ) => {
    const elevate = opts?.elevate ?? true;
    setBusyAction(label);
    try {
      const fullArgs = silent && !args.includes('-silent') ? [...args, '-silent'] : args;
      const res = await backend.runShellCli(fullArgs, elevate, config.shellInstallDir);
      const after = await refreshSystem();
      const verifyError = res.success && opts?.verify ? opts.verify(after) : null;
      if (!res.success || verifyError) {
        notify(
          verifyError || res.stderr || res.stdout || `${label} did not complete. Make sure you approve the Administrator prompt.`,
          'error',
        );
        return;
      }
      if (opts?.restartReason) {
        requireExplorerRestart(opts.restartReason);
      } else {
        notify(res.stdout || `${label} completed.`, 'success');
      }
    } catch (err) {
      notify(String(err), 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const win11FullMenuOn = Boolean(systemStatus?.com.win11ClassicOverride);
  const driveSupportOn = Boolean(systemStatus?.com.folderExtensions);

  const comCards = [
    {
      label: 'Right-Click Menu',
      clsid: '{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF1}',
      ok: Boolean(systemStatus?.com.contextMenu),
      desc: 'Your custom menu on files & folders',
      hint: 'Shows whether Nilesoft Shell is currently connected to Windows File Explorer. If Off, click "Turn On Shell" below.',
    },
    {
      label: 'File Badge Icons',
      clsid: '{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF2}',
      ok: Boolean(systemStatus?.com.iconOverlay),
      desc: 'Small overlay icons inside Explorer',
      hint: 'Optional Explorer icon overlay extension installed with Nilesoft Shell. Turns on automatically when Shell is registered.',
    },
    {
      label: 'Drive Menu Support',
      clsid: '{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF3}',
      ok: driveSupportOn,
      desc: 'Extra hooks for drives & special folders',
      hint: 'Only needed if a custom menu item is missing when right-clicking drives (C:, D:) or virtual folders. Most users can leave this Off.',
    },
    {
      label: 'Win11 Full Menu',
      clsid: '{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}',
      ok: win11FullMenuOn,
      desc: 'Opens full menu without "Show more options"',
      hint: 'Windows 11 normally hides custom right-click items behind an extra "Show more options" click. Turn this On to go straight to the full menu every time (recommended on Windows 11).',
    },
  ];

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') importConfigJson(reader.result, 'full');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Home</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
          Control Nilesoft Shell, preview your live right-click menu, switch saved setups, and restore backups anytime.
        </p>
      </div>

      {systemStatus && !systemStatus.shellDllExists && (
        <div
          role="alert"
          className="gui-card flex items-start gap-3 border p-4 text-xs"
          style={{
            borderColor: 'color-mix(in oklab, var(--status-warn) 45%, var(--border-color))',
            background: 'color-mix(in oklab, var(--status-warn) 10%, var(--surface-panel))',
          }}
        >
          <AlertTriangle size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--status-warn)' }} aria-hidden="true" />
          <div className="space-y-1">
            <div className="font-semibold">Nilesoft Shell binaries not found</div>
            <p style={{ color: 'var(--text-muted)' }}>
              Could not find <code>shell.dll</code> in the selected directory. Point to your Nilesoft Shell folder under{' '}
              <strong>Settings → Custom Shell Install Directory</strong>, or reinstall the app.
            </p>
          </div>
        </div>
      )}

      {/* Combined Status + Quick Controls (eliminating duplicate toggle rows) */}
      <section className="gui-card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Shield size={16} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                Shell Status &amp; Controls
              </h2>
              {comCards.map((card) => (
                <span
                  key={card.label}
                  className="gui-pill"
                  title={card.desc}
                  style={{
                    color: card.ok ? 'var(--status-ok)' : 'var(--text-muted)',
                    borderColor: card.ok
                      ? 'color-mix(in oklab, var(--status-ok) 35%, var(--border-color))'
                      : 'var(--border-color)',
                    background: card.ok
                      ? 'color-mix(in oklab, var(--status-ok) 10%, transparent)'
                      : 'var(--surface-elevated)',
                  }}
                >
                  {card.ok ? <CheckCircle2 size={11} aria-hidden="true" /> : <XCircle size={11} aria-hidden="true" />}
                  {card.label}: {card.ok ? 'On' : 'Off'}
                </span>
              ))}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              <input
                type="checkbox"
                checked={silent}
                onChange={(e) => setSilent(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>Hide popup alerts</span>
              <InfoHint label="About Hide popup alerts">
                Runs actions quietly in the background without popping up Windows confirmation boxes from <code>shell.exe</code>.
              </InfoHint>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            <button
              type="button"
              className="gui-action-tile gui-action-tile-primary h-full w-full"
              disabled={busyAction !== null}
              onClick={() =>
                void runAction('Turn On Shell', ['-register'], {
                  restartReason: 'Nilesoft Shell has been enabled for File Explorer.',
                  verify: (after) =>
                    after && !after.com.contextMenu
                      ? 'Could not enable Nilesoft Shell. Please approve the Administrator prompt and try again.'
                      : null,
                })
              }
            >
              <Power size={16} style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <span className="text-sm font-semibold">
                {busyAction === 'Turn On Shell' ? 'Turning On…' : 'Turn On Shell'}
              </span>
              <span className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                Enable your custom right-click menu
              </span>
            </button>

            <button
              type="button"
              className="gui-action-tile h-full w-full"
              disabled={busyAction !== null}
              onClick={() =>
                void runAction('Turn Off Shell', ['-unregister'], {
                  restartReason: 'Nilesoft Shell has been disabled from File Explorer.',
                  verify: (after) =>
                    after && after.com.contextMenu
                      ? 'Could not disable Nilesoft Shell. Please approve the Administrator prompt and try again.'
                      : null,
                })
              }
            >
              <PowerOff size={16} style={{ color: 'var(--status-warn)' }} aria-hidden="true" />
              <span className="text-sm font-semibold">
                {busyAction === 'Turn Off Shell' ? 'Turning Off…' : 'Turn Off Shell'}
              </span>
              <span className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                Pause custom menu handlers
              </span>
            </button>

            <button
              type="button"
              className="gui-action-tile gui-action-tile-danger h-full w-full"
              disabled={busyAction !== null}
              onClick={openRestoreDefaultDialog}
            >
              <RotateCcw size={16} style={{ color: 'var(--status-err)' }} aria-hidden="true" />
              <span className="text-sm font-semibold" style={{ color: 'var(--status-err)' }}>
                Restore Windows Default
              </span>
              <span className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                Remove all hooks &amp; Win11 override
              </span>
            </button>

            <button
              type="button"
              className="gui-action-tile h-full w-full"
              disabled={busyAction !== null}
              onClick={() => {
                const targetOn = !win11FullMenuOn;
                void runAction(
                  targetOn ? 'Enable Win11 Full Menu' : 'Restore Win11 Show more options',
                  [targetOn ? '-treat-on' : '-treat-off'],
                  {
                    restartReason: targetOn
                      ? 'Windows 11 full classic context menu has been turned On.'
                      : 'Windows 11 modern menu ("Show more options") has been restored.',
                    verify: (after) =>
                      after && after.com.win11ClassicOverride !== targetOn
                        ? `Could not turn Win11 Full Menu ${targetOn ? 'On' : 'Off'}. Please approve the Administrator prompt and try again.`
                        : null,
                  },
                );
              }}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <LayoutGrid size={16} style={{ color: win11FullMenuOn ? 'var(--status-ok)' : 'var(--accent)' }} aria-hidden="true" />
                <span
                  className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    background: win11FullMenuOn
                      ? 'color-mix(in oklab, var(--status-ok) 15%, transparent)'
                      : 'var(--surface-subtle)',
                    color: win11FullMenuOn ? 'var(--status-ok)' : 'var(--text-muted)',
                  }}
                >
                  {win11FullMenuOn ? 'On' : 'Off'}
                </span>
              </div>
              <span className="text-sm font-semibold">
                {busyAction === 'Enable Win11 Full Menu' || busyAction === 'Restore Win11 Show more options'
                  ? 'Updating…'
                  : 'Win11 Full Menu'}
              </span>
              <span className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                {win11FullMenuOn ? 'Click to restore "Show more options"' : 'Skip "Show more options" click'}
              </span>
            </button>

            <button
              type="button"
              className="gui-action-tile h-full w-full"
              disabled={busyAction !== null}
              onClick={() => {
                const targetOn = !driveSupportOn;
                void runAction(
                  targetOn ? 'Enable Drive Support' : 'Disable Drive Support',
                  [targetOn ? '-force-on' : '-force-off'],
                  {
                    restartReason: targetOn
                      ? 'Drive menu support has been turned On.'
                      : 'Drive menu support has been turned Off.',
                    verify: (after) =>
                      after && after.com.folderExtensions !== targetOn
                        ? `Could not turn Drive Support ${targetOn ? 'On' : 'Off'}. Please approve the Administrator prompt and try again.`
                        : null,
                  },
                );
              }}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <HardDrive size={16} style={{ color: driveSupportOn ? 'var(--status-ok)' : 'var(--text-muted)' }} aria-hidden="true" />
                <span
                  className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    background: driveSupportOn
                      ? 'color-mix(in oklab, var(--status-ok) 15%, transparent)'
                      : 'var(--surface-subtle)',
                    color: driveSupportOn ? 'var(--status-ok)' : 'var(--text-muted)',
                  }}
                >
                  {driveSupportOn ? 'On' : 'Off'}
                </span>
              </div>
              <span className="text-sm font-semibold">
                {busyAction === 'Enable Drive Support' || busyAction === 'Disable Drive Support'
                  ? 'Updating…'
                  : 'Drive Support'}
              </span>
              <span className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                Extra hooks for drives (optional)
              </span>
            </button>

            <button
              type="button"
              className="gui-action-tile h-full w-full"
              disabled={busyAction !== null || restartingExplorer}
              style={
                explorerRestart
                  ? {
                      borderColor: 'color-mix(in oklab, var(--status-warn) 55%, var(--border-color))',
                      background: 'color-mix(in oklab, var(--status-warn) 10%, var(--surface-elevated))',
                    }
                  : undefined
              }
              onClick={() => void restartExplorerNow()}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <RefreshCw
                  size={16}
                  className={restartingExplorer ? 'animate-spin' : undefined}
                  style={{ color: explorerRestart ? 'var(--status-warn)' : 'var(--accent)' }}
                  aria-hidden="true"
                />
                {explorerRestart && (
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{
                      background: 'color-mix(in oklab, var(--status-warn) 18%, transparent)',
                      color: 'var(--status-warn)',
                    }}
                  >
                    Needed
                  </span>
                )}
              </div>
              <span className="text-sm font-semibold">
                {restartingExplorer ? 'Restarting…' : 'Restart Explorer'}
              </span>
              <span className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                {explorerRestart ? 'Click to apply pending changes' : 'Refresh taskbar & menu changes'}
              </span>
            </button>

            <button
              type="button"
              className="gui-action-tile h-full w-full sm:col-span-2 lg:col-span-3"
              disabled={!systemStatus?.shellDir}
              onClick={async () => {
                if (!systemStatus?.shellDir) {
                  notify('Install folder not detected yet.', 'warning');
                  return;
                }
                try {
                  await backend.openFolder(systemStatus.shellDir);
                  notify('Opened Shell folder.', 'info');
                } catch (err) {
                  notify(`Could not open folder: ${String(err)}`, 'error');
                }
              }}
            >
              <FolderOpen size={16} style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <span className="text-sm font-semibold">Open Install Folder</span>
              <span className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                Browse shell files, imports &amp; backups
              </span>
            </button>
          </div>

          <div
            className="rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed"
            style={{
              background: 'color-mix(in oklab, var(--accent) 8%, transparent)',
              borderColor: 'color-mix(in oklab, var(--accent) 24%, var(--border-color))',
              color: 'var(--text-muted)',
            }}
          >
            <strong style={{ color: 'var(--text-primary)' }}>Tip:</strong> After clicking{' '}
            <strong style={{ color: 'var(--text-primary)' }}>Save &amp; Apply</strong>, hold{' '}
            <kbd className="rounded border px-1.5 py-0.5 font-mono text-[11px]" style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}>Ctrl</kbd>{' '}
            + Right-click on any file or folder in Explorer to reload instantly.
          </div>
      </section>

      {/* Install Info + Profiles + Backups */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="gui-card space-y-3 p-5">
          <h2 className="text-sm font-semibold">About Your Install</h2>
          <dl className="grid grid-cols-[88px_minmax(0,1fr)] gap-y-2 text-xs">
            <dt style={{ color: 'var(--text-muted)' }}>Status</dt>
            <dd className="font-medium">{systemStatus?.shellDllExists ? 'Ready' : 'Not found'}</dd>
            <dt style={{ color: 'var(--text-muted)' }}>Version</dt>
            <dd className="font-mono">{systemStatus?.shellVersion ?? '—'}</dd>
            <dt style={{ color: 'var(--text-muted)' }}>Folder</dt>
            <dd className="flex items-center gap-1.5 min-w-0">
              <span className="truncate font-mono" title={systemStatus?.shellDir ?? ''}>
                {systemStatus?.shellDir ?? 'Auto-detect'}
              </span>
              {systemStatus?.shellDir && (
                <button
                  type="button"
                  aria-label="Copy install folder path"
                  title="Copy path"
                  className="shrink-0 opacity-65 hover:opacity-100"
                  onClick={() => {
                    void navigator.clipboard?.writeText(systemStatus.shellDir!);
                    notify('Copied install folder path.', 'success');
                  }}
                >
                  <Copy size={12} />
                </button>
              )}
            </dd>
            {config.developerMode && (
              <>
                <dt style={{ color: 'var(--text-muted)' }}>Arch</dt>
                <dd className="font-mono">{systemStatus?.arch ?? '—'}</dd>
                <dt style={{ color: 'var(--text-muted)' }}>DLL Path</dt>
                <dd className="truncate font-mono" title={systemStatus?.shellDllPath ?? ''}>
                  {systemStatus?.shellDllPath ?? '—'}
                </dd>
              </>
            )}
          </dl>
          <div className="flex flex-wrap gap-2 pt-2">
            <button type="button" className="gui-btn text-xs" onClick={() => exportConfigJson('full')}>
              <Download size={14} /> Export Setup
            </button>
            <button type="button" className="gui-btn text-xs" onClick={() => fileInputRef.current?.click()}>
              <Upload size={14} /> Import Setup
            </button>
            <input ref={fileInputRef} type="file" accept=".json" className="visually-hidden" onChange={handleImport} />
          </div>
        </section>

        <section className="gui-card space-y-4 p-5">
          <div className="flex items-center gap-1.5">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Layers size={16} style={{ color: 'var(--accent)' }} aria-hidden="true" />
              Saved Setups
            </h2>
            <InfoHint label="About Saved Setups">
              Save multiple configurations (for example Work, Gaming, or Minimal) and switch between them anytime with one click.
            </InfoHint>
          </div>
          <div className="flex flex-wrap gap-2">
            {profiles.map((prof) => (
              <div key={prof.id} className="inline-flex items-center rounded-lg border" style={{
                borderColor: prof.active ? 'var(--accent)' : 'var(--border-color)',
                background: prof.active ? 'var(--accent-soft)' : 'var(--surface-elevated)',
              }}>
                <button
                  type="button"
                  aria-pressed={prof.active}
                  onClick={() => void switchProfile(prof.id)}
                  className="px-3 py-1.5 text-xs font-medium"
                  style={{ color: prof.active ? 'var(--accent)' : 'var(--text-primary)' }}
                >
                  {prof.name}
                </button>
                {prof.id !== 'default' && (
                  <button
                    type="button"
                    aria-label={`Delete setup ${prof.name}`}
                    title={`Delete ${prof.name}`}
                    className="pr-2 opacity-60 hover:opacity-100"
                    onClick={() => {
                      if (window.confirm(`Delete saved setup "${prof.name}"?`)) {
                        void deleteProfile(prof.id);
                      }
                    }}
                  >
                    <Trash2 size={11} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newProfileName.trim()) return;
              void createProfile(newProfileName);
              setNewProfileName('');
            }}
          >
            <input
              type="text"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              placeholder="New setup name (e.g. Work)…"
              aria-label="New profile name"
              className="gui-input py-1.5 text-xs"
            />
            <button type="submit" className="gui-btn shrink-0 text-xs">
              <Plus size={14} /> Add
            </button>
          </form>
        </section>

        <section className="gui-card space-y-4 p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <History size={16} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                Backups
              </h2>
              <InfoHint label="About Backups">
                Nilesoft Shell GUI automatically snapshots your previous <code>shell.nss</code> before every Save &amp; Apply. Click <strong>Restore</strong> to roll back anytime.
              </InfoHint>
            </div>
            <button type="button" className="gui-btn px-2.5 py-1 text-xs" onClick={() => void createBackupNow('manual')}>
              Snapshot
            </button>
          </div>
          <div className="scroller max-h-40 space-y-2 overflow-y-auto pr-1">
            {backups.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                No backups yet. One is created automatically before every Save &amp; Apply.
              </p>
            ) : (
              backups.map((bk) => (
                <div key={bk.id} className="gui-subcard flex items-center justify-between gap-2 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{bk.label}</div>
                    <div className="truncate font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {bk.timestamp.replace('T', ' ').slice(0, 19)} · {bk.fileCount} files
                    </div>
                  </div>
                  <button
                    type="button"
                    className="gui-btn shrink-0 px-2.5 py-1 text-[11px]"
                    onClick={() => void restoreBackupNow(bk.id)}
                  >
                    <RotateCcw size={12} /> Restore
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
