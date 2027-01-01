import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Eye, Filter, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { useGui } from '../state/store';
import { fsoCatalog, idsCatalog } from '../lib/catalogs';
import { uid } from '../lib/defaults';
import { IconGlyph } from '../components/IconGlyph';
import { IconPickerDialog } from '../components/IconPickerDialog';
import { InfoHint } from '../components/InfoHint';
import { resolveIsDark } from '../lib/themeUtils';
import type { CleanupRule, FindMatchMode, IconRef } from '../types/schema';

const RULE_MODES = [
  { id: 'none', label: 'Any selection' },
  { id: 'single', label: 'Single item' },
  { id: 'multi_unique', label: 'Multiple (same type)' },
  { id: 'multi_single', label: 'Multiple (same ext)' },
  { id: 'multiple', label: 'Any selection (1+)' },
];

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
  const {
    config,
    updateConfig,
    discoveredItems,
    discoveringItems,
    setPreviewContext,
    setPreviewHoldShift,
    refreshDiscoveredItems,
    quickCleanupDiscovered,
    focusedCleanupTarget,
    clearFocusedCleanupTarget,
    previewMode,
  } = useGui();
  const [iconTarget, setIconTarget] = useState<{ ruleId: string; field: 'image' | 'imageSelect' } | null>(null);
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'active' | 'apps' | 'builtin' | 'custom'>('all');
  const [newLabel, setNewLabel] = useState('');
  const [newFind, setNewFind] = useState('');
  const [newMode, setNewMode] = useState<FindMatchMode>('contains');
  const [newVis, setNewVis] = useState<CleanupRule['visibility']>('remove');
  const newLabelRef = useRef<HTMLInputElement>(null);

  const submenuOptions = useMemo(() => {
    const names = new Set(['More options', 'File manage', 'Terminal', 'Pin/Unpin']);
    for (const m of config.menus) {
      if (m.kind === 'menu' && m.title.trim()) names.add(m.title.trim());
    }
    for (const r of config.cleanupRules) {
      if (r.moveTo?.trim()) names.add(r.moveTo.trim());
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [config.cleanupRules, config.menus]);

  // Handle direct jump from interactive Live Preview ("Open in Clean Up" / double-click)
  useEffect(() => {
    if (!focusedCleanupTarget) return;
    const target = focusedCleanupTarget;
    clearFocusedCleanupTarget();

    const idMatch = target.id?.trim() || '';
    const clsidUpper = target.clsid?.trim().toUpperCase() || '';
    const labelLower = target.label.trim().toLowerCase();

    const matchedRule = config.cleanupRules.find((r) => {
      if (idMatch && r.targetIds.includes(idMatch)) return true;
      if (clsidUpper && r.clsid?.trim().toUpperCase() === clsidUpper) return true;
      if (r.findText && r.findText.trim().toLowerCase() === labelLower) return true;
      if (r.label.trim().toLowerCase() === labelLower) return true;
      return false;
    });

    if (matchedRule) {
      setScopeFilter('all');
      setSearchQuery('');
      setExpandedRuleId(matchedRule.id);
      setHighlightedId(matchedRule.id);
      window.setTimeout(() => {
        document.querySelector(`[data-cleanup-id="${CSS.escape(matchedRule.id)}"]`)?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 60);
      window.setTimeout(() => setHighlightedId((cur) => (cur === matchedRule.id ? null : cur)), 2400);
      return;
    }

    const matchedApp = discoveredItems.find(
      (a) =>
        (idMatch && a.id === idMatch) ||
        (clsidUpper && a.clsid?.trim().toUpperCase() === clsidUpper) ||
        a.label.trim().toLowerCase() === labelLower,
    );
    if (matchedApp) {
      setScopeFilter('apps');
      setSearchQuery(matchedApp.label);
      setHighlightedId(matchedApp.id);
      window.setTimeout(() => {
        document.querySelector(`[data-cleanup-id="${CSS.escape(matchedApp.id)}"]`)?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 60);
      window.setTimeout(() => setHighlightedId((cur) => (cur === matchedApp.id ? null : cur)), 2400);
      return;
    }

    // No existing rule yet — pre-fill the Custom Modify Rule Builder so the user is 1 click away!
    setScopeFilter('custom');
    setSearchQuery('');
    setNewLabel(`Hide ${target.label}`);
    setNewFind(target.label);
    setNewMode('contains');
    window.setTimeout(() => {
      newLabelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      newLabelRef.current?.focus();
      newLabelRef.current?.select();
    }, 60);
  }, [clearFocusedCleanupTarget, config.cleanupRules, discoveredItems, focusedCleanupTarget]);

  const q = searchQuery.trim().toLowerCase();
  const curated = config.cleanupRules.filter((r) => {
    if (!r.curated) return false;
    if (scopeFilter === 'active' && !r.enabled) return false;
    if (scopeFilter === 'apps' || scopeFilter === 'custom') return false;
    if (!q) return true;
    return (
      r.label.toLowerCase().includes(q) ||
      (r.findText?.toLowerCase().includes(q) ?? false) ||
      (r.moveTo?.toLowerCase().includes(q) ?? false) ||
      r.targetIds.some((id) => id.toLowerCase().includes(q))
    );
  });
  const custom = config.cleanupRules.filter((r) => {
    if (r.curated) return false;
    if (scopeFilter === 'active' && !r.enabled) return false;
    if (scopeFilter === 'apps' || scopeFilter === 'builtin') return false;
    if (!q) return true;
    return (
      r.label.toLowerCase().includes(q) ||
      (r.findText?.toLowerCase().includes(q) ?? false) ||
      (r.moveTo?.toLowerCase().includes(q) ?? false) ||
      r.targetIds.some((id) => id.toLowerCase().includes(q))
    );
  });
  const filteredDiscovered = discoveredItems.filter((item) => {
    if (scopeFilter === 'builtin' || scopeFilter === 'custom' || scopeFilter === 'active') return false;
    if (!q) return true;
    return (
      item.label.toLowerCase().includes(q) ||
      (item.appName?.toLowerCase().includes(q) ?? false) ||
      item.contexts.some((c) => c.toLowerCase().includes(q))
    );
  });
  const activeCount = config.cleanupRules.filter((r) => r.enabled).length;

  const patchRule = (id: string, patch: Partial<CleanupRule>) => {
    updateConfig((p) => ({
      ...p,
      cleanupRules: p.cleanupRules.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const toggleRuleType = (rule: CleanupRule, fsoValue: string) => {
    const exc = rule.excludeTypes ?? [];
    const isInc = rule.types.includes(fsoValue);
    const isExc = exc.includes(fsoValue);
    if (!isInc && !isExc) {
      patchRule(rule.id, { types: [...rule.types, fsoValue] });
    } else if (isInc) {
      patchRule(rule.id, {
        types: rule.types.filter((t) => t !== fsoValue),
        excludeTypes: [...exc, fsoValue],
      });
    } else {
      patchRule(rule.id, { excludeTypes: exc.filter((t) => t !== fsoValue) });
    }
  };

  const renderAdvancedFields = (rule: CleanupRule) => (
    <div className="space-y-3 border-t pt-3 text-xs" style={{ borderColor: 'var(--border-color)' }}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="space-y-1">
          <span style={{ color: 'var(--text-muted)' }}>Shortcut (<code>keys</code>)</span>
          <input
            type="text"
            value={rule.keys ?? ''}
            onChange={(e) => patchRule(rule.id, { keys: e.target.value || null })}
            placeholder="e.g. Ctrl+Shift+C"
            className="gui-input py-1 text-xs"
          />
        </label>
        <label className="space-y-1">
          <span style={{ color: 'var(--text-muted)' }}>Tooltip (<code>tip</code>)</span>
          <input
            type="text"
            value={rule.tip ?? ''}
            onChange={(e) => patchRule(rule.id, { tip: e.target.value || null })}
            placeholder="Hover hint text"
            className="gui-input py-1 text-xs"
          />
        </label>
        <label className="space-y-1">
          <span style={{ color: 'var(--text-muted)' }}>Invoke (<code>invoke</code>)</span>
          <select
            value={String(rule.invoke ?? 0)}
            onChange={(e) => patchRule(rule.id, { invoke: Number(e.target.value) === 1 ? 1 : null })}
            className="gui-input py-1 text-xs"
          >
            <option value="0">Single (default)</option>
            <option value="1">Multiple</option>
          </select>
        </label>
        <label className="space-y-1">
          <span style={{ color: 'var(--text-muted)' }}>Check Style (<code>checked</code>)</span>
          <select
            value={rule.checked == null ? '' : String(rule.checked)}
            onChange={(e) => patchRule(rule.id, { checked: e.target.value === '' ? null : Number(e.target.value) })}
            className="gui-input py-1 text-xs"
          >
            <option value="">Unchanged</option>
            <option value="0">Unchecked (0)</option>
            <option value="1">Checkmark (1)</option>
            <option value="2">Radio Bullet (2)</option>
          </select>
        </label>
        <label className="space-y-1">
          <span style={{ color: 'var(--text-muted)' }}>Selection Mode (<code>mode</code>)</span>
          <select
            value={rule.mode ?? 'none'}
            onChange={(e) => patchRule(rule.id, { mode: e.target.value === 'none' ? null : e.target.value })}
            className="gui-input py-1 text-xs"
          >
            {RULE_MODES.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          className="gui-btn px-2.5 py-1 text-xs"
          onClick={() => setIconTarget({ ruleId: rule.id, field: 'imageSelect' })}
          title="Icon shown when row is highlighted/selected (image.select)"
        >
          <IconGlyph icon={rule.imageSelect} size={14} palette={config.theme.image.colors} isDark={resolveIsDark(config.theme.dark)} />
          <span>Selected Icon (<code>image.select</code>)</span>
        </button>
        {(rule.checked ?? 0) > 0 && rule.image && rule.image.kind !== 'none' && (
          <span className="text-[11px]" style={{ color: 'var(--status-warn)' }}>
            Note: <code>checked</code> and <code>image</code> cannot combine on the same rule.
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span style={{ color: 'var(--text-muted)' }}>
            Menu contexts (<code>type</code> — click once = include, twice = exclude <code>~</code>)
          </span>
          {(rule.types.length > 0 || (rule.excludeTypes?.length ?? 0) > 0) && (
            <button type="button" className="underline" style={{ color: 'var(--accent)' }} onClick={() => patchRule(rule.id, { types: [], excludeTypes: [] })}>
              Clear
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            aria-pressed={
              rule.types.length === 1 &&
              rule.types[0] === 'back' &&
              /\b(?:window|wnd)\.is_desktop\b/i.test(rule.customWhere ?? '')
            }
            onClick={() =>
              patchRule(rule.id, {
                types: ['back'],
                customWhere: 'window.is_desktop',
              })
            }
            className="rounded border px-1.5 py-0.5 text-[10px] font-medium"
            style={{
              borderColor:
                rule.types.length === 1 &&
                rule.types[0] === 'back' &&
                /\b(?:window|wnd)\.is_desktop\b/i.test(rule.customWhere ?? '')
                  ? 'var(--accent)'
                  : 'var(--border-color)',
              background:
                rule.types.length === 1 &&
                rule.types[0] === 'back' &&
                /\b(?:window|wnd)\.is_desktop\b/i.test(rule.customWhere ?? '')
                  ? 'var(--accent-soft)'
                  : 'var(--surface-panel)',
              color:
                rule.types.length === 1 &&
                rule.types[0] === 'back' &&
                /\b(?:window|wnd)\.is_desktop\b/i.test(rule.customWhere ?? '')
                  ? 'var(--accent)'
                  : 'var(--text-muted)',
            }}
            title="Match empty space on the Desktop (type=&quot;back&quot; where=window.is_desktop)"
          >
            back.desktop
          </button>
          {fsoCatalog.map((f) => {
            const isInc = rule.types.includes(f.value);
            const isExc = (rule.excludeTypes ?? []).includes(f.value);
            return (
              <button
                key={f.enumName}
                type="button"
                aria-pressed={isInc || isExc}
                onClick={() => toggleRuleType(rule, f.value)}
                className="rounded border px-1.5 py-0.5 text-[10px] font-medium"
                style={{
                  borderColor: isInc ? 'var(--accent)' : isExc ? 'var(--status-err)' : 'var(--border-color)',
                  background: isInc
                    ? 'var(--accent-soft)'
                    : isExc
                    ? 'color-mix(in oklab, var(--status-err) 12%, transparent)'
                    : 'var(--surface-panel)',
                  color: isInc ? 'var(--accent)' : isExc ? 'var(--status-err)' : 'var(--text-muted)',
                }}
              >
                {isExc ? `~${f.value}` : f.value}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="space-y-1">
          <span style={{ color: 'var(--text-muted)' }}>CLSID matcher (COM shell extension GUID)</span>
          <input
            type="text"
            value={rule.clsid ?? ''}
            onChange={(e) => patchRule(rule.id, { clsid: e.target.value || null })}
            placeholder="{...}"
            className="gui-input py-1 font-mono text-xs"
          />
        </label>
        <label className="space-y-1">
          <span style={{ color: 'var(--text-muted)' }}>Custom <code>where</code> expression</span>
          <input
            type="text"
            value={rule.customWhere ?? ''}
            onChange={(e) => patchRule(rule.id, { customWhere: e.target.value || null })}
            placeholder="window.is_desktop"
            className="gui-input py-1 font-mono text-xs"
          />
        </label>
      </div>
    </div>
  );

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

  const activeIconRule = config.cleanupRules.find((r) => r.id === iconTarget?.ruleId);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Clean Up Windows Menu</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Declutter built-in Windows options by removing, hiding, renaming, or tucking them into a neat submenu.
          </p>
        </div>
        <span className="gui-pill" style={{ color: 'var(--accent)', borderColor: 'color-mix(in oklab, var(--accent) 35%, var(--border-color))', background: 'var(--accent-soft)' }}>
          {activeCount} active rule{activeCount === 1 ? '' : 's'}
        </span>
      </div>

      {/* Quick search & filter pills */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 opacity-55" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search cleanup rules and app items"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search items, rules, or submenus…"
            className="gui-input py-1.5 pl-9 pr-8 text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchQuery('')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 opacity-60 hover:opacity-100"
            >
              <X size={13} />
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter cleanup sections">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'active', label: `Active (${activeCount})` },
              { id: 'apps', label: `Apps (${discoveredItems.length})` },
              { id: 'builtin', label: 'Built-in' },
              { id: 'custom', label: 'Custom' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={scopeFilter === f.id}
              onClick={() => setScopeFilter(f.id)}
              className="rounded-full border px-3 py-1 text-xs font-medium transition-colors"
              style={{
                borderColor: scopeFilter === f.id ? 'var(--accent)' : 'var(--border-color)',
                background: scopeFilter === f.id ? 'var(--accent-soft)' : 'var(--surface-panel)',
                color: scopeFilter === f.id ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Installed Third-Party App Menu Items (Windows Registry Discovery) */}
      {(scopeFilter === 'all' || scopeFilter === 'apps') && (
      <section className="gui-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h2 className="text-sm font-semibold">
              Installed App Menu Items ({filteredDiscovered.length})
            </h2>
            <InfoHint label="About Installed App Menu Items">
              Scans Windows Registry for third-party app items (<strong>Command</strong> = static <code>shell\</code> verb; <strong>Extension</strong> = COM shell extension handler). Click <strong>Remove</strong>, <strong>Hide</strong>, or <strong>Move</strong> to create a rule automatically.
            </InfoHint>
          </div>
          {!previewMode && (
            <button
              type="button"
              className="gui-btn px-2.5 py-1 text-xs"
              disabled={discoveringItems}
              onClick={() => void refreshDiscoveredItems()}
            >
              <RefreshCw size={12} className={discoveringItems ? 'animate-spin' : undefined} />
              <span>{discoveringItems ? 'Scanning…' : 'Rescan PC'}</span>
            </button>
          )}
        </div>

        {filteredDiscovered.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {previewMode
              ? 'Real installed app menu items are scanned automatically when running the Windows desktop app.'
              : q
              ? 'No installed app items match your search.'
              : 'No extra third-party context menu items were found in HKCR shell / ContextMenuHandlers. Click Rescan PC after installing apps.'}
          </p>
        ) : (
          <div className="space-y-2">
            {filteredDiscovered.map((item) => {
              const matchedRule = config.cleanupRules.find((r) => {
                if (!r.enabled) return false;
                if (item.clsid && r.clsid?.trim().toUpperCase() === item.clsid.trim().toUpperCase()) return true;
                return Boolean(r.findText && r.findText.trim().toLowerCase() === item.label.trim().toLowerCase());
              });
              const statusLabel = matchedRule
                ? matchedRule.visibility === 'remove'
                  ? 'Removed'
                  : matchedRule.visibility === 'hidden'
                  ? 'Hidden (Shift)'
                  : matchedRule.moveTo
                  ? `Moved → ${matchedRule.moveTo}`
                  : 'Modified'
                : null;

              return (
                <div
                  key={item.id}
                  data-cleanup-id={item.id}
                  className="gui-subcard flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                  style={
                    highlightedId === item.id
                      ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 2px color-mix(in oklab, var(--accent) 30%, transparent)' }
                      : undefined
                  }
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate font-semibold">{item.label}</span>
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                        style={{ background: 'var(--surface-elevated)', color: 'var(--text-muted)' }}
                      >
                        {item.source === 'handler' ? 'Extension' : 'Command'}
                      </span>
                      {item.extended && (
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                          style={{ background: 'var(--surface-elevated)', color: 'var(--text-muted)' }}
                        >
                          Shift-only
                        </span>
                      )}
                      {statusLabel && (
                        <span
                          className="rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                          style={{
                            borderColor: 'color-mix(in oklab, var(--accent) 40%, var(--border-color))',
                            background: 'var(--accent-soft)',
                            color: 'var(--accent)',
                          }}
                        >
                          {statusLabel}
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                      {item.contexts.join(', ')}
                      {item.appName ? ` · ${item.appName}` : ''}
                      {config.developerMode && item.clsid ? ` · ${item.clsid}` : ''}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {item.contexts.length > 0 && (
                      <button
                        type="button"
                        className="gui-btn px-2 py-1 text-[11px]"
                        title={`Show in Live Preview (${item.contexts[0]}${item.extended ? ', Shift-only' : ''})`}
                        onClick={() => {
                          setPreviewContext(item.contexts[0]);
                          if (item.extended) setPreviewHoldShift(true);
                        }}
                      >
                        <Eye size={11} />
                        <span>Preview</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="gui-btn gui-btn-danger px-2 py-1 text-[11px]"
                      onClick={() => quickCleanupDiscovered(item, 'remove')}
                    >
                      Remove
                    </button>
                    <button
                      type="button"
                      className="gui-btn px-2 py-1 text-[11px]"
                      onClick={() => quickCleanupDiscovered(item, 'hidden')}
                    >
                      Hide
                    </button>
                    <button
                      type="button"
                      className="gui-btn px-2 py-1 text-[11px]"
                      onClick={() => quickCleanupDiscovered(item, 'move')}
                    >
                      Move
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* Curated Windows Clutter Board */}
      {(scopeFilter === 'all' || scopeFilter === 'builtin' || scopeFilter === 'active') && (
      <section className="gui-card space-y-4 p-5">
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
          {curated.map((rule) => {
            const open = expandedRuleId === rule.id;
            const showKeepFields = rule.visibility === 'keep';
            return (
              <div
                key={rule.id}
                data-cleanup-id={rule.id}
                className="gui-subcard space-y-3 p-3"
                style={
                  highlightedId === rule.id
                    ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 2px color-mix(in oklab, var(--accent) 30%, transparent)' }
                    : undefined
                }
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="flex min-w-[200px] flex-1 cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) => patchRule(rule.id, { enabled: e.target.checked })}
                      className="mt-0.5 accent-[var(--accent)]"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium leading-snug">{rule.label}</span>
                      {config.developerMode && (
                        <span className="block truncate font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          {rule.targetIds.length ? rule.targetIds.join(', ') : `find="${rule.findText}" (${rule.findMode})`}
                        </span>
                      )}
                    </span>
                  </label>

                  <select
                    aria-label={`Action for ${rule.label}`}
                    value={rule.visibility}
                    onChange={(e) => patchRule(rule.id, { visibility: e.target.value as CleanupRule['visibility'] })}
                    className="gui-input w-36 shrink-0 py-1 text-xs"
                  >
                    <option value="keep">Keep / Modify</option>
                    <option value="remove">Remove</option>
                    <option value="hidden">Hide</option>
                    <option value="disable">Disable</option>
                    <option value="static">Static</option>
                    <option value="label">Label only</option>
                  </select>

                  {showKeepFields && (
                    <>
                      <input
                        list="cleanup-submenu-targets"
                        type="text"
                        aria-label={`Move ${rule.label} to submenu`}
                        value={rule.moveTo ?? ''}
                        onChange={(e) => patchRule(rule.id, { moveTo: e.target.value || null })}
                        placeholder="Move to submenu…"
                        className="gui-input w-40 shrink-0 py-1 text-xs"
                      />

                      <input
                        type="text"
                        aria-label={`Rename ${rule.label}`}
                        value={rule.rename ?? ''}
                        onChange={(e) => patchRule(rule.id, { rename: e.target.value || null })}
                        placeholder="Rename title…"
                        className="gui-input w-36 shrink-0 py-1 text-xs"
                      />
                    </>
                  )}

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      className="gui-btn px-2 py-1 text-xs"
                      onClick={() => setIconTarget({ ruleId: rule.id, field: 'image' })}
                      title="Change icon"
                    >
                      <IconGlyph icon={rule.image} size={14} palette={config.theme.image.colors} isDark={resolveIsDark(config.theme.dark)} />
                      <span>Icon</span>
                    </button>
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-label={`${open ? 'Collapse' : 'Expand'} options for ${rule.label}`}
                      className="gui-btn px-2 py-1 text-xs"
                      onClick={() => setExpandedRuleId(open ? null : rule.id)}
                      title="More options (position, separator, shortcut, tooltip, context types, CLSID)"
                    >
                      <ChevronDown size={13} className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
                    </button>
                  </div>
                </div>
                {open && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                      <label className="space-y-1">
                        <span style={{ color: 'var(--text-muted)' }}>Target Submenu (<code>in</code>)</span>
                        <input
                          type="text"
                          value={rule.inMenu ?? ''}
                          onChange={(e) => patchRule(rule.id, { inMenu: e.target.value || null })}
                          placeholder="e.g. New, Sort By"
                          className="gui-input py-1 text-xs"
                        />
                      </label>
                      <label className="space-y-1">
                        <span style={{ color: 'var(--text-muted)' }}>Position (<code>pos</code>)</span>
                        <input
                          type="text"
                          value={rule.position ?? ''}
                          onChange={(e) => patchRule(rule.id, { position: e.target.value || null })}
                          placeholder="top / bottom / 1"
                          className="gui-input py-1 text-xs"
                        />
                      </label>
                      <label className="space-y-1">
                        <span style={{ color: 'var(--text-muted)' }}>Separator (<code>sep</code>)</span>
                        <select
                          value={rule.separator ?? 'none'}
                          onChange={(e) => patchRule(rule.id, { separator: e.target.value })}
                          className="gui-input py-1 text-xs"
                        >
                          <option value="none">None</option>
                          <option value="top">Top</option>
                          <option value="bottom">Bottom</option>
                          <option value="both">Both</option>
                        </select>
                      </label>
                    </div>
                    {renderAdvancedFields(rule)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
      )}

      {/* Custom Modify Rule Builder */}
      {(scopeFilter === 'all' || scopeFilter === 'custom' || scopeFilter === 'active') && (
      <section className="gui-card space-y-4 p-5">
        <div className="flex items-center gap-1.5">
          <h2 className="text-sm font-semibold">Custom Modify Rule Builder</h2>
          <InfoHint label="About Custom Rules">
            Create rules for third-party app items (like Dropbox, 7-Zip, or Adobe) by matching the text shown in the Windows right-click menu.
          </InfoHint>
        </div>
        <form onSubmit={addCustomRule} className="gui-subcard grid grid-cols-1 items-end gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_190px_130px_auto]">
          <label className="space-y-1 text-xs">
            <span style={{ color: 'var(--text-muted)' }}>Rule Label</span>
            <input ref={newLabelRef} type="text" value={newLabel} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setNewLabel(e.target.value)} placeholder="e.g. Hide Dropbox" className="gui-input py-1.5 text-xs" />
          </label>
          <label className="space-y-1 text-xs">
            <span style={{ color: 'var(--text-muted)' }}>Item name contains</span>
            <input type="text" value={newFind} onChange={(e) => setNewFind(e.target.value)} placeholder="e.g. Dropbox" className="gui-input py-1.5 text-xs" />
          </label>
          <label className="space-y-1 text-xs">
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
              Match Mode
              <InfoHint label="About Match Mode">
                Choose how strictly to match menu item text — e.g. <em>Contains</em> matches anywhere, <em>Whole word</em> avoids partial matches, and <em>!</em> modes exclude matching items.
              </InfoHint>
            </span>
            <select value={newMode} onChange={(e) => setNewMode(e.target.value as FindMatchMode)} className="gui-input py-1.5 text-xs">
              {MATCH_MODES.map((m) => (
                <option key={m.id} value={m.id}>{m.label} ({m.preview})</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span style={{ color: 'var(--text-muted)' }}>Action</span>
            <select value={newVis} onChange={(e) => setNewVis(e.target.value as CleanupRule['visibility'])} className="gui-input py-1.5 text-xs">
              <option value="remove">Remove</option>
              <option value="hidden">Hide</option>
              <option value="disable">Disable</option>
              <option value="keep">Keep / Move</option>
            </select>
          </label>
          <button type="submit" className="gui-btn gui-btn-primary py-1.5 text-xs">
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
              <div
                key={rule.id}
                data-cleanup-id={rule.id}
                className="gui-subcard space-y-3 p-4"
                style={
                  highlightedId === rule.id
                    ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 2px color-mix(in oklab, var(--accent) 30%, transparent)' }
                    : undefined
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold">
                    <input
                      type="checkbox"
                      aria-label={`Enable custom rule ${rule.label}`}
                      checked={rule.enabled}
                      onChange={(e) => patchRule(rule.id, { enabled: e.target.checked })}
                      className="accent-[var(--accent)]"
                    />
                    <input
                      type="text"
                      aria-label={`Label for custom rule ${rule.label}`}
                      value={rule.label}
                      onChange={(e) => patchRule(rule.id, { label: e.target.value })}
                      className="gui-input w-56 py-1 text-xs font-semibold"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="gui-btn px-2.5 py-1 text-xs"
                      onClick={() => setIconTarget({ ruleId: rule.id, field: 'image' })}
                      title="Change icon"
                    >
                      <IconGlyph icon={rule.image} size={14} palette={config.theme.image.colors} isDark={resolveIsDark(config.theme.dark)} />
                      <span>Icon</span>
                    </button>
                    <button type="button" className="gui-btn gui-btn-danger px-2.5 py-1 text-xs" onClick={() => removeRule(rule.id)}>
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Find Text</span>
                    <input type="text" value={rule.findText ?? ''} onChange={(e) => patchRule(rule.id, { findText: e.target.value || null })} className="gui-input py-1 text-xs" />
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Match Mode</span>
                    <select value={rule.findMode ?? 'contains'} onChange={(e) => patchRule(rule.id, { findMode: e.target.value as FindMatchMode })} className="gui-input py-1 text-xs">
                      {MATCH_MODES.map((m) => (
                        <option key={m.id} value={m.id}>{m.label} ({m.preview})</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Target Submenu (<code>in</code>)</span>
                    <input type="text" value={rule.inMenu ?? ''} onChange={(e) => patchRule(rule.id, { inMenu: e.target.value || null })} placeholder='e.g. New, Sort By' className="gui-input py-1 text-xs" />
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Built-in ID(s) (<code>id.*</code>)</span>
                    <input
                      list="shell-ids-list"
                      type="text"
                      value={rule.targetIds.join(', ')}
                      onChange={(e) =>
                        patchRule(rule.id, {
                          targetIds: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      placeholder="id.open_with, id.share"
                      className="gui-input py-1 font-mono text-xs"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Visibility</span>
                    <select value={rule.visibility} onChange={(e) => patchRule(rule.id, { visibility: e.target.value as CleanupRule['visibility'] })} className="gui-input py-1 text-xs">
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
                    <input type="text" value={rule.rename ?? ''} onChange={(e) => patchRule(rule.id, { rename: e.target.value || null })} className="gui-input py-1 text-xs" />
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Move to (<code>menu</code>)</span>
                    <input list="cleanup-submenu-targets" type="text" value={rule.moveTo ?? ''} onChange={(e) => patchRule(rule.id, { moveTo: e.target.value || null })} className="gui-input py-1 text-xs" />
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Position (<code>pos</code>)</span>
                    <input type="text" value={rule.position ?? ''} onChange={(e) => patchRule(rule.id, { position: e.target.value || null })} placeholder="top / bottom / 1" className="gui-input py-1 text-xs" />
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Separator (<code>sep</code>)</span>
                    <select value={rule.separator ?? 'none'} onChange={(e) => patchRule(rule.id, { separator: e.target.value })} className="gui-input py-1 text-xs">
                      <option value="none">None</option>
                      <option value="top">Top</option>
                      <option value="bottom">Bottom</option>
                      <option value="both">Both</option>
                    </select>
                  </label>
                </div>

                {renderAdvancedFields(rule)}
              </div>
            ))}
          </div>
        )}
      </section>
      )}

      <datalist id="shell-ids-list">
        {idsCatalog.map((id) => <option key={id} value={id} />)}
      </datalist>
      <datalist id="cleanup-submenu-targets">
        {submenuOptions.map((name) => <option key={name} value={name} />)}
      </datalist>

      <IconPickerDialog
        open={iconTarget !== null}
        onClose={() => setIconTarget(null)}
        value={iconTarget?.field === 'imageSelect' ? activeIconRule?.imageSelect : activeIconRule?.image}
        onSelect={(icon: IconRef) => {
          if (!iconTarget) return;
          if (iconTarget.field === 'imageSelect') patchRule(iconTarget.ruleId, { imageSelect: icon });
          else patchRule(iconTarget.ruleId, { image: icon });
        }}
      />
    </div>
  );
}
