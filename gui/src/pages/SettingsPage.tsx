import { useState } from 'react';
import {
  ArrowUpCircle,
  CheckCircle2,
  Code2,
  Download,
  ExternalLink,
  Globe,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useGui } from '../state/store';
import { languagesCatalog } from '../lib/catalogs';
import { BoxEditor } from '../components/BoxEditor';
import { ColorField } from '../components/ColorField';
import { InfoHint } from '../components/InfoHint';
import { UpdateProgressBar } from '../components/UpdateUi';
import { backend } from '../lib/backend';
import { formatBytes, formatRelativeTime } from '../lib/formatters';
import { UI_THEMES } from '../lib/uiThemes';
import type { TipColors } from '../types/schema';

const DELAY_PRESETS = [0, 100, 200, 400, 800, 1500];
const TIP_STYLES: Array<{ key: keyof TipColors; label: string; defaultPair: [string, string] }> = [
  { key: 'default', label: 'Default', defaultPair: ['#27272a', '#f4f4f5'] },
  { key: 'primary', label: 'Primary', defaultPair: ['#1d4ed8', '#ffffff'] },
  { key: 'info', label: 'Info', defaultPair: ['#0369a1', '#e0f2fe'] },
  { key: 'success', label: 'Success', defaultPair: ['#15803d', '#dcfce7'] },
  { key: 'warning', label: 'Warning', defaultPair: ['#a16207', '#fef9c3'] },
  { key: 'danger', label: 'Danger', defaultPair: ['#b91c1c', '#fee2e2'] },
];

