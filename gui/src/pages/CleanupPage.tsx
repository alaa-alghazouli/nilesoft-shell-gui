import { useState } from 'react';
import { Filter, Plus, Trash2 } from 'lucide-react';
import { useStudio } from '../state/store';
import { idsCatalog } from '../lib/catalogs';
import { uid } from '../lib/defaults';
import { IconGlyph } from '../components/IconGlyph';
import { IconPickerDialog } from '../components/IconPickerDialog';
import { InfoHint } from '../components/InfoHint';
import type { CleanupRule, FindMatchMode, IconRef } from '../types/schema';

const MATCH_MODES: Array<{ id: FindMatchMode; label: string; preview: string }> = [
  { id: 'contains', label: 'Contains', preview: 'text' },
  { id: 'wholeWord', label: 'Whole word', preview: '"text"' },
  { id: 'startsWith', label: 'Starts with', preview: 'text*' },
  { id: 'endsWith', label: 'Ends with', preview: '*text' },
  { id: 'notContains', label: 'Does not contain', preview: '!text' },
  { id: 'notContainsWord', label: 'Does not contain word', preview: '!"text"' },
  { id: 'notEndsWith', label: 'Does not end with', preview: '!*text' },
  { id: 'notStartsWith', label: 'Does not start with', preview: '!text*' },
];

