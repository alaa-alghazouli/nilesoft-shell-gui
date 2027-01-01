import { useRef, useState } from 'react';
import { CheckCircle2, Download, ShieldCheck, Upload, Plus, Trash2 } from 'lucide-react';
import { useGui } from '../state/store';
import { themePresetsCatalog, type ThemePreset } from '../lib/catalogs';
import { createDefaultTheme } from '../lib/defaults';
import { handleTabListKeyDown } from '../lib/tabKeyboard';
import { ColorField } from '../components/ColorField';
import { BoxEditor } from '../components/BoxEditor';
import { InfoHint } from '../components/InfoHint';
import type { GradientStop, StateColorMatrix, ThemeConfig } from '../types/schema';

type ThemeSection = 'presets' | 'base' | 'items' | 'frame' | 'symbols' | 'layout';
type PresetFilter = 'all' | 'glassy' | 'dark' | 'other';

const EFFECT_BADGE_MAP: Record<string | number, string> = {
  auto: 'Auto',
  0: 'Solid',
  1: 'Transparent',
  2: 'Blur',
  3: 'Acrylic',
  4: 'Mica',
  5: 'Tabbed',
};

function isGlassyPreset(preset: ThemePreset): boolean {
  const eff = preset.theme.background?.effect;
  return typeof eff === 'number' && eff >= 1 && eff <= 5;
}

function isDarkPreset(preset: ThemePreset): boolean {
  return preset.theme.dark === true;
}

