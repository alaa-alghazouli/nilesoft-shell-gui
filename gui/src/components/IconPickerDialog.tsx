import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { X, Search, Upload, Cpu } from 'lucide-react';
import type { IconRef } from '../types/schema';
import { glyphsCatalog, imagesCatalog, recolorSvg } from '../lib/catalogs';
import { backend, isTauriRuntime } from '../lib/backend';
import { getRecoloredSvgDataUrl } from '../lib/svgUtils';
import { resolveIsDark } from '../lib/themeUtils';
import { handleTabListKeyDown } from '../lib/tabKeyboard';
import { useStudio } from '../state/store';

interface IconPickerDialogProps {
  open: boolean;
  onClose: () => void;
  value?: IconRef | null;
  onSelect: (icon: IconRef) => void;
}

type TabKey = 'svg' | 'glyph' | 'custom' | 'extract';
const PICKER_TABS: readonly TabKey[] = ['svg', 'glyph', 'custom', 'extract'];

export function IconPickerDialog({ open, onClose, value, onSelect }: IconPickerDialogProps) {
  const { config, notify } = useStudio();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [tab, setTab] = useState<TabKey>('svg');
  const [queries, setQueries] = useState<{ svg: string; glyph: string }>({ svg: '', glyph: '' });
  const [glyphColor, setGlyphColor] = useState(value?.color || '');
  const [dllPath, setDllPath] = useState('C:\\Windows\\System32\\imageres.dll');
  const [manualIndex, setManualIndex] = useState(0);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<Array<{ index: number; dataUrl: string }>>([]);
  const [extracting, setExtracting] = useState(false);

  const isDark = resolveIsDark(config.theme.dark);
  const query = tab === 'glyph' ? queries.glyph : queries.svg;
  const setQuery = (next: string) => {
    const key = tab === 'glyph' ? 'glyph' : 'svg';
    setQueries((prev) => ({ ...prev, [key]: next }));
  };

  useEffect(() => {
    if (open) {
      setGlyphColor(value?.color || '');
      setExtractError(null);
    }
  }, [open, value?.color]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  const filteredSvgs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return imagesCatalog;
    return imagesCatalog.filter((img) => img.aliases.some((a) => a.toLowerCase().includes(q)));
  }, [query]);

  const filteredGlyphs = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\\u/i, '');
    if (!q) return glyphsCatalog.slice(0, 180);
    return glyphsCatalog.filter((g) => g.hex.toLowerCase().includes(q)).slice(0, 180);
  }, [query]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      try {
        if (isTauriRuntime()) {
          const relPath = await backend.writeAssetFile(file.name, reader.result, config.shellInstallDir);
          onSelect({ kind: 'file', value: relPath });
          notify(`Saved icon asset to ${relPath}.`, 'success');
        } else {
          onSelect({ kind: 'file', value: reader.result });
        }
        onClose();
      } catch (err) {
        notify(`Icon upload failed: ${String(err)}`, 'error');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleExtract = async () => {
    setExtracting(true);
    setExtractError(null);
    try {
      const icons = await backend.extractIcons(dllPath);
      setExtracted(icons);
      if (icons.length === 0 && !isTauriRuntime()) {
        setExtractError('Scan icons inside the desktop app on Windows, or enter a file path and icon number below.');
      }
    } catch (err) {
      setExtractError(String(err));
    } finally {
      setExtracting(false);
    }
  };

  const tabs: Array<{ id: TabKey; label: string }> = [
    { id: 'svg', label: `Built-in SVGs (${imagesCatalog.length})` },
    { id: 'glyph', label: `Shell.ttf Glyphs (${glyphsCatalog.length})` },
    { id: 'custom', label: 'Custom Asset' },
    { id: 'extract', label: 'App / DLL' },
  ];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="studio-dialog"
    >
      <div className="flex items-center justify-between border-b px-5 py-3.5" style={{ borderColor: 'var(--border-color)' }}>
        <h2 id={titleId} className="text-base font-semibold">
          Choose Icon
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="studio-btn px-2.5 py-1 text-xs"
            onClick={() => {
              onSelect({ kind: 'inherit', value: '' });
              onClose();
            }}
          >
            Inherit
          </button>
          <button
            type="button"
            className="studio-btn px-2.5 py-1 text-xs"
            onClick={() => {
              onSelect({ kind: 'cmd', value: '' });
              onClose();
            }}
          >
            From Command
          </button>
          <button
            type="button"
            className="studio-btn px-2.5 py-1 text-xs"
            onClick={() => {
              onSelect({ kind: 'none', value: '' });
              onClose();
            }}
          >
            None
          </button>
          <button type="button" className="studio-btn p-1.5" aria-label="Close icon picker" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Icon source tabs" className="flex overflow-x-auto border-b px-4" style={{ borderColor: 'var(--border-color)' }}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`icon-tab-${t.id}`}
            aria-controls={`icon-panel-${t.id}`}
            aria-selected={tab === t.id}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => handleTabListKeyDown(e, PICKER_TABS, t.id, setTab, 'icon-tab-')}
            className="shrink-0 px-4 py-2.5 text-sm font-medium transition-colors"
            style={{ color: tab === t.id ? 'var(--accent)' : 'var(--text-muted)' }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="scroller flex-1 overflow-y-auto p-5">
        {(tab === 'svg' || tab === 'glyph') && (
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1">
              <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 opacity-60" aria-hidden="true" />
              <input
                type="search"
                aria-label={tab === 'svg' ? 'Search built-in SVG icons' : 'Search glyph hex code'}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tab === 'svg' ? 'Search e.g. copy, terminal, folder...' : 'Search hex e.g. E10A, E253...'}
                className="studio-input pl-9"
              />
            </div>
            {tab === 'glyph' && (
              <label className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                <span>Tint</span>
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(glyphColor) ? glyphColor : '#60a5fa'}
                  onChange={(e) => setGlyphColor(e.target.value)}
                  className="h-8 w-9 rounded border"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
                {glyphColor && (
                  <button type="button" className="studio-btn px-2 py-1 text-xs" onClick={() => setGlyphColor('')}>
                    Clear
                  </button>
                )}
              </label>
            )}
          </div>
        )}

        {tab === 'svg' && (
          <div role="tabpanel" id="icon-panel-svg" aria-labelledby="icon-tab-svg" className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6">
            {filteredSvgs.map((img) => {
              const src = getRecoloredSvgDataUrl(recolorSvg(img.svg, config.theme.image.colors, isDark), isDark ? 'dark' : 'light');
              const selected = value?.kind === 'builtin' && value.value === img.name;
              return (
                <button
                  key={img.name}
                  type="button"
                  onClick={() => {
                    onSelect({ kind: 'builtin', value: img.name });
                    onClose();
                  }}
                  className="flex flex-col items-center gap-1.5 rounded-lg border p-2.5 text-center transition-colors hover:border-[var(--accent)]"
                  style={{
                    borderColor: selected ? 'var(--accent)' : 'var(--border-color)',
                    background: selected ? 'var(--accent-soft)' : 'var(--surface-elevated)',
                  }}
                  title={img.aliases.join(', ')}
                >
                  <img src={src} alt="" width={24} height={24} aria-hidden="true" />
                  <span className="w-full truncate text-[11px]">{img.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'glyph' && (
          <div role="tabpanel" aria-labelledby="icon-tab-glyph" className="space-y-3">
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Showing {filteredGlyphs.length} glyphs from bundled <code>Shell.ttf</code> (filter by hex code to find more).
            </p>
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 md:grid-cols-10">
              {filteredGlyphs.map((g) => {
                const selected = value?.kind === 'glyph' && value.value.toUpperCase() === g.hex.toUpperCase();
                return (
                  <button
                    key={g.codepoint}
                    type="button"
                    onClick={() => {
                      onSelect({ kind: 'glyph', value: g.hex, color: glyphColor || undefined });
                      onClose();
                    }}
                    className="flex flex-col items-center gap-1 rounded-lg border p-2 hover:border-[var(--accent)]"
                    style={{
                      borderColor: selected ? 'var(--accent)' : 'var(--border-color)',
                      background: selected ? 'var(--accent-soft)' : 'var(--surface-elevated)',
                    }}
                  >
                    <span className="font-shell-glyph text-xl" style={{ color: glyphColor || undefined }} aria-hidden="true">
                      {String.fromCodePoint(g.codepoint)}
                    </span>
                    <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {g.hex}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'custom' && (
          <div role="tabpanel" aria-labelledby="icon-tab-custom" className="space-y-4">
            <label className="studio-subcard flex cursor-pointer flex-col items-center justify-center gap-2 border-dashed p-8 text-center">
              <Upload size={26} style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <span className="text-sm font-medium">Upload .ico, .png, .bmp, or .svg</span>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Supports .ico, .png, .bmp, and .svg image files.
              </span>
              <input type="file" accept=".ico,.png,.bmp,.svg,.webp" className="visually-hidden" onChange={handleFileUpload} />
            </label>
            <div className="space-y-2">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Or enter custom file path / icon alias
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="assets/custom.ico or @my_alias"
                  className="studio-input font-mono text-xs"
                />
                <button
                  type="button"
                  className="studio-btn studio-btn-primary"
                  disabled={!query.trim()}
                  onClick={() => {
                    const v = query.trim();
                    onSelect(v.startsWith('@') ? { kind: 'alias', value: v.slice(1) } : { kind: 'file', value: v });
                    onClose();
                  }}
                >
                  Use
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'extract' && (
          <div role="tabpanel" aria-labelledby="icon-tab-extract" className="space-y-4">
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex-1 space-y-1">
                <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Executable or DLL Path
                </span>
                <input
                  type="text"
                  value={dllPath}
                  onChange={(e) => setDllPath(e.target.value)}
                  className="studio-input font-mono text-xs"
                />
              </label>
              <button type="button" className="studio-btn studio-btn-primary" onClick={() => void handleExtract()} disabled={extracting}>
                <Cpu size={15} />
                {extracting ? 'Scanning…' : 'Scan Icons'}
              </button>
            </div>
            {extractError && (
              <p className="rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-elevated)', color: 'var(--text-muted)' }}>
                {extractError}
              </p>
            )}
            <div className="flex items-end gap-2">
              <label className="space-y-1">
                <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Manual Icon Index
                </span>
                <input
                  type="number"
                  min={0}
                  value={manualIndex}
                  onChange={(e) => setManualIndex(Math.max(0, Number(e.target.value) || 0))}
                  className="studio-input w-24 font-mono text-xs"
                />
              </label>
              <button
                type="button"
                className="studio-btn"
                onClick={() => {
                  onSelect({ kind: 'file', value: dllPath, index: manualIndex });
                  onClose();
                }}
              >
                Use Path + Index
              </button>
            </div>
            {extracted.length > 0 && (
              <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
                {extracted.map((ic) => (
                  <button
                    key={ic.index}
                    type="button"
                    onClick={() => {
                      onSelect({ kind: 'file', value: dllPath, index: ic.index });
                      onClose();
                    }}
                    className="flex flex-col items-center gap-1 rounded-lg border p-2 hover:border-[var(--accent)]"
                    style={{ borderColor: 'var(--border-color)' }}
                  >
                    <img src={ic.dataUrl} alt="" width={28} height={28} />
                    <span className="font-mono text-[10px]">#{ic.index}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
