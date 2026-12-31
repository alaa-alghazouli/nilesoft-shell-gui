import { useMemo, useState } from 'react';
import { Copy, Plus, Search, Trash2, Upload } from 'lucide-react';
import { useStudio } from '../state/store';
import { glyphsCatalog, imagesCatalog, recolorSvg } from '../lib/catalogs';
import { backend } from '../lib/backend';
import { uid } from '../lib/defaults';
import { getRecoloredSvgDataUrl } from '../lib/svgUtils';
import { normalizeGlyphCode, resolveIsDark } from '../lib/themeUtils';
import { handleTabListKeyDown } from '../lib/tabKeyboard';
import type { AssetDef } from '../types/schema';

type IconTab = 'svg' | 'glyph' | 'assets';
const ICON_TABS: readonly IconTab[] = ['svg', 'glyph', 'assets'];
const GLYPHS_PAGE_SIZE = 120;

export function IconsPage() {
  const { config, updateConfig, notify } = useStudio();
  const [tab, setTab] = useState<IconTab>('svg');
  const [query, setQuery] = useState('');
  const [glyphColor, setGlyphColor] = useState('#60a5fa');
  const [aliasName, setAliasName] = useState('');
  const [aliasKind, setAliasKind] = useState<AssetDef['kind']>('glyph');
  const [aliasValue, setAliasValue] = useState('\\uE10A');
  const [glyphLimit, setGlyphLimit] = useState(GLYPHS_PAGE_SIZE);

  const isDark = resolveIsDark(config.theme.dark);

  const filteredSvgs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return imagesCatalog;
    return imagesCatalog.filter((img) => img.aliases.some((a) => a.toLowerCase().includes(q)));
  }, [query]);

  const filteredGlyphs = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\\u/i, '');
    if (!q) return glyphsCatalog;
    return glyphsCatalog.filter((g) => g.hex.toLowerCase().includes(q));
  }, [query]);

  const visibleGlyphs = useMemo(() => filteredGlyphs.slice(0, glyphLimit), [filteredGlyphs, glyphLimit]);

  const copySnippet = (snippet: string) => {
    void navigator.clipboard?.writeText(snippet);
    notify(`Copied ${snippet}`, 'success');
  };

  const handleUploadAsset = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      try {
        const relPath = await backend.writeAssetFile(file.name, reader.result, config.shellInstallDir);
        const alias = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_]/g, '_');
        updateConfig((p) => ({
          ...p,
          assets: [
            ...p.assets,
            { id: uid('asset'), alias, kind: 'file', value: relPath },
          ],
        }));
        notify(`Saved and added asset alias @${alias}.`, 'success');
      } catch (err) {
        notify(`Asset upload failed: ${String(err)}`, 'error');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Icons</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
          Browse {imagesCatalog.length} built-in icons (automatically colored to match your theme), {glyphsCatalog.length} symbols, or add your own images.
        </p>
      </div>

      <div role="tablist" aria-label="Icon manager tabs" className="flex overflow-x-auto border-b" style={{ borderColor: 'var(--border-color)' }}>
        {[
          { id: 'svg' as const, label: `Built-in Icons (${imagesCatalog.length})` },
          { id: 'glyph' as const, label: `Symbols (${glyphsCatalog.length})` },
          { id: 'assets' as const, label: `My Images (${config.assets.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`icons-page-tab-${t.id}`}
            aria-controls={`icons-page-panel-${t.id}`}
            aria-selected={tab === t.id}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => handleTabListKeyDown(e, ICON_TABS, t.id, setTab, 'icons-page-tab-')}
            className="shrink-0 px-4 py-2.5 text-sm font-medium"
            style={{ color: tab === t.id ? 'var(--accent)' : 'var(--text-muted)' }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {(tab === 'svg' || tab === 'glyph') && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 opacity-60" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search icons"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tab === 'svg' ? 'Filter SVGs by alias…' : 'Filter glyphs by hex (e.g. E14A)…'}
              className="studio-input pl-9"
            />
          </div>
          {tab === 'glyph' && (
            <label className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              <span>Preview color</span>
              <input
                type="color"
                value={glyphColor}
                onChange={(e) => setGlyphColor(e.target.value)}
                className="h-8 w-10 rounded border"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </label>
          )}
        </div>
      )}

      {tab === 'svg' && (
        <div role="tabpanel" id="icons-page-panel-svg" aria-labelledby="icons-page-tab-svg" className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
          {filteredSvgs.map((img) => {
            const src = getRecoloredSvgDataUrl(recolorSvg(img.svg, config.theme.image.colors, isDark), isDark ? 'dark' : 'light');
            return (
              <button
                key={img.name}
                type="button"
                onClick={() => copySnippet(`icon.${img.name}`)}
                className="studio-card flex flex-col items-center gap-2 p-3 text-center transition-colors hover:border-[var(--accent)]"
                title={`Click to copy icon.${img.name} (${img.aliases.join(', ')})`}
              >
                <img src={src} alt="" width={28} height={28} aria-hidden="true" />
                <span className="w-full truncate font-mono text-[11px]">{img.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {tab === 'glyph' && (
        <div role="tabpanel" id="icons-page-panel-glyph" aria-labelledby="icons-page-tab-glyph" className="space-y-4">
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12">
            {visibleGlyphs.map((g) => (
              <button
                key={g.codepoint}
                type="button"
                onClick={() => copySnippet(`image.glyph(${g.escape}, ${glyphColor})`)}
                className="studio-card flex flex-col items-center gap-1 p-2.5 hover:border-[var(--accent)]"
                title={`Click to copy ${g.escape}`}
              >
                <span className="font-shell-glyph text-2xl" style={{ color: glyphColor }} aria-hidden="true">
                  {String.fromCodePoint(g.codepoint)}
                </span>
                <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {g.hex}
                </span>
              </button>
            ))}
          </div>
          {filteredGlyphs.length > visibleGlyphs.length && (
            <div className="flex justify-center">
              <button
                type="button"
                className="studio-btn text-xs"
                onClick={() => setGlyphLimit((prev) => prev + GLYPHS_PAGE_SIZE)}
              >
                Show more symbols ({visibleGlyphs.length} of {filteredGlyphs.length})
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'assets' && (
        <div role="tabpanel" id="icons-page-panel-assets" aria-labelledby="icons-page-tab-assets" className="space-y-4">
          <label className="studio-card flex cursor-pointer flex-col items-center justify-center gap-2 border-dashed p-8 text-center">
            <Upload size={24} style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <span className="text-sm font-medium">Import .ico, .png, .bmp, or .svg into assets/</span>
            <input type="file" accept=".ico,.png,.bmp,.svg,.webp" className="visually-hidden" onChange={handleUploadAsset} />
          </label>

          <form
            className="studio-card grid grid-cols-1 items-end gap-3 p-4 sm:grid-cols-[160px_130px_minmax(0,1fr)_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              if (!aliasName.trim() || !aliasValue.trim()) return;
              updateConfig((p) => ({
                ...p,
                assets: [
                  ...p.assets,
                  {
                    id: uid('asset'),
                    alias: aliasName.trim().replace(/^@+/, ''),
                    kind: aliasKind,
                    value: aliasKind === 'glyph' ? normalizeGlyphCode(aliasValue) : aliasValue.trim(),
                    color: aliasKind === 'glyph' ? glyphColor : undefined,
                  },
                ],
              }));
              setAliasName('');
              notify('Added custom icon alias.', 'success');
            }}
          >
            <label className="space-y-1 text-xs">
              <span style={{ color: 'var(--text-muted)' }}>Alias (<code>@name</code>)</span>
              <input type="text" value={aliasName} onChange={(e) => setAliasName(e.target.value)} placeholder="my_tool" className="studio-input py-1.5 font-mono text-xs" />
            </label>
            <label className="space-y-1 text-xs">
              <span style={{ color: 'var(--text-muted)' }}>Kind</span>
              <select value={aliasKind} onChange={(e) => setAliasKind(e.target.value as AssetDef['kind'])} className="studio-input py-1.5 text-xs">
                <option value="glyph">Glyph</option>
                <option value="svg">Raw SVG</option>
                <option value="file">File path</option>
                <option value="res">DLL resource</option>
                <option value="expr">Expression</option>
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span style={{ color: 'var(--text-muted)' }}>Value</span>
              <input type="text" value={aliasValue} onChange={(e) => setAliasValue(e.target.value)} placeholder="E10A or assets/logo.svg" className="studio-input py-1.5 font-mono text-xs" />
            </label>
            <button type="submit" className="studio-btn studio-btn-primary py-1.5 text-xs">
              <Plus size={14} /> Add Alias
            </button>
          </form>

          {config.assets.length > 0 && (
            <div className="space-y-2">
              {config.assets.map((asset) => (
                <div key={asset.id} className="studio-card flex items-center justify-between gap-3 px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <code className="font-semibold" style={{ color: 'var(--accent)' }}>@{asset.alias}</code>
                    <span className="ml-2 rounded px-1.5 py-0.5 uppercase" style={{ background: 'var(--surface-elevated)', color: 'var(--text-muted)' }}>{asset.kind}</span>
                    <div className="mt-1 truncate font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {asset.value}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className="studio-btn px-2 py-1 text-xs" onClick={() => copySnippet(`icon.${asset.alias}`)}>
                      <Copy size={12} /> Copy
                    </button>
                    <button
                      type="button"
                      className="studio-btn studio-btn-danger px-2 py-1 text-xs"
                      onClick={() => updateConfig((p) => ({ ...p, assets: p.assets.filter((a) => a.id !== asset.id) }))}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