export function SettingsPage() {
  const {
    config,
    updateConfig,
    uiTheme,
    setUiTheme,
    systemStatus,
    refreshSystem,
    openRestoreDefaultDialog,
    updateSettings,
    updateState,
    setUpdatePreferences,
    checkForUpdates,
    installAvailableUpdate,
    skipUpdateVersion,
    notify,
  } = useGui();
  const [winInput, setWinInput] = useState('');
  const [procInput, setProcInput] = useState('');
  const [overrideKey, setOverrideKey] = useState('');
  const [overrideVal, setOverrideVal] = useState('');

  const s = config.settings;
  const setSettings = (fn: (prev: typeof s) => typeof s) =>
    updateConfig((prev) => ({ ...prev, settings: fn(prev.settings) }));

  const selectedLang = languagesCatalog.find((l) => l.code === config.language.mode);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
          Fine-tune how Nilesoft Shell behaves, pick your language, and customize hover tooltips — watch changes live in the left preview.
        </p>
      </div>

      <div className="space-y-5">

      {/* Software Updates (OTA via GitHub Releases) */}
      <section aria-label="Software Updates" className="gui-card space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <ArrowUpCircle size={20} style={{ color: 'var(--accent)' }} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                <span>Software Updates</span>
                <span className="gui-pill font-mono text-[10px]">
                  v{updateState.result?.currentVersion ?? '0.2.10'} · {systemStatus?.arch ?? 'x64'}
                </span>
                {updateState.checking ? (
                  <span className="gui-pill" style={{ color: 'var(--accent)', borderColor: 'color-mix(in oklab, var(--accent) 35%, var(--border-color))', background: 'var(--accent-soft)' }}>
                    <Loader2 size={11} className="animate-spin" aria-hidden="true" /> Checking…
                  </span>
                ) : updateState.result?.updateAvailable ? (
                  <span className="gui-pill" style={{ color: 'var(--status-warn)', borderColor: 'color-mix(in oklab, var(--status-warn) 35%, var(--border-color))', background: 'color-mix(in oklab, var(--status-warn) 12%, transparent)' }}>
                    v{updateState.result.latestVersion} available
                  </span>
                ) : updateState.result ? (
                  <span className="gui-pill" style={{ color: 'var(--status-ok)', borderColor: 'color-mix(in oklab, var(--status-ok) 35%, var(--border-color))', background: 'color-mix(in oklab, var(--status-ok) 12%, transparent)' }}>
                    <CheckCircle2 size={11} aria-hidden="true" /> Up to date
                  </span>
                ) : null}
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                Download and install verified updates directly from GitHub Releases in one click.
                {' '}Last checked: <strong style={{ color: 'var(--text-primary)' }}>{formatRelativeTime(updateSettings.lastCheckedAt)}</strong>.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="gui-btn shrink-0 text-xs"
            disabled={updateState.checking || updateState.installing}
            onClick={() => void checkForUpdates(true)}
          >
            {updateState.checking ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw size={14} aria-hidden="true" />
            )}
            <span>{updateState.checking ? 'Checking…' : 'Check for Updates'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-2" style={{ borderColor: 'var(--border-color)' }}>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-elevated)' }}>
            <span>
              <span className="block font-semibold" style={{ color: 'var(--text-primary)' }}>
                Auto-check for updates
              </span>
              <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Quietly check GitHub when the app starts (every 6 hours)
              </span>
            </span>
            <input
              type="checkbox"
              aria-label="Auto-check for updates"
              checked={updateSettings.autoCheck}
              onChange={(e) => void setUpdatePreferences({ autoCheck: e.target.checked })}
              className="h-4 w-4 shrink-0 accent-[var(--accent)]"
            />
          </label>

          <fieldset className="space-y-1.5">
            <legend className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Update Channel
              <InfoHint label="About Update Channel">
                <strong>Stable</strong> tracks official tagged releases (<code>v*</code>). <strong>Beta</strong> includes rolling builds published automatically from <code>main</code>.
              </InfoHint>
            </legend>
            <div className="flex gap-2">
              {[
                { id: 'stable' as const, label: 'Stable' },
                { id: 'beta' as const, label: 'Beta (Latest)' },
              ].map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  aria-pressed={updateSettings.channel === ch.id}
                  disabled={updateState.checking || updateState.installing}
                  onClick={async () => {
                    await setUpdatePreferences({ channel: ch.id, skippedVersion: null });
                    await checkForUpdates(true, ch.id);
                  }}
                  className="gui-btn flex-1 py-1.5 text-xs"
                  style={{
                    borderColor: updateSettings.channel === ch.id ? 'var(--accent)' : undefined,
                    background: updateSettings.channel === ch.id ? 'var(--accent-soft)' : undefined,
                    color: updateSettings.channel === ch.id ? 'var(--accent)' : undefined,
                  }}
                >
                  {ch.label}
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        {updateState.error && (
          <div
            className="rounded-xl border px-3.5 py-2.5 text-xs"
            style={{
              borderColor: 'color-mix(in oklab, var(--status-err) 40%, var(--border-color))',
              background: 'color-mix(in oklab, var(--status-err) 10%, transparent)',
              color: 'var(--status-err)',
            }}
          >
            {updateState.error}
          </div>
        )}

        {updateState.result?.updateAvailable && (
          <div className="gui-subcard space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  <span>{updateState.result.releaseName}</span>
                  {updateState.result.expectedSha256 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: 'var(--status-ok)' }}>
                      <ShieldCheck size={13} aria-hidden="true" /> SHA-256 verified
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {updateState.result.assetName ?? 'Windows installer'}
                  {updateState.result.assetSize ? ` · ${formatBytes(updateState.result.assetSize)}` : ''}
                  {updateState.result.publishedAt ? ` · Published ${new Date(updateState.result.publishedAt).toLocaleDateString()}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="gui-btn px-2.5 py-1.5 text-xs"
                  onClick={() => void backend.openUrl(updateState.result!.releaseUrl)}
                >
                  <ExternalLink size={13} aria-hidden="true" /> Notes
                </button>
                {!updateState.installing && updateSettings.skippedVersion !== updateState.result.latestVersion && (
                  <button
                    type="button"
                    className="gui-btn px-2.5 py-1.5 text-xs"
                    onClick={() => void skipUpdateVersion(updateState.result!.latestVersion)}
                  >
                    Skip
                  </button>
                )}
                <button
                  type="button"
                  className="gui-btn gui-btn-primary px-3.5 py-1.5 text-xs"
                  disabled={!updateState.result.assetUrl || updateState.installing}
                  onClick={() => void installAvailableUpdate()}
                >
                  <Download size={14} aria-hidden="true" />
                  <span>{updateState.installing ? 'Updating…' : 'Update & Restart'}</span>
                </button>
              </div>
            </div>

            {updateState.result.releaseNotes && (
              <pre
                className="scroller max-h-36 overflow-y-auto whitespace-pre-wrap rounded-lg border p-3 font-sans text-xs leading-relaxed"
                style={{ borderColor: 'var(--border-color)', background: 'var(--surface-input)', color: 'var(--text-muted)' }}
              >
                {updateState.result.releaseNotes.split('### SHA256 Checksums')[0].trim()}
              </pre>
            )}

            {updateState.installing && updateState.progress && (
              <UpdateProgressBar progress={updateState.progress} />
            )}
          </div>
        )}
      </section>

      {/* GUI Preferences & Developer Mode */}
      <section className="gui-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Code2 size={20} style={{ color: 'var(--accent)' }} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                Developer Mode
                <InfoHint label="About Developer Mode">
                  Unlocks the Developer tab in the top header with raw <code>.nss</code> scripts, diff viewer, 22 function namespaces, variables, loops, logs, and Windows diagnostics.
                </InfoHint>
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Optional advanced tab for power users. Leave off for the clean, no-code Simple Mode.
              </p>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              aria-label="Enable Developer Mode"
              checked={config.developerMode}
              onChange={(e) => {
                updateConfig((p) => ({ ...p, developerMode: e.target.checked }));
                notify(e.target.checked ? 'Developer Mode enabled — see Developer tab in top header.' : 'Developer Mode hidden.', 'info');
              }}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>{config.developerMode ? 'Enabled' : 'Disabled'}</span>
          </label>
        </div>

        <div className="space-y-4 border-t pt-4" style={{ borderColor: 'var(--border-color)' }}>
          <fieldset className="space-y-2.5">
            <legend className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              App Theme
              <InfoHint label="About App Theme">
                Changes the look of this app window only (including glassy dark themes). To change your right-click menu theme, open the Appearance tab.
              </InfoHint>
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {UI_THEMES.map((t) => {
                const active = uiTheme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setUiTheme(t.id)}
                    className="rounded-xl border p-2.5 text-left transition-colors hover:border-[var(--accent)]"
                    style={{
                      borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                      background: active ? 'var(--accent-soft)' : 'var(--surface-elevated)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold">{t.label}</span>
                      {t.glassy && (
                        <span
                          className="shrink-0 rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide"
                          style={{
                            background: 'color-mix(in oklab, var(--accent) 14%, transparent)',
                            color: 'var(--accent)',
                          }}
                        >
                          Glass
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                      {t.description}
                    </p>
                    <div className="mt-2 flex gap-1">
                      {t.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="h-3 flex-1 rounded-sm border"
                          style={{ background: hex, borderColor: 'rgba(255,255,255,0.18)' }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-elevated)' }}>
            <span>
              <span className="block font-semibold" style={{ color: 'var(--text-primary)' }}>
                Auto-restart Explorer on Save &amp; Apply
              </span>
              <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Automatically restarts <code>explorer.exe</code> after saving when Shell is On so theme &amp; menu changes appear immediately.
              </span>
            </span>
            <input
              type="checkbox"
              aria-label="Auto-restart Explorer on Save and Apply"
              checked={config.autoRestartExplorer !== false}
              onChange={(e) => updateConfig((p) => ({ ...p, autoRestartExplorer: e.target.checked }))}
              className="h-4 w-4 shrink-0 accent-[var(--accent)]"
            />
          </label>

          <label className="block max-w-md space-y-1">
            <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Custom Shell Install Directory (optional)
              <InfoHint label="About Custom Install Directory">
                Leave blank to auto-detect the installed folder. Only fill this in if you run a portable copy of Nilesoft Shell from a custom location.
              </InfoHint>
            </span>
            <input
              type="text"
              value={config.shellInstallDir ?? ''}
              onChange={(e) => updateConfig((p) => ({ ...p, shellInstallDir: e.target.value || null }))}
              onBlur={(e) => void refreshSystem(e.target.value || null)}
              placeholder="Auto-detect (C:\Program Files\Nilesoft Shell)"
              className="gui-input py-1.5 font-mono text-xs"
            />
          </label>
        </div>
      </section>

      {/* General & Exclusions */}
      <section className="gui-card space-y-5 p-5">
        <h2 className="text-sm font-semibold">General & Exclusions</h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <fieldset className="space-y-2">
            <legend className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Menu Priority
              <InfoHint label="About Menu Priority">
                On Windows 11, <strong>High (1)</strong> bypasses the modern compact menu so your Nilesoft Shell menu opens directly. Custom item ordering is controlled by each item&apos;s <code>pos</code> setting (<code>auto</code>, <code>top</code>, <code>middle</code>, or <code>bottom</code>).
              </InfoHint>
            </legend>
            <div className="flex gap-2">
              {[
                { val: 0, label: 'Normal (0)' },
                { val: 1, label: 'High (1)' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  aria-pressed={s.priority === opt.val}
                  onClick={() => setSettings((p) => ({ ...p, priority: opt.val }))}
                  className="gui-btn flex-1 py-1.5 text-xs"
                  style={{
                    borderColor: s.priority === opt.val ? 'var(--accent)' : undefined,
                    background: s.priority === opt.val ? 'var(--accent-soft)' : undefined,
                    color: s.priority === opt.val ? 'var(--accent)' : undefined,
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="space-y-2">
            <label htmlFor="showdelay-range" className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              <span className="inline-flex items-center gap-1">
                Submenu Open Delay
                <InfoHint label="About Submenu Open Delay">
                  How long Windows waits when you hover over a submenu before popping it open. <strong>0–200ms</strong> feels snappy; <strong>400ms</strong> is Windows default.
                </InfoHint>
              </span>
              <span className="font-mono" style={{ color: 'var(--text-primary)' }}>{s.showDelay} ms</span>
            </label>
            <input
              id="showdelay-range"
              type="range"
              min={0}
              max={4000}
              step={50}
              value={s.showDelay}
              onChange={(e) => setSettings((p) => ({ ...p, showDelay: Number(e.target.value) }))}
              className="w-full accent-[var(--accent)]"
            />
            <div className="flex flex-wrap gap-1.5">
              {DELAY_PRESETS.map((ms) => (
                <button
                  key={ms}
                  type="button"
                  onClick={() => setSettings((p) => ({ ...p, showDelay: ms }))}
                  className="rounded border px-2 py-0.5 text-[11px]"
                  style={{
                    borderColor: s.showDelay === ms ? 'var(--accent)' : 'var(--border-color)',
                    background: s.showDelay === ms ? 'var(--accent-soft)' : 'var(--surface-elevated)',
                  }}
                >
                  {ms}ms
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--border-color)' }}>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={s.exclude.explorerOnly}
              onChange={(e) => setSettings((p) => ({ ...p, exclude: { ...p.exclude, explorerOnly: e.target.checked } }))}
              className="accent-[var(--accent)]"
            />
            <span>Only change right-click menus inside Windows File Explorer</span>
          </label>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Skip in these windows
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={winInput}
                  onChange={(e) => setWinInput(e.target.value)}
                  placeholder="e.g. Notepad, CabinetWClass"
                  className="gui-input py-1 text-xs"
                />
                <button
                  type="button"
                  className="gui-btn py-1 text-xs"
                  onClick={() => {
                    if (!winInput.trim()) return;
                    setSettings((p) => ({ ...p, exclude: { ...p.exclude, windows: [...p.exclude.windows, winInput.trim()] } }));
                    setWinInput('');
                  }}
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {s.exclude.windows.map((w, idx) => (
                  <button
                    key={`${w}-${idx}`}
                    type="button"
                    onClick={() => setSettings((p) => ({ ...p, exclude: { ...p.exclude, windows: p.exclude.windows.filter((_, i) => i !== idx) } }))}
                    className="rounded-full border px-2.5 py-0.5 text-xs"
                    style={{ borderColor: 'var(--border-color)', background: 'var(--surface-elevated)' }}
                  >
                    {w} ×
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Skip in these apps
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={procInput}
                  onChange={(e) => setProcInput(e.target.value)}
                  placeholder="e.g. code.exe, chrome.exe"
                  className="gui-input py-1 text-xs"
                />
                <button
                  type="button"
                  className="gui-btn py-1 text-xs"
                  onClick={() => {
                    if (!procInput.trim()) return;
                    setSettings((p) => ({ ...p, exclude: { ...p.exclude, processes: [...p.exclude.processes, procInput.trim()] } }));
                    setProcInput('');
                  }}
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {s.exclude.processes.map((proc, idx) => (
                  <button
                    key={`${proc}-${idx}`}
                    type="button"
                    onClick={() => setSettings((p) => ({ ...p, exclude: { ...p.exclude, processes: p.exclude.processes.filter((_, i) => i !== idx) } }))}
                    className="rounded-full border px-2.5 py-0.5 text-xs"
                    style={{ borderColor: 'var(--border-color)', background: 'var(--surface-elevated)' }}
                  >
                    {proc} ×
                  </button>
                ))}
              </div>
            </div>
          </div>

          {config.developerMode && (
            <label className="block space-y-1">
              <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Custom <code>exclude.where</code> expression (Developer Mode)
              </span>
              <input
                type="text"
                value={s.exclude.customWhere ?? ''}
                onChange={(e) => setSettings((p) => ({ ...p, exclude: { ...p.exclude, customWhere: e.target.value || null } }))}
                placeholder='process.name == "myapp.exe"'
                className="gui-input py-1 font-mono text-xs"
              />
            </label>
          )}
        </div>
      </section>

      {/* Modify & New Items Rules */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="gui-card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              Modify Existing Items
              <InfoHint label="About Modify Existing Items">
                Allows your Clean Up rules to rename, hide, move, reorder, or restyle built-in Windows right-click items.
              </InfoHint>
            </h2>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={s.modify.enabled}
                onChange={(e) => setSettings((p) => ({ ...p, modify: { ...p.modify, enabled: e.target.checked } }))}
                className="accent-[var(--accent)]"
              />
              <span>Enabled</span>
            </label>
          </div>
          <fieldset className="space-y-1.5">
            <legend className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Icons for built-in Windows items
            </legend>
            <div className="flex gap-1.5 text-xs">
              {[
                { val: 0, label: 'Off' },
                { val: 1, label: 'On' },
                { val: 2, label: 'Auto' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  aria-pressed={s.modify.image === opt.val}
                  onClick={() => setSettings((p) => ({ ...p, modify: { ...p.modify, image: opt.val } }))}
                  className="gui-btn flex-1 px-2 py-1 text-xs"
                  style={{
                    borderColor: s.modify.image === opt.val ? 'var(--accent)' : undefined,
                    background: s.modify.image === opt.val ? 'var(--accent-soft)' : undefined,
                    color: s.modify.image === opt.val ? 'var(--accent)' : undefined,
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {[
              { key: 'title', label: 'Allow rename' },
              { key: 'visibility', label: 'Allow hide/remove' },
              { key: 'parent', label: 'Allow move submenu' },
              { key: 'position', label: 'Allow reorder' },
              { key: 'separator', label: 'Allow separators' },
              { key: 'auto', label: 'Auto image & group' },
            ].map((item) => (
              <label key={item.key} className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(s.modify[item.key as keyof typeof s.modify])}
                  onChange={(e) => setSettings((p) => ({ ...p, modify: { ...p.modify, [item.key]: e.target.checked } }))}
                  className="accent-[var(--accent)]"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
          <div className="space-y-1.5 border-t pt-3 text-xs" style={{ borderColor: 'var(--border-color)' }}>
            <div className="flex items-center gap-1 font-medium" style={{ color: 'var(--text-muted)' }}>
              <span>Auto Remove</span>
              <InfoHint label="About Auto Remove">
                Automatically cleans up duplicate entries, greyed-out disabled items, or leftover back-to-back divider lines.
              </InfoHint>
            </div>
            <div className="flex flex-wrap gap-4">
              {(['duplicate', 'disabled', 'separator'] as const).map((k) => (
                <label key={k} className="inline-flex cursor-pointer items-center gap-1.5 capitalize">
                  <input
                    type="checkbox"
                    checked={s.modify.remove[k]}
                    onChange={(e) => setSettings((p) => ({ ...p, modify: { ...p.modify, remove: { ...p.modify.remove, [k]: e.target.checked } } }))}
                    className="accent-[var(--accent)]"
                  />
                  <span>{k}</span>
                </label>
              ))}
            </div>
          </div>
        </section>

        <section className="gui-card space-y-4 p-5">
          <h2 className="text-sm font-semibold">New Items & Screenshots</h2>
          <div className="space-y-2 text-xs">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={s.newItems.enabled}
                onChange={(e) => setSettings((p) => ({ ...p, newItems: { ...p.newItems, enabled: e.target.checked } }))}
                className="accent-[var(--accent)]"
              />
              <span>Enable your custom menu items</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={s.newItems.image}
                onChange={(e) => setSettings((p) => ({ ...p, newItems: { ...p.newItems, image: e.target.checked } }))}
                className="accent-[var(--accent)]"
              />
              <span>Show icons next to custom items</span>
            </label>
          </div>

          {config.developerMode && (
            <div className="space-y-2.5 border-t pt-3" style={{ borderColor: 'var(--border-color)' }}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Screenshot Debugger (Dev)</span>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={s.screenshot.enabled}
                    onChange={(e) => setSettings((p) => ({ ...p, screenshot: { ...p.screenshot, enabled: e.target.checked } }))}
                    className="accent-[var(--accent)]"
                  />
                  <span>Enabled</span>
                </label>
              </div>
              <input
                type="text"
                value={s.screenshot.directory}
                onChange={(e) => setSettings((p) => ({ ...p, screenshot: { ...p.screenshot, directory: e.target.value } }))}
                placeholder="C:\Users\You\Pictures\ShellScreenshots"
                className="gui-input py-1 font-mono text-xs"
              />
            </div>
          )}
        </section>
      </div>

      {/* Tooltips */}
      <section className="gui-card space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Info size={16} style={{ color: 'var(--accent)' }} aria-hidden="true" />
            Tooltips
            <InfoHint label="About Tooltips">
              Controls the hover description cards shown inside your Windows right-click menu. Changes update immediately in the preview on the right.
            </InfoHint>
          </h2>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={s.tip.enabled}
              onChange={(e) => setSettings((p) => ({ ...p, tip: { ...p.tip, enabled: e.target.checked } }))}
              className="accent-[var(--accent)]"
            />
            <span>Enabled</span>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-xs">
            <span style={{ color: 'var(--text-muted)' }}>Width: <strong>{s.tip.width}px</strong></span>
            <input
              type="range"
              min={200}
              max={2000}
              step={20}
              value={s.tip.width}
              onChange={(e) => setSettings((p) => ({ ...p, tip: { ...p.tip, width: Number(e.target.value) } }))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span style={{ color: 'var(--text-muted)' }}>Opacity: <strong>{s.tip.opacity}%</strong></span>
            <input
              type="range"
              min={0}
              max={100}
              value={s.tip.opacity}
              onChange={(e) => setSettings((p) => ({ ...p, tip: { ...p.tip, opacity: Number(e.target.value) } }))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span style={{ color: 'var(--text-muted)' }}>Radius: <strong>{s.tip.radius}</strong></span>
            <input
              type="range"
              min={0}
              max={3}
              value={s.tip.radius}
              onChange={(e) => setSettings((p) => ({ ...p, tip: { ...p.tip, radius: Number(e.target.value) } }))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span style={{ color: 'var(--text-muted)' }}>Duration (sec, 0–10)</span>
            <input
              type="number"
              min={0}
              max={10}
              step={0.5}
              value={s.tip.time}
              onChange={(e) => setSettings((p) => ({ ...p, tip: { ...p.tip, time: Math.min(10, Math.max(0, Number(e.target.value) || 0)) } }))}
              className="gui-input py-1 text-xs"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <BoxEditor
            label="Tooltip Padding [left, top, right, bottom]"
            value={s.tip.padding}
            onChange={(next) => setSettings((p) => ({ ...p, tip: { ...p.tip, padding: next } }))}
          />
          <ColorField
            label="Tooltip Border Color"
            value={s.tip.border}
            onChange={(val) => setSettings((p) => ({ ...p, tip: { ...p.tip, border: val } }))}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TIP_STYLES.map(({ key, label, defaultPair }) => {
            const pair = s.tip.colors[key];
            return (
              <div key={key} className="gui-subcard space-y-2 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">{label}</span>
                  <button
                    type="button"
                    className="text-[11px] underline"
                    style={{ color: 'var(--accent)' }}
                    onClick={() =>
                      setSettings((p) => ({
                        ...p,
                        tip: { ...p.tip, colors: { ...p.tip.colors, [key]: pair ? null : defaultPair } },
                      }))
                    }
                  >
                    {pair ? 'Reset' : 'Customize'}
                  </button>
                </div>
                {pair && (
                  <div className="space-y-2">
                    <ColorField
                      label="Background"
                      allowAuto={false}
                      value={pair[0]}
                      onChange={(v) =>
                        setSettings((p) => ({
                          ...p,
                          tip: { ...p.tip, colors: { ...p.tip.colors, [key]: [v || defaultPair[0], pair[1]] } },
                        }))
                      }
                    />
                    <ColorField
                      label="Text"
                      allowAuto={false}
                      value={pair[1]}
                      onChange={(v) =>
                        setSettings((p) => ({
                          ...p,
                          tip: { ...p.tip, colors: { ...p.tip.colors, [key]: [pair[0], v || defaultPair[1]] } },
                        }))
                      }
                    />
                    <div
                      className="rounded px-2.5 py-1 text-[11px]"
                      style={{ background: pair[0], color: pair[1], borderRadius: s.tip.radius * 4 }}
                    >
                      {label} tooltip preview
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Localization */}
      <section className="gui-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Globe size={16} style={{ color: 'var(--accent)' }} aria-hidden="true" />
            Localization ({languagesCatalog.length} bundled packs)
            <InfoHint label="About Localization">
              Switches the language of built-in Nilesoft Shell menus and labels. Arabic (<code>ar</code>) also supports Right-to-Left layout in Appearance → Layout &amp; Tip.
            </InfoHint>
          </h2>
          {selectedLang?.rtl && (
            <span className="rounded-full px-2.5 py-0.5 text-[11px] font-medium" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
              RTL language — enable RTL in Appearance
            </span>
          )}
        </div>

        <label className="block max-w-sm space-y-1">
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Active Language Pack
          </span>
          <select
            value={config.language.mode}
            onChange={(e) => updateConfig((p) => ({ ...p, language: { ...p.language, mode: e.target.value } }))}
            className="gui-input"
          >
            <option value="auto">Auto-detect (sys.lang with English fallback)</option>
            {languagesCatalog.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name} — {lang.nativeName} ({lang.fileName})
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--border-color)' }}>
          <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Rename specific labels (optional)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[180px_minmax(0,1fr)_auto]">
            <input
              type="text"
              value={overrideKey}
              onChange={(e) => setOverrideKey(e.target.value)}
              placeholder="Key (e.g. file_manage)"
              className="gui-input py-1 font-mono text-xs"
            />
            <input
              type="text"
              value={overrideVal}
              onChange={(e) => setOverrideVal(e.target.value)}
              placeholder="Custom display text"
              className="gui-input py-1 text-xs"
            />
            <button
              type="button"
              className="gui-btn py-1 text-xs"
              onClick={() => {
                if (!overrideKey.trim()) return;
                updateConfig((p) => ({
                  ...p,
                  language: {
                    ...p.language,
                    overrides: { ...p.language.overrides, [overrideKey.trim()]: overrideVal },
                  },
                }));
                setOverrideKey('');
                setOverrideVal('');
              }}
            >
              <Plus size={13} /> Set
            </button>
          </div>
          {Object.entries(config.language.overrides).length > 0 && (
            <div className="space-y-1.5">
              {Object.entries(config.language.overrides).map(([k, v]) => (
                <div key={k} className="gui-subcard flex items-center justify-between gap-2 px-3 py-1.5 text-xs">
                  <span>
                    <code className="font-semibold">{k}</code> = &quot;{v}&quot;
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove override ${k}`}
                    className="gui-btn p-1"
                    onClick={() =>
                      updateConfig((p) => {
                        const next = { ...p.language.overrides };
                        delete next[k];
                        return { ...p, language: { ...p.language, overrides: next } };
                      })
                    }
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Restore Windows Default Context Menu */}
      <section aria-label="Restore Windows Default Context Menu" className="gui-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-start gap-3">
          <RotateCcw size={20} style={{ color: 'var(--status-err)' }} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold">Restore Windows Default Context Menu</h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              Unregisters Nilesoft Shell, removes the Windows 11 &ldquo;Show more options&rdquo; override, saves a backup snapshot, and prompts you to restart Explorer.
            </p>
          </div>
        </div>
        <button
          type="button"
          className="gui-btn shrink-0 text-xs font-semibold"
          onClick={openRestoreDefaultDialog}
          style={{
            borderColor: 'color-mix(in oklab, var(--status-err) 55%, var(--border-color))',
            background: 'color-mix(in oklab, var(--status-err) 10%, transparent)',
            color: 'var(--status-err)',
          }}
        >
          <RotateCcw size={14} aria-hidden="true" />
          <span>Restore Windows Default</span>
        </button>
      </section>
      </div>
    </div>
  );
}
