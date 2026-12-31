import { useState } from 'react';
import { fsoCatalog } from '../lib/catalogs';
import type { ConditionConfig } from '../types/schema';

interface ConditionPickerProps {
  value: ConditionConfig;
  onChange: (next: ConditionConfig) => void;
  developerMode?: boolean;
}

const MODES = [
  { id: 'none', label: 'No selection (empty space)' },
  { id: 'single', label: 'Single item' },
  { id: 'multi_unique', label: 'Multiple (same type)' },
  { id: 'multi_single', label: 'Multiple (same extension)' },
  { id: 'multiple', label: 'Any selection (1+)' },
];

const GROUPS = ['object', 'background', 'drive', 'namespace', 'window'] as const;

export function ConditionPicker({ value, onChange, developerMode = false }: ConditionPickerProps) {
  const [extInput, setExtInput] = useState('');

  const toggleType = (fsoValue: string) => {
    const isInc = value.types.includes(fsoValue);
    const isExc = value.excludeTypes.includes(fsoValue);
    if (!isInc && !isExc) {
      onChange({ ...value, types: [...value.types, fsoValue] });
    } else if (isInc) {
      onChange({
        ...value,
        types: value.types.filter((t) => t !== fsoValue),
        excludeTypes: [...value.excludeTypes, fsoValue],
      });
    } else {
      onChange({
        ...value,
        excludeTypes: value.excludeTypes.filter((t) => t !== fsoValue),
      });
    }
  };

  const addExt = () => {
    const raw = extInput.trim();
    if (!raw) return;
    if (raw.startsWith('!')) {
      const clean = raw.slice(1).trim();
      const norm = clean.startsWith('.') ? clean : `.${clean}`;
      if (!value.excludeExtensions.includes(norm)) {
        onChange({ ...value, excludeExtensions: [...value.excludeExtensions, norm] });
      }
    } else {
      const norm = raw.startsWith('.') ? raw : `.${raw}`;
      if (!value.extensions.includes(norm)) {
        onChange({ ...value, extensions: [...value.extensions, norm] });
      }
    }
    setExtInput('');
  };

  return (
    <div className="space-y-4">
      {/* Selection Mode */}
      <div className="space-y-1.5">
        <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
          How many items selected
        </span>
        <div className="flex flex-wrap gap-1.5">
          {MODES.map((m) => {
            const active = (value.mode || 'none') === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ ...value, mode: m.id === 'none' ? null : m.id })}
                className="rounded-full border px-3 py-1 text-xs font-medium transition-colors"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                  background: active ? 'var(--accent-soft)' : 'var(--surface-panel)',
                  color: active ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Modifiers */}
      <fieldset className="space-y-1.5">
        <legend className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
          Quick Modifiers
        </legend>
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { key: 'holdShift', label: 'Hold Shift' },
            { key: 'holdCtrl', label: 'Hold Ctrl' },
            { key: 'holdAlt', label: 'Hold Alt' },
            { key: 'desktopOnly', label: 'Desktop only' },
            { key: 'explorerOnly', label: 'Explorer only' },
          ].map((mod) => {
            const checked = Boolean(value[mod.key as keyof ConditionConfig]);
            return (
              <label key={mod.key} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1" style={{ borderColor: checked ? 'var(--accent)' : 'var(--border-color)', background: checked ? 'var(--accent-soft)' : 'var(--surface-panel)' }}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => onChange({ ...value, [mod.key]: e.target.checked })}
                  className="accent-[var(--accent)]"
                />
                <span>{mod.label}</span>
              </label>
            );
          })}
          <button
            type="button"
            aria-pressed={value.desktopOnly && value.types.length === 1 && value.types[0] === 'back'}
            onClick={() =>
              onChange({
                ...value,
                types: ['back'],
                excludeTypes: [],
                desktopOnly: true,
              })
            }
            className="rounded-full border px-3 py-1 font-medium transition-colors"
            style={{
              borderColor:
                value.desktopOnly && value.types.length === 1 && value.types[0] === 'back'
                  ? 'var(--accent)'
                  : 'var(--border-color)',
              background:
                value.desktopOnly && value.types.length === 1 && value.types[0] === 'back'
                  ? 'var(--accent-soft)'
                  : 'var(--surface-panel)',
              color:
                value.desktopOnly && value.types.length === 1 && value.types[0] === 'back'
                  ? 'var(--accent)'
                  : 'var(--text-primary)',
            }}
            title="Show only when right-clicking empty space on the Desktop (compiles to type=&quot;back&quot; where=(wnd.is_desktop))"
          >
            Desktop empty space
          </button>
        </div>
      </fieldset>

      {/* FSO Types (all 29) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Show when right-clicking (click once = include, twice = exclude)
          </span>
          {(value.types.length > 0 || value.excludeTypes.length > 0) && (
            <button
              type="button"
              className="text-xs underline"
              style={{ color: 'var(--accent)' }}
              onClick={() => onChange({ ...value, types: [], excludeTypes: [] })}
            >
              Clear
            </button>
          )}
        </div>
        <div className="space-y-2 rounded-lg border p-3" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}>
          {GROUPS.map((grp) => {
            const list = fsoCatalog.filter((f) => f.group === grp);
            if (!list.length) return null;
            return (
              <div key={grp} className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                  {grp}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {list.map((f) => {
                    const inc = value.types.includes(f.value);
                    const exc = value.excludeTypes.includes(f.value);
                    return (
                      <button
                        key={f.enumName}
                        type="button"
                        onClick={() => toggleType(f.value)}
                        title={f.enumName}
                        className="rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors"
                        style={{
                          borderColor: inc ? 'var(--accent)' : exc ? 'var(--status-err)' : 'var(--border-color)',
                          background: inc
                            ? 'var(--accent-soft)'
                            : exc
                            ? 'color-mix(in oklab, var(--status-err) 14%, transparent)'
                            : 'var(--surface-elevated)',
                          color: inc ? 'var(--accent)' : exc ? 'var(--status-err)' : 'var(--text-primary)',
                        }}
                      >
                        {exc ? `~${f.value}` : f.value}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* File Extension Chips */}
      <div className="space-y-1.5">
        <label className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
          File types (like <code>.png</code> or <code>!.tmp</code> to skip)
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={extInput}
            onChange={(e) => setExtInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                addExt();
              }
            }}
            placeholder=".png or !.tmp"
            className="gui-input py-1 font-mono text-xs"
          />
          <button type="button" className="gui-btn shrink-0 py-1 text-xs" onClick={addExt}>
            Add
          </button>
        </div>
        {(value.extensions.length > 0 || value.excludeExtensions.length > 0) && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {value.extensions.map((ext) => (
              <button
                key={ext}
                type="button"
                onClick={() => onChange({ ...value, extensions: value.extensions.filter((x) => x !== ext) })}
                className="rounded-full border px-2.5 py-0.5 font-mono text-[11px]"
                style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                {ext} ×
              </button>
            ))}
            {value.excludeExtensions.map((ext) => (
              <button
                key={ext}
                type="button"
                onClick={() => onChange({ ...value, excludeExtensions: value.excludeExtensions.filter((x) => x !== ext) })}
                className="rounded-full border px-2.5 py-0.5 font-mono text-[11px]"
                style={{ borderColor: 'var(--status-err)', color: 'var(--status-err)' }}
              >
                !{ext} ×
              </button>
            ))}
          </div>
        )}
      </div>

      {/* App installed guards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Only if this file exists
          </span>
          <input
            type="text"
            value={value.pathExists ?? ''}
            onChange={(e) => onChange({ ...value, pathExists: e.target.value || null })}
            placeholder="C:\Tools\app.exe"
            className="gui-input py-1 font-mono text-xs"
          />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Only if this Store app is installed
          </span>
          <input
            type="text"
            value={value.packageExists ?? ''}
            onChange={(e) => onChange({ ...value, packageExists: e.target.value || null })}
            placeholder="WindowsTerminal"
            className="gui-input py-1 font-mono text-xs"
          />
        </label>
      </div>

      <details open={developerMode || Boolean(value.customWhere?.trim())} className="rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}>
        <summary className="cursor-pointer select-none font-medium" style={{ color: 'var(--text-muted)' }}>
          Custom <code>where</code> expression (Advanced)
        </summary>
        <input
          type="text"
          value={value.customWhere ?? ''}
          onChange={(e) => onChange({ ...value, customWhere: e.target.value || null })}
          placeholder="sel.count > 0 && !wnd.is_desktop"
          className="gui-input mt-2 py-1 font-mono text-xs"
        />
      </details>
    </div>
  );
}
