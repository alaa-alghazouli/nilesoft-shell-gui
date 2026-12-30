import { useMemo, useState } from 'react';
import { functionsCatalog } from '../lib/catalogs';
import { validateNssTs } from '../lib/nssValidator';
import { AlertCircle, CheckCircle2, Copy, Search } from 'lucide-react';

interface ExpressionBuilderProps {
  value: string;
  onChange: (next: string) => void;
  onCopy?: () => void;
}

const OPERATORS = ['==', '!=', '&&', '||', '!', '<', '>', '<=', '>=', '+', 'if(cond, a, b)', '@(...)'];

export function ExpressionBuilder({ value, onChange, onCopy }: ExpressionBuilderProps) {
  const [activeNs, setActiveNs] = useState(functionsCatalog[0]?.name ?? 'sel');
  const [query, setQuery] = useState('');

  const nsObj = useMemo(() => functionsCatalog.find((n) => n.name === activeNs) ?? functionsCatalog[0], [activeNs]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return nsObj.entries;
    return functionsCatalog
      .flatMap((n) => n.entries.map((e) => ({ ...e, ns: n.name })))
      .filter((e) => e.name.toLowerCase().includes(q) || e.description.toLowerCase().includes(q))
      .slice(0, 60);
  }, [nsObj, query]);

  const validation = useMemo(() => {
    if (!value.trim()) return { valid: true, diagnostics: [] };
    return validateNssTs(`item(title='x' where=(${value}))`);
  }, [value]);

  const insert = (snippet: string) => {
    onChange(value ? `${value} ${snippet}` : snippet);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label htmlFor="expr-builder-input" className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Expression Buffer (all 22 Nilesoft Shell namespaces)
          </label>
          <div className="flex items-center gap-2 text-xs">
            {validation.valid ? (
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--status-ok)' }}>
                <CheckCircle2 size={13} /> Valid syntax
              </span>
            ) : (
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--status-err)' }}>
                <AlertCircle size={13} /> {validation.diagnostics[0]?.message}
              </span>
            )}
            <button type="button" className="studio-btn px-2 py-1 text-[11px]" onClick={() => onChange('')}>
              Clear
            </button>
            <button
              type="button"
              className="studio-btn px-2 py-1 text-[11px]"
              onClick={() => {
                void navigator.clipboard?.writeText(value);
                onCopy?.();
              }}
            >
              <Copy size={12} /> Copy
            </button>
          </div>
        </div>
        <textarea
          id="expr-builder-input"
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder='e.g. sel.count > 0 && package.exists("WindowsTerminal")'
          className="studio-input font-mono text-xs"
        />
        <div className="flex flex-wrap gap-1.5">
          {OPERATORS.map((op) => (
            <button
              key={op}
              type="button"
              onClick={() => insert(op)}
              className="rounded border px-2 py-0.5 font-mono text-[11px] hover:border-[var(--accent)]"
              style={{ borderColor: 'var(--border-color)', background: 'var(--surface-elevated)' }}
            >
              {op}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-[190px_minmax(0,1fr)]">
        {/* Namespace rail */}
        <div className="scroller max-h-72 overflow-y-auto rounded-lg border p-1.5" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}>
          {functionsCatalog.map((ns) => (
            <button
              key={ns.name}
              type="button"
              onClick={() => {
                setActiveNs(ns.name);
                setQuery('');
              }}
              className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors"
              style={{
                background: activeNs === ns.name && !query ? 'var(--accent-soft)' : 'transparent',
                color: activeNs === ns.name && !query ? 'var(--accent)' : 'var(--text-primary)',
                fontWeight: activeNs === ns.name && !query ? 600 : 400,
              }}
            >
              <span className="font-mono">{ns.name}</span>
              <span className="text-[10px] opacity-65">{ns.entries.length}</span>
            </button>
          ))}
        </div>

        {/* Entries list */}
        <div className="space-y-2">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 opacity-60" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search all 22 namespaces"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${nsObj.name} or all functions…`}
              className="studio-input py-1.5 pl-8 text-xs"
            />
          </div>
          {!query && nsObj.description && (
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {nsObj.description}
              {nsObj.aliases.length ? ` · Aliases: ${nsObj.aliases.join(', ')}` : ''}
            </p>
          )}
          <div className="scroller max-h-60 space-y-1.5 overflow-y-auto pr-1">
            {filteredEntries.map((entry) => (
              <button
                key={entry.name}
                type="button"
                onClick={() => insert(entry.syntax.includes('(') ? entry.syntax.split('\n')[0] : entry.name)}
                className="block w-full rounded-lg border p-2.5 text-left transition-colors hover:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-color)', background: 'var(--surface-elevated)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <code className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                    {entry.syntax.split('\n')[0]}
                  </code>
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Click to insert
                  </span>
                </div>
                {entry.description && (
                  <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {entry.description}
                  </p>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
