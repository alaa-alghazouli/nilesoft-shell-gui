import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { computeLineDiff } from '../src/lib/diff';
import { getRecoloredSvgDataUrl } from '../src/lib/svgUtils';
import { normalizeGlyphCode, resolveIsDark } from '../src/lib/themeUtils';
import { UI_THEMES } from '../src/lib/uiThemes';
import { validateNssTs } from '../src/lib/nssValidator';
import { compileConfigTs } from '../src/lib/nssCompiler';
import { createDefaultConfig, emptyConditions } from '../src/lib/defaults';
import { appendToParent, deleteNodeById, findNodeById, findParentAndIndex, reorderInParent, updateNodeById } from '../src/lib/menuTree';
import { matchesFind } from '../src/components/previewHelpers';
import type { MenuTreeNode } from '../src/types/schema';

describe('menuTree helpers', () => {
  const sampleTree = (): MenuTreeNode[] => [
    {
      kind: 'menu',
      id: 'm1',
      enabled: true,
      title: 'Tools',
      expanded: false,
      isDefault: false,
      conditions: emptyConditions(),
      children: [
        { kind: 'item', id: 'i1', enabled: true, title: 'One', cmdType: 'cmd', cmd: 'a', admin: false, wait: false, isDefault: false, conditions: emptyConditions(), multiCommands: [] },
        { kind: 'item', id: 'i2', enabled: true, title: 'Two', cmdType: 'cmd', cmd: 'b', admin: false, wait: false, isDefault: false, conditions: emptyConditions(), multiCommands: [] },
      ],
    },
  ];

  it('finds, updates, reorders, appends, and deletes nested nodes cleanly', () => {
    const t0 = sampleTree();
    expect(findNodeById(t0, 'i2')?.kind).toBe('item');
    expect(findParentAndIndex(t0, 'i2')?.index).toBe(1);

    const t1 = reorderInParent(t0, 'm1', 1, 0);
    expect(findParentAndIndex(t1, 'i2')?.index).toBe(0);

    const t2 = updateNodeById(t1, 'i1', (n) => (n.kind === 'item' ? { ...n, title: 'Renamed' } : n));
    const found = findNodeById(t2, 'i1');
    expect(found?.kind === 'item' && found.title).toBe('Renamed');

    const t3 = appendToParent(t2, 'm1', { kind: 'separator', id: 's1', enabled: true, conditions: emptyConditions() });
    expect(findParentAndIndex(t3, 's1')?.index).toBe(2);

    const t4 = deleteNodeById(t3, 'i2');
    expect(findNodeById(t4, 'i2')).toBeNull();
  });
});

describe('matchesFind (Unicode word boundary)', () => {
  it('matches whole words across ASCII and accented/Unicode text', () => {
    expect(matchesFind('Pin to Quick access', 'pin', 'wholeWord')).toBe(true);
    expect(matchesFind('Unpin from Start', 'pin', 'wholeWord')).toBe(false);
    expect(matchesFind('Öffnen mit Editor', 'öffnen', 'wholeWord')).toBe(true);
    expect(matchesFind('Eröffnen mit Editor', 'öffnen', 'wholeWord')).toBe(false);
  });
});

describe('computeLineDiff (LCS)', () => {
  it('keeps unchanged trailing lines as same after an insertion at the top', () => {
    const before = 'line1\nline2\nline3\nline4';
    const after = 'inserted\nline1\nline2\nline3\nline4';
    const diff = computeLineDiff(before, after);
    expect(diff[0]).toEqual({ type: 'add', text: 'inserted' });
    expect(diff.slice(1)).toEqual([
      { type: 'same', text: 'line1' },
      { type: 'same', text: 'line2' },
      { type: 'same', text: 'line3' },
      { type: 'same', text: 'line4' },
    ]);
  });
});