export function CleanupPage() {
  const { config, updateConfig } = useStudio();
  const [iconTargetRuleId, setIconTargetRuleId] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [newFind, setNewFind] = useState('');
  const [newMode, setNewMode] = useState<FindMatchMode>('contains');
  const [newVis, setNewVis] = useState<CleanupRule['visibility']>('remove');

  const curated = config.cleanupRules.filter((r) => r.curated);
  const custom = config.cleanupRules.filter((r) => !r.curated);
  const activeCount = config.cleanupRules.filter((r) => r.enabled).length;

  const patchRule = (id: string, patch: Partial<CleanupRule>) => {
    updateConfig((p) => ({
      ...p,
      cleanupRules: p.cleanupRules.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const removeRule = (id: string) => {
    updateConfig((p) => ({
      ...p,
      cleanupRules: p.cleanupRules.filter((r) => r.id !== id),
    }));
  };

  const addCustomRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() && !newFind.trim()) return;
    const rule: CleanupRule = {
      id: uid('modify'),
      enabled: true,
      label: newLabel.trim() || `Match "${newFind.trim()}"`,
      curated: false,
      targetIds: [],
      findText: newFind.trim() || null,
      findMode: newMode,
      types: [],
      visibility: newVis,
    };
    updateConfig((p) => ({ ...p, cleanupRules: [...p.cleanupRules, rule] }));
    setNewLabel('');
    setNewFind('');
  };

  const activeIconRule = config.cleanupRules.find((r) => r.id === iconTargetRuleId);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Clean Up Windows Menu</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Declutter built-in Windows options by removing, hiding, renaming, or tucking them into a neat submenu.
          </p>
        </div>
        <span className="studio-pill" style={{ color: 'var(--accent)', borderColor: 'color-mix(in oklab, var(--accent) 35%, var(--border-color))', background: 'var(--accent-soft)' }}>
          {activeCount} active rule{activeCount === 1 ? '' : 's'}
        </span>
      </div>

      {/* Curated Windows Clutter Board */}
      <section className="studio-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Filter size={16} style={{ color: 'var(--accent)' }} aria-hidden="true" />
            Common Windows Clutter Board ({curated.length} rules)
            <InfoHint label="About cleanup actions">
              <strong>Remove</strong> deletes the item completely. <strong>Hide</strong> keeps it available when holding Shift. <strong>Keep / Modify</strong> leaves it visible so you can move it into a submenu (like <em>More options</em>), rename it, or give it a new icon.
            </InfoHint>
          </h2>
        </div>

        <div className="space-y-2">
          {curated.map((rule) => (
            <div key={rule.id} className="studio-subcard grid grid-cols-1 items-center gap-3 p-3 xl:grid-cols-[minmax(0,1.4fr)_130px_160px_160px_auto]">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={rule.enabled}
                  onChange={(e) => patchRule(rule.id, { enabled: e.target.checked })}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{rule.label}</span>
                  <span className="block truncate font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {rule.targetIds.length ? rule.targetIds.join(', ') : `find="${rule.findText}" (${rule.findMode})`}
                  </span>
                </span>
              </label>

              <select
                aria-label={`Action for ${rule.label}`}
                value={rule.visibility}
                onChange={(e) => patchRule(rule.id, { visibility: e.target.value as CleanupRule['visibility'] })}
                className="studio-input py-1 text-xs"
              >
                <option value="keep">Keep / Modify</option>
                <option value="remove">Remove</option>
                <option value="hidden">Hide</option>
                <option value="disable">Disable</option>
                <option value="static">Static</option>
                <option value="label">Label only</option>
              </select>

              <input
                type="text"
                aria-label={`Move ${rule.label} to submenu`}
                value={rule.moveTo ?? ''}
                onChange={(e) => patchRule(rule.id, { moveTo: e.target.value || null })}
                placeholder="Move to submenu…"
                className="studio-input py-1 text-xs"
              />

              <input
                type="text"
                aria-label={`Rename ${rule.label}`}
                value={rule.rename ?? ''}
                onChange={(e) => patchRule(rule.id, { rename: e.target.value || null })}
                placeholder="Rename title…"
                className="studio-input py-1 text-xs"
              />

              <button
                type="button"
                className="studio-btn px-2 py-1 text-xs"
                onClick={() => setIconTargetRuleId(rule.id)}
                title="Change icon"
              >
                <IconGlyph icon={rule.image} size={14} palette={config.theme.image.colors} isDark={config.theme.dark !== false} />
                <span>Icon</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Custom Modify Rule Builder */}
      <section className="studio-card space-y-4 p-5">
        <div className="flex items-center gap-1.5">
          <h2 className="text-sm font-semibold">Custom Modify Rule Builder</h2>
          <InfoHint label="About Custom Rules">
            Create rules for third-party app items (like Dropbox, 7-Zip, or Adobe) by matching the text shown in the Windows right-click menu.
          </InfoHint>
        </div>
        <form onSubmit={addCustomRule} className="studio-subcard grid grid-cols-1 items-end gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_190px_130px_auto]">
          <label className="space-y-1 text-xs">
            <span style={{ color: 'var(--text-muted)' }}>Rule Label</span>
            <input type="text" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="e.g. Hide Dropbox" className="studio-input py-1.5 text-xs" />
          </label>
          <label className="space-y-1 text-xs">
            <span style={{ color: 'var(--text-muted)' }}>Item name contains</span>
            <input type="text" value={newFind} onChange={(e) => setNewFind(e.target.value)} placeholder="e.g. Dropbox" className="studio-input py-1.5 text-xs" />
          </label>
          <label className="space-y-1 text-xs">
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
              Match Mode
              <InfoHint label="About Match Mode">
                Choose how strictly to match menu item text — e.g. <em>Contains</em> matches anywhere, <em>Whole word</em> avoids partial matches, and <em>!</em> modes exclude matching items.
              </InfoHint>
            </span>
            <select value={newMode} onChange={(e) => setNewMode(e.target.value as FindMatchMode)} className="studio-input py-1.5 text-xs">
              {MATCH_MODES.map((m) => (
                <option key={m.id} value={m.id}>{m.label} ({m.preview})</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span style={{ color: 'var(--text-muted)' }}>Action</span>
            <select value={newVis} onChange={(e) => setNewVis(e.target.value as CleanupRule['visibility'])} className="studio-input py-1.5 text-xs">
              <option value="remove">Remove</option>
              <option value="hidden">Hide</option>
              <option value="disable">Disable</option>
              <option value="keep">Keep / Move</option>
            </select>
          </label>
          <button type="submit" className="studio-btn studio-btn-primary py-1.5 text-xs">
            <Plus size={14} /> Add Rule
          </button>
        </form>

        {custom.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            No custom rules yet. Add one above to hide, move, or rename any item by its text.
          </p>
        ) : (
          <div className="space-y-3">
            {custom.map((rule) => (
              <div key={rule.id} className="studio-subcard space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-sm font-semibold">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) => patchRule(rule.id, { enabled: e.target.checked })}
                      className="accent-[var(--accent)]"
                    />
                    <input
                      type="text"
                      value={rule.label}
                      onChange={(e) => patchRule(rule.id, { label: e.target.value })}
                      className="studio-input w-56 py-1 text-xs font-semibold"
                    />
                  </label>
                  <button type="button" className="studio-btn studio-btn-danger px-2.5 py-1 text-xs" onClick={() => removeRule(rule.id)}>
                    <Trash2 size={13} /> Delete
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Find Text</span>
                    <input type="text" value={rule.findText ?? ''} onChange={(e) => patchRule(rule.id, { findText: e.target.value || null })} className="studio-input py-1 text-xs" />
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Match Mode</span>
                    <select value={rule.findMode ?? 'contains'} onChange={(e) => patchRule(rule.id, { findMode: e.target.value as FindMatchMode })} className="studio-input py-1 text-xs">
                      {MATCH_MODES.map((m) => (
                        <option key={m.id} value={m.id}>{m.label} ({m.preview})</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Target Submenu (<code>in</code>)</span>
                    <input type="text" value={rule.inMenu ?? ''} onChange={(e) => patchRule(rule.id, { inMenu: e.target.value || null })} placeholder='e.g. New, Sort By' className="studio-input py-1 text-xs" />
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Built-in ID (<code>id.*</code>)</span>
                    <input
                      list="shell-ids-list"
                      type="text"
                      value={rule.targetIds[0] ?? ''}
                      onChange={(e) => patchRule(rule.id, { targetIds: e.target.value.trim() ? [e.target.value.trim()] : [] })}
                      placeholder="id.open_with"
                      className="studio-input py-1 font-mono text-xs"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Visibility</span>
                    <select value={rule.visibility} onChange={(e) => patchRule(rule.id, { visibility: e.target.value as CleanupRule['visibility'] })} className="studio-input py-1 text-xs">
                      <option value="keep">Keep</option>
                      <option value="remove">Remove</option>
                      <option value="hidden">Hidden</option>
                      <option value="disable">Disable</option>
                      <option value="normal">Normal</option>
                      <option value="static">Static</option>
                      <option value="label">Label</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Rename (<code>title</code>)</span>
                    <input type="text" value={rule.rename ?? ''} onChange={(e) => patchRule(rule.id, { rename: e.target.value || null })} className="studio-input py-1 text-xs" />
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Move to (<code>menu</code>)</span>
                    <input type="text" value={rule.moveTo ?? ''} onChange={(e) => patchRule(rule.id, { moveTo: e.target.value || null })} className="studio-input py-1 text-xs" />
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Position (<code>pos</code>)</span>
                    <input type="text" value={rule.position ?? ''} onChange={(e) => patchRule(rule.id, { position: e.target.value || null })} placeholder="top / bottom / 1" className="studio-input py-1 text-xs" />
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Separator (<code>sep</code>)</span>
                    <select value={rule.separator ?? 'none'} onChange={(e) => patchRule(rule.id, { separator: e.target.value })} className="studio-input py-1 text-xs">
                      <option value="none">None</option>
                      <option value="top">Top</option>
                      <option value="bottom">Bottom</option>
                      <option value="both">Both</option>
                    </select>
                  </label>
                </div>

                {config.developerMode && (
                  <div className="grid grid-cols-1 gap-3 border-t pt-3 sm:grid-cols-2 text-xs" style={{ borderColor: 'var(--border-color)' }}>
                    <label className="space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>CLSID (Developer Mode)</span>
                      <input type="text" value={rule.clsid ?? ''} onChange={(e) => patchRule(rule.id, { clsid: e.target.value || null })} placeholder="{...}" className="studio-input py-1 font-mono text-xs" />
                    </label>
                    <label className="space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Custom <code>where</code></span>
                      <input type="text" value={rule.customWhere ?? ''} onChange={(e) => patchRule(rule.id, { customWhere: e.target.value || null })} className="studio-input py-1 font-mono text-xs" />
                    </label>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <datalist id="shell-ids-list">
        {idsCatalog.map((id) => <option key={id} value={id} />)}
      </datalist>

      <IconPickerDialog
        open={iconTargetRuleId !== null}
        onClose={() => setIconTargetRuleId(null)}
        value={activeIconRule?.image}
        onSelect={(icon: IconRef) => {
          if (iconTargetRuleId) patchRule(iconTargetRuleId, { image: icon });
        }}
      />
    </div>
  );
}
