import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { computeLineDiff } from '../src/lib/diff';
import { normalizeGlyphCode, resolveIsDark } from '../src/lib/themeUtils';
import { UI_THEMES } from '../src/lib/uiThemes';
import { validateNssTs } from '../src/lib/nssValidator';
import { compileConfigTs } from '../src/lib/nssCompiler';
import { createDefaultConfig, emptyConditions } from '../src/lib/defaults';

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