describe('themeUtils', () => {
  it('normalizes glyph hex codes with \\u prefix', () => {
    expect(normalizeGlyphCode('E10A')).toBe('\\uE10A');
    expect(normalizeGlyphCode('\\uE10A')).toBe('\\uE10A');
    expect(normalizeGlyphCode('   ')).toBe('');
  });

  it('resolves explicit dark booleans cleanly', () => {
    expect(resolveIsDark(true)).toBe(true);
    expect(resolveIsDark(false)).toBe(false);
    expect(typeof resolveIsDark('auto')).toBe('boolean');
  });
});

describe('uiThemes CSS sync', () => {
  it('has a matching [data-theme] block in index.css for every non-system UI theme', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
    for (const theme of UI_THEMES) {
      if (theme.id === 'system') continue;
      expect(css).toContain(`[data-theme="${theme.id}"]`);
    }
  });
});

describe('validator & compiler parity edge cases', () => {
  it('warns on invalid top-level identifiers after an import line', () => {
    const res = validateNssTs("import 'imports/gui/settings.nss'\nbogus_stmt\n");
    expect(res.diagnostics.some((d) => d.code === 'IdentifierConfigUnexpected')).toBe(true);
  });

  it('resets statement start after semicolons', () => {
    const res = validateNssTs("import 'a.nss'; bad_top_level");
    expect(res.diagnostics.some((d) => d.code === 'IdentifierConfigUnexpected')).toBe(true);
  });

  it('parenthesizes customWhere when joined with explorerOnly in exclude.where', () => {
    const cfg = createDefaultConfig();
    cfg.settings.exclude.explorerOnly = true;
    cfg.settings.exclude.customWhere = 'a and b';
    const out = compileConfigTs(cfg);
    expect(out.files['imports/gui/settings.nss']).toContain('exclude.where = !process.is_explorer or (a and b)');
  });

  it('warns when a multi-command step supplies args= on a cmd-* shorthand', () => {
    const cfg = createDefaultConfig();
    cfg.menus = [
      {
        kind: 'item',
        id: 'm1',
        enabled: true,
        title: 'Multi',
        cmdType: 'multi',
        cmd: '',
        admin: false,
        wait: false,
        isDefault: false,
        conditions: emptyConditions({ types: ['file'] }),
        multiCommands: [
          { cmdType: 'cmd-ps', cmd: 'Get-Date', args: '-Format o', admin: false, wait: false },
        ],
      },
    ];
    const out = compileConfigTs(cfg);
    expect(out.warnings.some((w) => w.includes('step 1 omitted args='))).toBe(true);
  });

  it('normalizes glyph asset aliases with \\u prefix', () => {
    const cfg = createDefaultConfig();
    cfg.assets = [{ id: 'a1', alias: 'star', kind: 'glyph', value: 'E10A', color: '#fff' }];
    const out = compileConfigTs(cfg);
    expect(out.files['imports/gui/assets.nss']).toContain('image.glyph(\\uE10A, #fff)');
  });
});

describe('getRecoloredSvgDataUrl', () => {
  it('preserves multi-color SVG fills/strokes when color is omitted', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><path fill="#e4e4e7" stroke="#60a5fa" d="M0 0h1"/></svg>';
    const url = getRecoloredSvgDataUrl(svg);
    const decoded = decodeURIComponent(url.replace('data:image/svg+xml;charset=utf-8,', ''));
    expect(decoded).toContain('fill="#e4e4e7"');
    expect(decoded).toContain('stroke="#60a5fa"');
    expect(decoded).not.toContain('fill="dark"');
    expect(decoded).not.toContain('fill="light"');
  });

  it('recolors fills and currentColor when an explicit color is provided', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><path fill="none" stroke="currentColor" d="M0 0h1"/></svg>';
    const url = getRecoloredSvgDataUrl(svg, '#38bdf8');
    const decoded = decodeURIComponent(url.replace('data:image/svg+xml;charset=utf-8,', ''));
    expect(decoded).toContain('fill="none"');
    expect(decoded).toContain('stroke="#38bdf8"');
  });
});
