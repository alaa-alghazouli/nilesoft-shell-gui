import { useRef, useState } from 'react';
import {
  CheckCircle2,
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
  Upload,
  XCircle,
} from 'lucide-react';
import { useStudio } from '../state/store';
import { backend } from '../lib/backend';
import { InfoHint } from '../components/InfoHint';

export function DashboardPage() {
  const {
    config,
    systemStatus,
    backups,
    profiles,
    refreshSystem,
    createBackupNow,
    restoreBackupNow,
    switchProfile,
    createProfile,
    exportConfigJson,
    importConfigJson,
    notify,
  } = useStudio();

  const [silent, setSilent] = useState(true);
  const [newProfileName, setNewProfileName] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const runAction = async (label: string, args: string[], elevate = true) => {
    setBusyAction(label);
    try {
      const fullArgs = silent && !args.includes('-silent') ? [...args, '-silent'] : args;
      const res = await backend.runShellCli(fullArgs, elevate, config.shellInstallDir);
      await refreshSystem();
      notify(res.stdout || `${label} completed.`, res.success ? 'success' : 'error');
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

      {/* Status Overview */}
      <section aria-label="Status overview" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {comCards.map((card) => (
          <div key={card.label} className="studio-card flex flex-col justify-between gap-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <InfoHint label={`About ${card.label}`}>{card.hint}</InfoHint>
                <h2 className="text-sm font-semibold">{card.label}</h2>
              </div>
              {card.ok ? (
                <span
                  className="studio-pill shrink-0"
                  style={{
                    color: 'var(--status-ok)',
                    borderColor: 'color-mix(in oklab, var(--status-ok) 35%, var(--border-color))',
                    background: 'color-mix(in oklab, var(--status-ok) 12%, transparent)',
                  }}
                >
                  <CheckCircle2 size={12} aria-hidden="true" /> On
                </span>
              ) : (
                <span
                  className="studio-pill shrink-0"
                  style={{
                    color: 'var(--status-warn)',
                    borderColor: 'color-mix(in oklab, var(--status-warn) 35%, var(--border-color))',
                    background: 'color-mix(in oklab, var(--status-warn) 12%, transparent)',
                  }}
                >
                  <XCircle size={12} aria-hidden="true" /> Off
                </span>
              )}
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {card.desc}
            </p>
            {config.developerMode && (
              <code className="break-all text-[10px] opacity-65">{card.clsid}</code>
            )}
          </div>
        ))}
      </section>

      {/* Quick Controls */}
      <section className="studio-card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Shield size={16} style={{ color: 'var(--accent)' }} aria-hidden="true" />
              Quick Controls
            </h2>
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
            <div className="relative">
              <button
                type="button"
                className="studio-action-tile studio-action-tile-primary h-full w-full pr-10"
                disabled={busyAction !== null}
                onClick={() => void runAction('Turn On Shell', ['-register', '-treat'])}
              >
                <Power size={16} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                <span className="text-sm font-semibold">Turn On Shell</span>
                <span className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                  Enable your custom right-click menu
                </span>
              </button>
              <div className="absolute top-3 right-3">
                <InfoHint label="About Turn On Shell">
                  Registers Nilesoft Shell with Windows Explorer and enables the Windows 11 full menu shortcut. May ask for Admin permission once.
                </InfoHint>
              </div>
            </div>

            <div className="relative">
              <button
                type="button"
                className="studio-action-tile studio-action-tile-danger h-full w-full pr-10"
                disabled={busyAction !== null}
                onClick={() => void runAction('Turn Off Shell', ['-unregister'])}
              >
                <PowerOff size={16} style={{ color: 'var(--status-err)' }} aria-hidden="true" />
                <span className="text-sm font-semibold" style={{ color: 'var(--status-err)' }}>Turn Off Shell</span>
                <span className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                  Restore default Windows menu safely
                </span>
              </button>
              <div className="absolute top-3 right-3">
                <InfoHint label="About Turn Off Shell">
                  Safely disables Nilesoft Shell and restores the default Windows right-click menu. Your saved menus, themes, and backups are kept intact.
                </InfoHint>
              </div>
            </div>

            <div className="relative">
              <button
                type="button"
                className="studio-action-tile h-full w-full pr-16"
                disabled={busyAction !== null}
                onClick={() => void runAction('Toggle Win11 Full Menu', ['-treat'])}
              >
                <LayoutGrid size={16} style={{ color: win11FullMenuOn ? 'var(--status-ok)' : 'var(--accent)' }} aria-hidden="true" />
                <span className="text-sm font-semibold">Win11 Full Menu</span>
                <span className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                  Skip &ldquo;Show more options&rdquo; click
                </span>
              </button>
              <div className="absolute top-3 right-3 flex items-center gap-1">
                <span
                  className="pointer-events-none rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    background: win11FullMenuOn
                      ? 'color-mix(in oklab, var(--status-ok) 15%, transparent)'
                      : 'var(--surface-subtle)',
                    color: win11FullMenuOn ? 'var(--status-ok)' : 'var(--text-muted)',
                  }}
                >
                  {win11FullMenuOn ? 'On' : 'Off'}
                </span>
                <InfoHint label="About Win11 Full Menu">
                  Windows 11 hides classic right-click items behind an extra <strong>&ldquo;Show more options&rdquo;</strong> click. Clicking this toggles skipping that extra step so your full custom menu opens right away. Restart Explorer if it doesn&apos;t change immediately.
                </InfoHint>
              </div>
            </div>

            <div className="relative">
              <button
                type="button"
                className="studio-action-tile h-full w-full pr-16"
                disabled={busyAction !== null}
                onClick={() => void runAction('Drive Menu Support', ['-force'])}
              >
                <HardDrive size={16} style={{ color: driveSupportOn ? 'var(--status-ok)' : 'var(--text-muted)' }} aria-hidden="true" />
                <span className="text-sm font-semibold">Drive Support</span>
                <span className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                  Extra hooks for drives (optional)
                </span>
              </button>
              <div className="absolute top-3 right-3 flex items-center gap-1">
                <span
                  className="pointer-events-none rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    background: driveSupportOn
                      ? 'color-mix(in oklab, var(--status-ok) 15%, transparent)'
                      : 'var(--surface-subtle)',
                    color: driveSupportOn ? 'var(--status-ok)' : 'var(--text-muted)',
                  }}
                >
                  {driveSupportOn ? 'On' : 'Off'}
                </span>
                <InfoHint label="About Drive Support">
                  Enables extra Windows Explorer hooks (<code>-force</code>) for drives and special system folders. Leave this Off unless right-clicking a drive is missing items.
                </InfoHint>
              </div>
            </div>

            <div className="relative">
              <button
                type="button"
                className="studio-action-tile h-full w-full pr-10"
                disabled={busyAction !== null}
                onClick={() => void runAction('Restart Explorer', ['-restart'], false)}
              >
                <RefreshCw size={16} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                <span className="text-sm font-semibold">Restart Explorer</span>
                <span className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                  Refresh taskbar &amp; menu changes
                </span>
              </button>
              <div className="absolute top-3 right-3">
                <InfoHint label="About Restart Explorer">
                  Briefly refreshes your taskbar and open Explorer windows (takes 1–2 seconds). Useful after turning Shell On/Off or switching Win11 Full Menu.
                </InfoHint>
              </div>
            </div>

            <div className="relative">
              <button
                type="button"
                className="studio-action-tile h-full w-full pr-10"
                onClick={() => {
                  if (systemStatus?.shellDir) void backend.openFolder(systemStatus.shellDir);
                  notify('Opened Shell folder.', 'info');
                }}
              >
                <FolderOpen size={16} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                <span className="text-sm font-semibold">Open Folder</span>
                <span className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                  Browse files &amp; backups
                </span>
              </button>
              <div className="absolute top-3 right-3">
                <InfoHint label="About Open Folder">
                  Opens the installed Nilesoft Shell directory containing <code>shell.nss</code>, <code>imports/</code>, and your <code>.backups/</code> folder.
                </InfoHint>
              </div>
            </div>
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
        <section className="studio-card space-y-3 p-5">
          <h2 className="text-sm font-semibold">About Your Install</h2>
          <dl className="grid grid-cols-[88px_minmax(0,1fr)] gap-y-2 text-xs">
            <dt style={{ color: 'var(--text-muted)' }}>Status</dt>
            <dd className="font-medium">{systemStatus?.shellDllExists ? 'Ready' : 'Not found'}</dd>
            <dt style={{ color: 'var(--text-muted)' }}>Version</dt>
            <dd className="font-mono">{systemStatus?.shellVersion ?? '—'}</dd>
            <dt style={{ color: 'var(--text-muted)' }}>Folder</dt>
            <dd className="truncate font-mono" title={systemStatus?.shellDir ?? ''}>
              {systemStatus?.shellDir ?? 'Auto-detect'}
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
            <button type="button" className="studio-btn text-xs" onClick={() => exportConfigJson('full')}>
              <Download size={14} /> Export Setup
            </button>
            <button type="button" className="studio-btn text-xs" onClick={() => fileInputRef.current?.click()}>
              <Upload size={14} /> Import Setup
            </button>
            <input ref={fileInputRef} type="file" accept=".json" className="visually-hidden" onChange={handleImport} />
          </div>
        </section>

        <section className="studio-card space-y-4 p-5">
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
              <button
                key={prof.id}
                type="button"
                aria-pressed={prof.active}
                onClick={() => void switchProfile(prof.id)}
                className="rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors"
                style={{
                  borderColor: prof.active ? 'var(--accent)' : 'var(--border-color)',
                  background: prof.active ? 'var(--accent-soft)' : 'var(--surface-elevated)',
                  color: prof.active ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                {prof.name}
              </button>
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
              className="studio-input py-1.5 text-xs"
            />
            <button type="submit" className="studio-btn shrink-0 text-xs">
              <Plus size={14} /> Add
            </button>
          </form>
        </section>

        <section className="studio-card space-y-4 p-5">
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
            <button type="button" className="studio-btn px-2.5 py-1 text-xs" onClick={() => void createBackupNow('manual')}>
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
                <div key={bk.id} className="studio-subcard flex items-center justify-between gap-2 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{bk.label}</div>
                    <div className="truncate font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {bk.timestamp.replace('T', ' ').slice(0, 19)} · {bk.fileCount} files
                    </div>
                  </div>
                  <button
                    type="button"
                    className="studio-btn shrink-0 px-2.5 py-1 text-[11px]"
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