export function ThemePage() {
  const { config, updateConfig, systemFonts, exportConfigJson, importConfigJson, notify } = useGui();
  const [section, setSection] = useState<ThemeSection>('presets');
  const [presetFilter, setPresetFilter] = useState<PresetFilter>('all');
  const fileRef = useRef<HTMLInputElement>(null);

  const t = config.theme;
  const setTheme = (fn: (prev: ThemeConfig) => ThemeConfig) =>
    updateConfig((prev) => ({ ...prev, theme: fn(prev.theme) }));

  const isKeepWindowsLayout =
    t.name === 'modern' &&
    t.background.effect === 3 &&
    !config.settings.modify.enabled &&
    config.settings.modify.image === 0 &&
    !config.settings.modify.auto;

  const applyKeepWindowsLayout = () => {
    const clean = createDefaultTheme();
    updateConfig((prev) => ({
      ...prev,
      theme: clean,
      settings: {
        ...prev.settings,
        modify: {
          ...prev.settings.modify,
          enabled: false,
          image: 0,
          auto: false,
          position: false,
        },
      },
    }));
    notify('Switched to Windows 11 Glass layout — matches the compact glass menu with no automatic reordering or re-iconing. Click Save & Apply to update Windows.', 'success');
  };

  const applyPreset = (preset: ThemePreset) => {
    const base = createDefaultTheme();
    setTheme(() => ({
      ...base,
      ...preset.theme,
      background: {
        ...base.background,
        ...(preset.theme.background ?? {}),
        gradient: preset.theme.background?.gradient ?? null,
      },
      item: {
        ...base.item,
        ...(preset.theme.item ?? {}),
        text: { ...base.item.text, ...(preset.theme.item?.text ?? {}) },
        back: { ...base.item.back, ...(preset.theme.item?.back ?? {}) },
        border: { ...base.item.border, ...(preset.theme.item?.border ?? {}) },
      },
      border: { ...base.border, ...(preset.theme.border ?? {}) },
      shadow: { ...base.shadow, ...(preset.theme.shadow ?? {}) },
      font: { ...base.font, ...(preset.theme.font ?? {}) },
      separator: { ...base.separator, ...(preset.theme.separator ?? {}) },
      symbol: { ...base.symbol, ...(preset.theme.symbol ?? {}) },
      image: { ...base.image, ...(preset.theme.image ?? {}) },
      layout: { ...base.layout, ...(preset.theme.layout ?? {}) },
      tipOverride: preset.theme.tipOverride ?? null,
    }));
  };

  const ensureGradient = () =>
    t.background.gradient ?? {
      enabled: false,
      mode: 'linear' as const,
      linear: [0, 1, 0, 1] as [number, number, number, number],
      radial: [0.5, 0.5, 0.7, 0.5, 0.5] as [number, number, number, number, number],
      stops: [
        { offset: 0, color: '#1e293b', opacity: 92 },
        { offset: 1, color: '#0f172a', opacity: 92 },
      ],
    };

  const updateMatrix = (
    key: 'text' | 'back' | 'border',
    field: keyof StateColorMatrix,
    val: string | null,
  ) => {
    setTheme((p) => ({
      ...p,
      item: {
        ...p.item,
        [key]: { ...p.item[key], [field]: val },
      },
    }));
  };

  const updateSymbolMatrix = (
    key: 'chevron' | 'checkmark' | 'bullet',
    field: keyof StateColorMatrix,
    val: string | null,
  ) => {
    setTheme((p) => ({
      ...p,
      symbol: {
        ...p.symbol,
        [key]: { ...(p.symbol[key] ?? {}), [field]: val },
      },
    }));
  };

  const tabs: Array<{ id: ThemeSection; label: string }> = [
    { id: 'presets', label: 'Presets' },
    { id: 'base', label: 'Background' },
    { id: 'items', label: 'Items' },
    { id: 'frame', label: 'Frame & Font' },
    { id: 'symbols', label: 'Icons' },
    { id: 'layout', label: 'Layout & Tip' },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Appearance</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Pick a look or tweak colors, transparency, borders, and fonts with a live preview.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={isKeepWindowsLayout}
            className="gui-btn text-xs"
            style={
              isKeepWindowsLayout
                ? {
                    borderColor: 'color-mix(in oklab, var(--status-ok) 45%, var(--border-color))',
                    background: 'color-mix(in oklab, var(--status-ok) 12%, transparent)',
                    color: 'var(--status-ok)',
                  }
                : undefined
            }
            onClick={applyKeepWindowsLayout}
            title="Use native System theme and turn off automatic reordering and re-iconing of built-in Windows items"
          >
            {isKeepWindowsLayout ? <CheckCircle2 size={14} /> : <ShieldCheck size={14} />}
            <span>{isKeepWindowsLayout ? 'Windows Layout Active' : 'Keep Windows Layout'}</span>
          </button>
          <button type="button" className="gui-btn text-xs" onClick={() => exportConfigJson('theme')}>
            <Download size={14} /> Export Theme
          </button>
          <button type="button" className="gui-btn text-xs" onClick={() => fileRef.current?.click()}>
            <Upload size={14} /> Import Theme
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json"
            className="visually-hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const r = new FileReader();
              r.onload = () => {
                if (typeof r.result === 'string') importConfigJson(r.result, 'theme');
              };
              r.readAsText(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Section tabs (preview stays pinned in left rail) */}
      <div role="tablist" aria-label="Theme editor sections" className="flex flex-wrap border-b" style={{ borderColor: 'var(--border-color)' }}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`theme-tab-${tab.id}`}
            aria-controls={`theme-panel-${tab.id}`}
            aria-selected={section === tab.id}
            tabIndex={section === tab.id ? 0 : -1}
            onClick={() => setSection(tab.id)}
            onKeyDown={(e) => handleTabListKeyDown(e, tabs.map((x) => x.id), tab.id, setSection, 'theme-tab-')}
            className="shrink-0 px-3 py-2.5 text-xs font-medium sm:text-sm"
            style={{ color: section === tab.id ? 'var(--accent)' : 'var(--text-muted)' }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="gui-card p-5">
        {section === 'presets' && (
          <div role="tabpanel" id="theme-panel-presets" aria-labelledby="theme-tab-presets" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter menu theme presets">
                {(
                  [
                    { id: 'all', label: `All (${themePresetsCatalog.length})` },
                    { id: 'glassy', label: `Glassy (${themePresetsCatalog.filter(isGlassyPreset).length})` },
                    { id: 'dark', label: `Dark (${themePresetsCatalog.filter(isDarkPreset).length})` },
                    { id: 'other', label: 'Light & Classic' },
                  ] as Array<{ id: PresetFilter; label: string }>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={presetFilter === f.id}
                    onClick={() => setPresetFilter(f.id)}
                    className="rounded-full border px-3 py-1 text-xs font-medium transition-colors"
                    style={{
                      borderColor: presetFilter === f.id ? 'var(--accent)' : 'var(--border-color)',
                      background: presetFilter === f.id ? 'var(--accent-soft)' : 'var(--surface-elevated)',
                      color: presetFilter === f.id ? 'var(--accent)' : 'var(--text-muted)',
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Click any card to preview live on the left
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {themePresetsCatalog
                .filter((p) => {
                  if (presetFilter === 'glassy') return isGlassyPreset(p);
                  if (presetFilter === 'dark') return isDarkPreset(p);
                  if (presetFilter === 'other') return p.theme.dark === false;
                  return true;
                })
                .map((preset) => {
                  const active = t.presetId === preset.id;
                  const eff = preset.theme.background?.effect ?? 'auto';
                  const effLabel = EFFECT_BADGE_MAP[eff] ?? 'Auto';
                  const glassy = isGlassyPreset(preset);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => applyPreset(preset)}
                      className="rounded-xl border p-4 text-left transition-colors hover:border-[var(--accent)]"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                        background: active ? 'var(--accent-soft)' : 'var(--surface-elevated)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold">{preset.label}</span>
                        <div className="flex shrink-0 items-center gap-1">
                          <span
                            className="rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                            style={{
                              background: glassy
                                ? 'color-mix(in oklab, var(--accent) 14%, transparent)'
                                : 'var(--surface-panel)',
                              color: glassy ? 'var(--accent)' : 'var(--text-muted)',
                            }}
                          >
                            {effLabel}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                        {preset.description}
                      </p>
                      <div className="mt-3 flex gap-1.5">
                        <span
                          className="h-4 w-8 rounded border"
                          style={{
                            background:
                              preset.theme.background?.color === 'auto'
                                ? '#334155'
                                : preset.theme.background?.color || '#334155',
                            borderColor: 'rgba(255,255,255,0.2)',
                          }}
                        />
                        <span
                          className="h-4 w-8 rounded border"
                          style={{
                            background: preset.theme.item?.back?.select || '#2563eb',
                            borderColor: 'rgba(255,255,255,0.2)',
                          }}
                        />
                        <span
                          className="h-4 w-8 rounded border"
                          style={{
                            background:
                              preset.theme.item?.border?.select ||
                              preset.theme.border?.color ||
                              '#64748b',
                            borderColor: 'rgba(255,255,255,0.2)',
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        {section === 'base' && (
          <div role="tabpanel" aria-labelledby="theme-tab-base" className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="space-y-1">
                <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Base Theme
                  <InfoHint label="About Base Theme">
                    Selects the built-in foundation style (<em>modern</em> for rounded Windows 11 menus, <em>classic</em> for sharp Win32 menus, or <em>white/black</em>).
                  </InfoHint>
                </span>
                <select value={t.name} onChange={(e) => setTheme((p) => ({ ...p, name: e.target.value }))} className="gui-input">
                  {['modern', 'classic', 'white', 'black', 'auto'].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Dark Mode
                  <InfoHint label="About Dark Mode">
                    Follows your Windows light/dark theme automatically, or locks your context menu to Dark or Light.
                  </InfoHint>
                </span>
                <select
                  value={t.dark === 'auto' ? 'auto' : String(t.dark)}
                  onChange={(e) => setTheme((p) => ({ ...p, dark: e.target.value === 'auto' ? 'auto' : e.target.value === 'true' }))}
                  className="gui-input"
                >
                  <option value="auto">Auto (follow Windows)</option>
                  <option value="true">Dark</option>
                  <option value="false">Light</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  View Density
                  <InfoHint label="About View Density">
                    Adjusts row spacing and height across every menu — <em>compact</em> fits more items, <em>large/wide</em> gives extra breathing room.
                  </InfoHint>
                </span>
                <select value={t.view} onChange={(e) => setTheme((p) => ({ ...p, view: e.target.value }))} className="gui-input">
                  {['auto', 'compact', 'small', 'medium', 'large', 'wide'].map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-2 lg:grid-cols-4" style={{ borderColor: 'var(--border-color)' }}>
              <ColorField
                label="Background Color"
                value={t.background.color === 'auto' ? null : t.background.color}
                onChange={(v) => setTheme((p) => ({ ...p, background: { ...p.background, color: v || 'auto' } }))}
              />
              <ColorField
                label="Tint Color"
                value={t.background.tintColor}
                onChange={(v) => setTheme((p) => ({ ...p, background: { ...p.background, tintColor: v } }))}
              />
              <label className="space-y-1 text-xs">
                <span style={{ color: 'var(--text-muted)' }}>
                  Opacity: <strong>{t.background.opacity === 'auto' ? 'auto' : `${t.background.opacity}%`}</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={t.background.opacity === 'auto' ? 88 : t.background.opacity}
                  onChange={(e) => setTheme((p) => ({ ...p, background: { ...p.background, opacity: Number(e.target.value) } }))}
                  className="w-full accent-[var(--accent)]"
                />
                <button
                  type="button"
                  className="text-[11px] underline"
                  style={{ color: 'var(--accent)' }}
                  onClick={() => setTheme((p) => ({ ...p, background: { ...p.background, opacity: 'auto' } }))}
                >
                  Set auto
                </button>
              </label>
              <label className="space-y-1 text-xs">
                <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                  Backdrop Effect
                  <InfoHint label="About Backdrop Effect">
                    <strong>Solid</strong> uses a flat color. <strong>Transparent</strong> reveals the desktop. <strong>Blur</strong> adds frosted blur. <strong>Acrylic</strong>, <strong>Mica</strong>, and <strong>Tabbed</strong> use Windows 11 glass surfaces.
                  </InfoHint>
                </span>
                <select
                  value={String(t.background.effect)}
                  onChange={(e) => setTheme((p) => ({ ...p, background: { ...p.background, effect: e.target.value === 'auto' ? 'auto' : Number(e.target.value) } }))}
                  className="gui-input py-1.5 text-xs"
                >
                  <option value="auto">Auto</option>
                  <option value="0">0 — Solid (disable)</option>
                  <option value="1">1 — Transparent</option>
                  <option value="2">2 — Blur</option>
                  <option value="3">3 — Acrylic</option>
                  <option value="4">4 — Mica (Win11)</option>
                  <option value="5">5 — Tabbed (Win11)</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Background Texture Image (optional path)</span>
              <input
                type="text"
                value={t.background.image ?? ''}
                onChange={(e) => setTheme((p) => ({ ...p, background: { ...p.background, image: e.target.value || null } }))}
                placeholder="assets/texture.png"
                className="gui-input py-1.5 font-mono text-xs"
              />
            </label>

            {/* Gradient editor */}
            <div className="gui-subcard space-y-3 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Background Gradient</h3>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={Boolean(t.background.gradient?.enabled)}
                    onChange={(e) =>
                      setTheme((p) => ({
                        ...p,
                        background: {
                          ...p.background,
                          gradient: { ...ensureGradient(), enabled: e.target.checked },
                        },
                      }))
                    }
                    className="accent-[var(--accent)]"
                  />
                  <span>Enable Gradient</span>
                </label>
              </div>
              {t.background.gradient?.enabled && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {(['linear', 'radial'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={t.background.gradient?.mode === m}
                        onClick={() =>
                          setTheme((p) => ({
                            ...p,
                            background: { ...p.background, gradient: { ...ensureGradient(), mode: m } },
                          }))
                        }
                        className="gui-btn py-1 text-xs capitalize"
                        style={{
                          borderColor: t.background.gradient?.mode === m ? 'var(--accent)' : undefined,
                          background: t.background.gradient?.mode === m ? 'var(--accent-soft)' : undefined,
                        }}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  {/* Gradient coordinates */}
                  {t.background.gradient.mode === 'linear' ? (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
                      {(['x1', 'y1', 'x2', 'y2'] as const).map((axis, idx) => (
                        <label key={axis} className="space-y-1">
                          <span style={{ color: 'var(--text-muted)' }}>Linear <code>{axis}</code></span>
                          <input
                            type="number"
                            step={0.1}
                            value={t.background.gradient?.linear[idx] ?? 0}
                            onChange={(e) => {
                              const g = ensureGradient();
                              const next = [...g.linear] as [number, number, number, number];
                              next[idx] = Number(e.target.value) || 0;
                              setTheme((p) => ({ ...p, background: { ...p.background, gradient: { ...g, linear: next } } }));
                            }}
                            className="gui-input py-1 font-mono text-xs"
                          />
                        </label>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 text-xs">
                      {(['cx', 'cy', 'r', 'fx', 'fy'] as const).map((axis, idx) => (
                        <label key={axis} className="space-y-1">
                          <span style={{ color: 'var(--text-muted)' }}>Radial <code>{axis}</code></span>
                          <input
                            type="number"
                            step={0.1}
                            value={t.background.gradient?.radial[idx] ?? 0}
                            onChange={(e) => {
                              const g = ensureGradient();
                              const next = [...g.radial] as [number, number, number, number, number];
                              next[idx] = Number(e.target.value) || 0;
                              setTheme((p) => ({ ...p, background: { ...p.background, gradient: { ...g, radial: next } } }));
                            }}
                            className="gui-input py-1 font-mono text-xs"
                          />
                        </label>
                      ))}
                    </div>
                  )}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span style={{ color: 'var(--text-muted)' }}>Color Stops</span>
                      <button
                        type="button"
                        className="gui-btn px-2 py-1 text-[11px]"
                        onClick={() => {
                          const g = ensureGradient();
                          setTheme((p) => ({
                            ...p,
                            background: {
                              ...p.background,
                              gradient: { ...g, stops: [...g.stops, { offset: 0.5, color: '#2563eb', opacity: 85 }] },
                            },
                          }));
                        }}
                      >
                        <Plus size={12} /> Add Stop
                      </button>
                    </div>
                    {t.background.gradient.stops.map((st, idx) => {
                      const updateStop = (patch: Partial<GradientStop>) => {
                        const g = ensureGradient();
                        const stops = g.stops.map((s, i) => (i === idx ? { ...s, ...patch } : s));
                        setTheme((p) => ({ ...p, background: { ...p.background, gradient: { ...g, stops } } }));
                      };
                      return (
                        <div key={idx} className="grid grid-cols-[1fr_90px_90px_auto] items-end gap-2">
                          <ColorField label={`Stop ${idx + 1}`} allowAuto={false} value={st.color} onChange={(v) => updateStop({ color: v || '#000000' })} />
                          <label className="space-y-1 text-[11px]">
                            <span style={{ color: 'var(--text-muted)' }}>Offset (0-1)</span>
                            <input type="number" min={0} max={1} step={0.05} value={st.offset} onChange={(e) => updateStop({ offset: Number(e.target.value) })} className="gui-input py-1 text-xs" />
                          </label>
                          <label className="space-y-1 text-[11px]">
                            <span style={{ color: 'var(--text-muted)' }}>Opacity %</span>
                            <input type="number" min={0} max={100} value={st.opacity} onChange={(e) => updateStop({ opacity: Number(e.target.value) })} className="gui-input py-1 text-xs" />
                          </label>
                          <button
                            type="button"
                            className="gui-btn p-2"
                            aria-label={`Remove stop ${idx + 1}`}
                            disabled={t.background.gradient!.stops.length <= 2}
                            onClick={() => {
                              const g = ensureGradient();
                              setTheme((p) => ({
                                ...p,
                                background: { ...p.background, gradient: { ...g, stops: g.stops.filter((_, i) => i !== idx) } },
                              }));
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {section === 'items' && (
          <div role="tabpanel" aria-labelledby="theme-tab-items" className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <label className="space-y-1 text-xs">
                <span style={{ color: 'var(--text-muted)' }}>Item Opacity: <strong>{t.item.opacity ?? 100}%</strong></span>
                <input type="range" min={10} max={100} value={t.item.opacity ?? 100} onChange={(e) => setTheme((p) => ({ ...p, item: { ...p.item, opacity: Number(e.target.value) } }))} className="w-full accent-[var(--accent)]" />
              </label>
              <label className="space-y-1 text-xs">
                <span style={{ color: 'var(--text-muted)' }}>Corner Radius: <strong>{t.item.radius ?? 2}</strong></span>
                <input type="range" min={0} max={3} value={t.item.radius ?? 2} onChange={(e) => setTheme((p) => ({ ...p, item: { ...p.item, radius: Number(e.target.value) } }))} className="w-full accent-[var(--accent)]" />
              </label>
              <label className="space-y-1 text-xs">
                <span style={{ color: 'var(--text-muted)' }}>Access Key Prefix</span>
                <select value={t.item.prefix ?? 'auto'} onChange={(e) => setTheme((p) => ({ ...p, item: { ...p.item, prefix: e.target.value } }))} className="gui-input py-1 text-xs">
                  <option value="auto">Auto</option>
                  <option value="0">0 — Hide</option>
                  <option value="1">1 — Show</option>
                  <option value="2">2 — Ignore</option>
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span style={{ color: 'var(--text-muted)' }}>Text Align</span>
                <select value={t.item.text.align ?? 'auto'} onChange={(e) => setTheme((p) => ({ ...p, item: { ...p.item, text: { ...p.item.text, align: e.target.value } } }))} className="gui-input py-1 text-xs">
                  <option value="auto">Auto</option>
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </label>
            </div>

            <div className="space-y-4">
              {(['text', 'back', 'border'] as const).map((group) => (
                <div key={group} className="gui-subcard space-y-3 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                    Item {group} colors
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <ColorField label="Normal" value={t.item[group].normal} onChange={(v) => updateMatrix(group, 'normal', v)} />
                    <ColorField label="Normal Disabled" value={t.item[group].normalDisabled} onChange={(v) => updateMatrix(group, 'normalDisabled', v)} />
                    <ColorField label="Hover / Select" value={t.item[group].select} onChange={(v) => updateMatrix(group, 'select', v)} />
                    <ColorField label="Select Disabled" value={t.item[group].selectDisabled} onChange={(v) => updateMatrix(group, 'selectDisabled', v)} />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <BoxEditor
                label="Item Padding [left, top, right, bottom]"
                value={t.item.padding ?? [10, 6, 10, 6]}
                onChange={(next) => setTheme((p) => ({ ...p, item: { ...p.item, padding: next } }))}
              />
              <BoxEditor
                label="Item Margin [left, top, right, bottom]"
                value={t.item.margin ?? [2, 1, 2, 1]}
                onChange={(next) => setTheme((p) => ({ ...p, item: { ...p.item, margin: next } }))}
              />
            </div>
          </div>
        )}

        {section === 'frame' && (
          <div role="tabpanel" aria-labelledby="theme-tab-frame" className="space-y-5">
            <div className="gui-subcard space-y-3 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Outer Border</h3>
                <label className="inline-flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={t.border.enabled} onChange={(e) => setTheme((p) => ({ ...p, border: { ...p.border, enabled: e.target.checked } }))} className="accent-[var(--accent)]" />
                  Enabled
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <label className="space-y-1 text-xs">
                  <span style={{ color: 'var(--text-muted)' }}>Size: <strong>{t.border.size}px</strong></span>
                  <input type="range" min={0} max={10} value={t.border.size} onChange={(e) => setTheme((p) => ({ ...p, border: { ...p.border, size: Number(e.target.value) } }))} className="w-full accent-[var(--accent)]" />
                </label>
                <label className="space-y-1 text-xs">
                  <span style={{ color: 'var(--text-muted)' }}>Radius: <strong>{t.border.radius ?? 2}</strong></span>
                  <input type="range" min={0} max={3} value={t.border.radius ?? 2} onChange={(e) => setTheme((p) => ({ ...p, border: { ...p.border, radius: Number(e.target.value) } }))} className="w-full accent-[var(--accent)]" />
                </label>
                <label className="space-y-1 text-xs">
                  <span style={{ color: 'var(--text-muted)' }}>Opacity: <strong>{t.border.opacity ?? 100}%</strong></span>
                  <input type="range" min={0} max={100} value={t.border.opacity ?? 100} onChange={(e) => setTheme((p) => ({ ...p, border: { ...p.border, opacity: Number(e.target.value) } }))} className="w-full accent-[var(--accent)]" />
                </label>
                <ColorField label="Color" value={t.border.color} onChange={(v) => setTheme((p) => ({ ...p, border: { ...p.border, color: v } }))} />
              </div>
              <BoxEditor label="Border Padding" value={t.border.padding ?? [4, 4, 4, 4]} onChange={(next) => setTheme((p) => ({ ...p, border: { ...p.border, padding: next } }))} />
            </div>

            <div className="gui-subcard space-y-3 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Shadow</h3>
                <label className="inline-flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={t.shadow.enabled} onChange={(e) => setTheme((p) => ({ ...p, shadow: { ...p.shadow, enabled: e.target.checked } }))} className="accent-[var(--accent)]" />
                  Enabled
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <label className="space-y-1 text-xs">
                  <span style={{ color: 'var(--text-muted)' }}>Size: <strong>{t.shadow.size}</strong></span>
                  <input type="range" min={0} max={30} value={t.shadow.size} onChange={(e) => setTheme((p) => ({ ...p, shadow: { ...p.shadow, size: Number(e.target.value) } }))} className="w-full accent-[var(--accent)]" />
                </label>
                <label className="space-y-1 text-xs">
                  <span style={{ color: 'var(--text-muted)' }}>Offset: <strong>{t.shadow.offset ?? 4}</strong></span>
                  <input type="range" min={0} max={30} value={t.shadow.offset ?? 4} onChange={(e) => setTheme((p) => ({ ...p, shadow: { ...p.shadow, offset: Number(e.target.value) } }))} className="w-full accent-[var(--accent)]" />
                </label>
                <label className="space-y-1 text-xs">
                  <span style={{ color: 'var(--text-muted)' }}>Opacity: <strong>{t.shadow.opacity ?? 40}%</strong></span>
                  <input type="range" min={0} max={100} value={t.shadow.opacity ?? 40} onChange={(e) => setTheme((p) => ({ ...p, shadow: { ...p.shadow, opacity: Number(e.target.value) } }))} className="w-full accent-[var(--accent)]" />
                </label>
                <ColorField label="Color" value={t.shadow.color} onChange={(v) => setTheme((p) => ({ ...p, shadow: { ...p.shadow, color: v } }))} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="gui-subcard space-y-3 p-4">
                <h3 className="text-sm font-semibold">Typography</h3>
                <label className="block space-y-1 text-xs">
                  <span style={{ color: 'var(--text-muted)' }}>Font Family</span>
                  <select value={t.font.name ?? ''} onChange={(e) => setTheme((p) => ({ ...p, font: { ...p.font, name: e.target.value || null } }))} className="gui-input py-1.5 text-xs">
                    <option value="">System Default</option>
                    {systemFonts.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </label>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Size (≥6)</span>
                    <input type="number" min={6} max={36} value={t.font.size ?? 13} onChange={(e) => setTheme((p) => ({ ...p, font: { ...p.font, size: Number(e.target.value) } }))} className="gui-input py-1 text-xs" />
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Weight (1-9)</span>
                    <input type="number" min={1} max={9} value={t.font.weight ?? 4} onChange={(e) => setTheme((p) => ({ ...p, font: { ...p.font, weight: Number(e.target.value) } }))} className="gui-input py-1 text-xs" />
                  </label>
                  <label className="flex items-end gap-2 pb-1.5">
                    <input type="checkbox" checked={Boolean(t.font.italic)} onChange={(e) => setTheme((p) => ({ ...p, font: { ...p.font, italic: e.target.checked } }))} className="accent-[var(--accent)]" />
                    <span>Italic</span>
                  </label>
                </div>
              </div>

              <div className="gui-subcard space-y-3 p-4">
                <h3 className="text-sm font-semibold">Separator</h3>
                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1 text-xs">
                    <span style={{ color: 'var(--text-muted)' }}>Thickness</span>
                    <input type="number" min={0} max={40} value={t.separator.size ?? 1} onChange={(e) => setTheme((p) => ({ ...p, separator: { ...p.separator, size: Number(e.target.value) } }))} className="gui-input py-1 text-xs" />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span style={{ color: 'var(--text-muted)' }}>Opacity %</span>
                    <input type="number" min={0} max={100} value={t.separator.opacity ?? 100} onChange={(e) => setTheme((p) => ({ ...p, separator: { ...p.separator, opacity: Number(e.target.value) } }))} className="gui-input py-1 text-xs" />
                  </label>
                  <ColorField label="Color" value={t.separator.color} onChange={(v) => setTheme((p) => ({ ...p, separator: { ...p.separator, color: v } }))} />
                </div>
                <BoxEditor label="Separator Margin" value={t.separator.margin ?? [8, 4, 8, 4]} onChange={(next) => setTheme((p) => ({ ...p, separator: { ...p.separator, margin: next } }))} />
              </div>
            </div>
          </div>
        )}

        {section === 'symbols' && (
          <div role="tabpanel" aria-labelledby="theme-tab-symbols" className="space-y-5">
            <div className="gui-subcard space-y-3 p-4">
              <h3 className="text-sm font-semibold">Icons &amp; SVG Colors</h3>
              <div className="flex flex-wrap gap-4 text-xs">
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={t.image.enabled} onChange={(e) => setTheme((p) => ({ ...p, image: { ...p.image, enabled: e.target.checked } }))} className="accent-[var(--accent)]" />
                  Enable images
                </label>
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={t.image.scale} onChange={(e) => setTheme((p) => ({ ...p, image: { ...p.image, scale: e.target.checked } }))} className="accent-[var(--accent)]" />
                  Scale images
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <ColorField
                    key={i}
                    label={`SVG Color ${i + 1}`}
                    value={t.image.colors[i] ?? null}
                    onChange={(v) => {
                      const next = [...t.image.colors];
                      while (next.length <= i) next.push('auto');
                      next[i] = v || 'auto';
                      setTheme((p) => ({ ...p, image: { ...p.image, colors: next } }));
                    }}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                <label className="space-y-1">
                  <span style={{ color: 'var(--text-muted)' }}>Display / Align</span>
                  <select value={t.image.align} onChange={(e) => setTheme((p) => ({ ...p, image: { ...p.image, align: Number(e.target.value) } }))} className="gui-input py-1 text-xs">
                    <option value={0}>0 — Check only</option>
                    <option value={1}>1 — Image only</option>
                    <option value={2}>2 — Both</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span style={{ color: 'var(--text-muted)' }}>Size (px)</span>
                  <input type="number" min={10} max={64} value={t.image.size ?? 16} onChange={(e) => setTheme((p) => ({ ...p, image: { ...p.image, size: Number(e.target.value) } }))} className="gui-input py-1 text-xs" />
                </label>
                <label className="space-y-1">
                  <span style={{ color: 'var(--text-muted)' }}>Gap (px)</span>
                  <input type="number" min={0} max={32} value={t.image.gap ?? 10} onChange={(e) => setTheme((p) => ({ ...p, image: { ...p.image, gap: Number(e.target.value) } }))} className="gui-input py-1 text-xs" />
                </label>
                <label className="space-y-1">
                  <span style={{ color: 'var(--text-muted)' }}>Glyph Font</span>
                  <input type="text" value={t.image.glyph ?? ''} placeholder="Segoe Fluent Icons" onChange={(e) => setTheme((p) => ({ ...p, image: { ...p.image, glyph: e.target.value || null } }))} className="gui-input py-1 text-xs" />
                </label>
              </div>
            </div>

            <div className="gui-subcard space-y-3 p-4">
              <h3 className="text-sm font-semibold">Global Symbol Colors</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <ColorField label="Normal" value={t.symbol.normal} onChange={(v) => setTheme((p) => ({ ...p, symbol: { ...p.symbol, normal: v } }))} />
                <ColorField label="Normal Disabled" value={t.symbol.normalDisabled} onChange={(v) => setTheme((p) => ({ ...p, symbol: { ...p.symbol, normalDisabled: v } }))} />
                <ColorField label="Select" value={t.symbol.select} onChange={(v) => setTheme((p) => ({ ...p, symbol: { ...p.symbol, select: v } }))} />
                <ColorField label="Select Disabled" value={t.symbol.selectDisabled} onChange={(v) => setTheme((p) => ({ ...p, symbol: { ...p.symbol, selectDisabled: v } }))} />
              </div>
            </div>

            {(['chevron', 'checkmark', 'bullet'] as const).map((sym) => (
              <div key={sym} className="gui-subcard space-y-3 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                  Override: {sym}
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <ColorField label="Normal" value={t.symbol[sym]?.normal} onChange={(v) => updateSymbolMatrix(sym, 'normal', v)} />
                  <ColorField label="Normal Disabled" value={t.symbol[sym]?.normalDisabled} onChange={(v) => updateSymbolMatrix(sym, 'normalDisabled', v)} />
                  <ColorField label="Select" value={t.symbol[sym]?.select} onChange={(v) => updateSymbolMatrix(sym, 'select', v)} />
                  <ColorField label="Select Disabled" value={t.symbol[sym]?.selectDisabled} onChange={(v) => updateSymbolMatrix(sym, 'selectDisabled', v)} />
                </div>
              </div>
            ))}
          </div>
        )}

        {section === 'layout' && (
          <div role="tabpanel" aria-labelledby="theme-tab-layout" className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="space-y-1 text-xs">
                <span style={{ color: 'var(--text-muted)' }}>Menu Width (px, optional)</span>
                <input
                  type="number"
                  min={160}
                  max={600}
                  value={t.layout.width ?? ''}
                  placeholder="auto"
                  onChange={(e) => setTheme((p) => ({ ...p, layout: { ...p.layout, width: e.target.value ? Number(e.target.value) : null } }))}
                  className="gui-input py-1.5 text-xs"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span style={{ color: 'var(--text-muted)' }}>Submenu Popup Align (-20 to 20): <strong>{t.layout.popupAlign}</strong></span>
                <input
                  type="range"
                  min={-20}
                  max={20}
                  value={t.layout.popupAlign}
                  onChange={(e) => setTheme((p) => ({ ...p, layout: { ...p.layout, popupAlign: Number(e.target.value) } }))}
                  className="w-full accent-[var(--accent)]"
                />
              </label>
              <label className="flex items-center gap-2 pt-5 text-sm">
                <input
                  type="checkbox"
                  checked={t.layout.rtl}
                  onChange={(e) => setTheme((p) => ({ ...p, layout: { ...p.layout, rtl: e.target.checked } }))}
                  className="accent-[var(--accent)]"
                />
                <span>Right-to-Left Layout (<code>layout.rtl</code>)</span>
              </label>
            </div>

            <div className="gui-subcard space-y-3 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">Custom Tooltip Style for This Theme</h3>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Optional override of global tooltip settings specifically for this theme.
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={Boolean(t.tipOverride)}
                    onChange={(e) =>
                      setTheme((p) => ({
                        ...p,
                        tipOverride: e.target.checked ? structuredClone(config.settings.tip) : null,
                      }))
                    }
                    className="accent-[var(--accent)]"
                  />
                  <span>Override</span>
                </label>
              </div>
              {t.tipOverride && (
                <div className="space-y-4 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={t.tipOverride.enabled}
                        onChange={(e) =>
                          setTheme((p) => ({
                            ...p,
                            tipOverride: p.tipOverride ? { ...p.tipOverride, enabled: e.target.checked } : null,
                          }))
                        }
                        className="accent-[var(--accent)]"
                      />
                      <span>Tooltips Enabled</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <label className="space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Max Width</span>
                      <input
                        type="number"
                        min={200}
                        max={2000}
                        value={t.tipOverride.width}
                        onChange={(e) => setTheme((p) => ({ ...p, tipOverride: p.tipOverride ? { ...p.tipOverride, width: Math.min(2000, Math.max(200, Number(e.target.value) || 200)) } : null }))}
                        className="gui-input py-1 text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Duration (s)</span>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        step={0.5}
                        value={t.tipOverride.time}
                        onChange={(e) => setTheme((p) => ({ ...p, tipOverride: p.tipOverride ? { ...p.tipOverride, time: Math.min(10, Math.max(0, Number(e.target.value) || 0)) } : null }))}
                        className="gui-input py-1 text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Opacity ({t.tipOverride.opacity}%)</span>
                      <input type="range" min={0} max={100} value={t.tipOverride.opacity} onChange={(e) => setTheme((p) => ({ ...p, tipOverride: p.tipOverride ? { ...p.tipOverride, opacity: Number(e.target.value) } : null }))} className="w-full accent-[var(--accent)]" />
                    </label>
                    <label className="space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Radius ({t.tipOverride.radius})</span>
                      <input type="range" min={0} max={3} value={t.tipOverride.radius} onChange={(e) => setTheme((p) => ({ ...p, tipOverride: p.tipOverride ? { ...p.tipOverride, radius: Number(e.target.value) } : null }))} className="w-full accent-[var(--accent)]" />
                    </label>
                    <ColorField label="Border" value={t.tipOverride.border} onChange={(v) => setTheme((p) => ({ ...p, tipOverride: p.tipOverride ? { ...p.tipOverride, border: v } : null }))} />
                  </div>
                  <BoxEditor
                    label="Tooltip Padding"
                    value={t.tipOverride.padding}
                    onChange={(next) => setTheme((p) => ({ ...p, tipOverride: p.tipOverride ? { ...p.tipOverride, padding: next } : null }))}
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {(['default', 'primary', 'info', 'success', 'warning', 'danger'] as const).map((styleKey) => {
                      const pair = t.tipOverride?.colors[styleKey] ?? ['#1e293b', '#f8fafc'];
                      return (
                        <div key={styleKey} className="rounded-lg border p-2.5 space-y-2" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}>
                          <div className="text-[11px] font-semibold capitalize">{styleKey}</div>
                          <div className="grid grid-cols-2 gap-2">
                            <ColorField
                              label="BG"
                              value={pair[0]}
                              onChange={(v) =>
                                setTheme((p) => {
                                  if (!p.tipOverride) return p;
                                  const nextColors = { ...p.tipOverride.colors };
                                  nextColors[styleKey] = v ? [v, pair[1]] : null;
                                  return { ...p, tipOverride: { ...p.tipOverride, colors: nextColors } };
                                })
                              }
                            />
                            <ColorField
                              label="Text"
                              value={pair[1]}
                              onChange={(v) =>
                                setTheme((p) => {
                                  if (!p.tipOverride) return p;
                                  const nextColors = { ...p.tipOverride.colors };
                                  nextColors[styleKey] = v ? [pair[0], v] : null;
                                  return { ...p, tipOverride: { ...p.tipOverride, colors: nextColors } };
                                })
                              }
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
