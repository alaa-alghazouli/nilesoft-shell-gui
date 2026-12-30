import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FolderOpen,
  History,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react';
import { useStudio } from '../state/store';
import { backend } from '../lib/backend';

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
    setShowWizard,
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

  const comCards = [
    {
      label: 'Right-Click Menu',
      clsid: '{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF1}',
      ok: Boolean(systemStatus?.com.contextMenu),
      desc: 'Shows your custom menu on files and folders',
    },
    {
      label: 'File Badge Icons',
      clsid: '{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF2}',
      ok: Boolean(systemStatus?.com.iconOverlay),
      desc: 'Shows small status icons on files',
    },
    {
      label: 'Drive Menu Support',
      clsid: '{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF3}',
      ok: Boolean(systemStatus?.com.folderExtensions),
      desc: 'Optional extra support for drives',
    },
    {
      label: 'Windows 11 Full Menu',
      clsid: '{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}',
      ok: Boolean(systemStatus?.com.win11ClassicOverride),
      desc: 'Skips the extra "Show more options" step',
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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Home</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Turn Nilesoft Shell on or off, switch setups, and restore backups anytime.
          </p>
        </div>
        <button type="button" className="studio-btn" onClick={() => setShowWizard(true)}>
          <Sparkles size={15} /> Quick Setup
        </button>
      </div>

      {/* Status Grid */}
      <section aria-label="Status overview" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {comCards.map((card) => (
          <div key={card.label} className="studio-card flex flex-col justify-between gap-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">{card.label}</h2>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                  {card.desc}
                </p>
              </div>
              {card.ok ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ background: 'color-mix(in oklab, var(--status-ok) 15%, transparent)', color: 'var(--status-ok)' }}>
                  <CheckCircle2 size={13} aria-hidden="true" /> On
                </span>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ background: 'color-mix(in oklab, var(--status-warn) 16%, transparent)', color: 'var(--status-warn)' }}>
                  <XCircle size={13} aria-hidden="true" /> Off
                </span>
              )}
            </div>
            {config.developerMode && (
              <code className="break-all text-[10px] opacity-65">
                {card.clsid}
              </code>
            )}
          </div>
        ))}
      </section>

      {/* Install Info + One-Click Actions */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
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
              Hide popup alerts
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              className="studio-btn studio-btn-primary"
              disabled={busyAction !== null}
              onClick={() => void runAction('Turn On Shell', ['-register', '-treat'])}
            >
              Turn On Shell
            </button>
            <button
              type="button"
              className="studio-btn studio-btn-danger"
              disabled={busyAction !== null}
              onClick={() => void runAction('Turn Off Shell', ['-unregister'])}
            >
              Turn Off Shell
            </button>
            <button
              type="button"
              className="studio-btn"
              disabled={busyAction !== null}
              onClick={() => void runAction('Toggle Full Menu', ['-treat'])}
            >
              Win11 Full Menu
            </button>
            <button
              type="button"
              className="studio-btn"
              disabled={busyAction !== null}
              onClick={() => void runAction('Drive Menu Support', ['-force'])}
            >
              Drive Support
            </button>
            <button
              type="button"
              className="studio-btn"
              disabled={busyAction !== null}
              onClick={() => void runAction('Restart Explorer', ['-restart'], false)}
            >
              <RefreshCw size={14} /> Restart Explorer
            </button>
            <button
              type="button"
              className="studio-btn"
              onClick={() => {
                if (systemStatus?.shellDir) void backend.openFolder(systemStatus.shellDir);
                notify('Opened Shell folder.', 'info');
              }}
            >
              <FolderOpen size={14} /> Open Folder
            </button>
          </div>

          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            After clicking <strong>Save &amp; Apply</strong>, hold <strong>Ctrl + Right-click</strong> on any folder to see your changes right away.
          </p>
        </section>

        <section className="studio-card space-y-3 p-5">
          <h2 className="text-sm font-semibold">About Your Install</h2>
          <dl className="grid grid-cols-[100px_minmax(0,1fr)] gap-y-2 text-xs">
            <dt style={{ color: 'var(--text-muted)' }}>Status</dt>
            <dd className="font-medium">
              {systemStatus?.shellDllExists ? 'Ready' : 'Not found'}
            </dd>
            <dt style={{ color: 'var(--text-muted)' }}>Version</dt>
            <dd className="font-mono">{systemStatus?.shellVersion ?? '—'}</dd>
            <dt style={{ color: 'var(--text-muted)' }}>Folder</dt>
            <dd className="truncate font-mono" title={systemStatus?.shellDir ?? ''}>
              {systemStatus?.shellDir ?? 'Auto-detect'}
            </dd>
            {config.developerMode && (
              <>
                <dt style={{ color: 'var(--text-muted)' }}>Architecture</dt>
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
      </div>

      {/* Profiles & Backups */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="studio-card space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Layers size={16} style={{ color: 'var(--accent)' }} aria-hidden="true" />
            Saved Setups
          </h2>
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
              placeholder="New profile name (e.g. Minimal, Work, Dev)…"
              aria-label="New profile name"
              className="studio-input py-1.5 text-xs"
            />
            <button type="submit" className="studio-btn shrink-0 text-xs">
              <Plus size={14} /> Add
            </button>
          </form>
        </section>

        <section className="studio-card space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <History size={16} style={{ color: 'var(--accent)' }} aria-hidden="true" />
              Backups & Rollback
            </h2>
            <button type="button" className="studio-btn px-2.5 py-1 text-xs" onClick={() => void createBackupNow('manual')}>
              Snapshot Now
            </button>
          </div>
          <div className="scroller max-h-48 space-y-2 overflow-y-auto pr-1">
            {backups.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                No backups created yet. Studio automatically backs up before every Apply.
              </p>
            ) : (
              backups.map((bk) => (
                <div key={bk.id} className="studio-subcard flex items-center justify-between gap-3 px-3 py-2 text-xs">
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
