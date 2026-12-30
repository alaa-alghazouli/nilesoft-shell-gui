import { describe, expect, it } from 'vitest';
import {
  compileConfigTs,
  formatBox,
  formatColor,
  formatFindPattern,
  formatFsoPipe,
  quoteBacktick,
  quoteSingle,
  quoteSmart,
} from '../src/lib/nssCompiler';
import { validateNssTs } from '../src/lib/nssValidator';
import { createDefaultConfig, emptyConditions } from '../src/lib/defaults';

describe('NSS escaping helpers', () => {
  it('escapes double-quoted strings and keeps single-quoted strings literal per Lexer.cpp', () => {
    expect(quoteSingle("imports\\lang\\")).toBe("'imports\\lang\\'");
    expect(quoteSingle("it's")).toBe('"it\'s"');
  });

  it('uses single quotes for @ interpolation per Lexer.cpp', () => {
    expect(quoteSmart('@sel.path')).toBe("'@sel.path'");
    expect(quoteSmart('Plain text')).toBe("'Plain text'");
  });

  it('prefers backticks for Windows paths without backticks', () => {
    expect(quoteBacktick('C:\\Tools\\app.exe')).toBe('`C:\\Tools\\app.exe`');
    expect(quoteBacktick('has `tick` @x')).toBe("'has `tick` @x'");
  });

  it('formats colors cleanly', () => {
    expect(formatColor('auto')).toBe('auto');
    expect(formatColor('transparent')).toBe('color.transparent');
    expect(formatColor('#ff00aa')).toBe('#ff00aa');
    expect(formatColor('dodgerblue')).toBe('color.dodgerblue');
    expect(formatColor('color.red')).toBe('color.red');
  });

  it('formats 4-side box shorthand', () => {
    expect(formatBox([8, 8, 8, 8])).toBe('8');
    expect(formatBox([8, 4, 8, 4])).toBe('[8, 4]');
    expect(formatBox([1, 2, 3, 4])).toBe('[1, 2, 3, 4]');
  });

  it('formats FSO pipes with excludes', () => {
    expect(formatFsoPipe(['file', 'dir'], ['desktop'])).toBe('file|dir|~desktop');
    expect(formatFsoPipe([], [])).toBeNull();
  });

  it('compiles all 8 find match modes', () => {
    expect(formatFindPattern('pin', 'contains')).toBe('pin');
    expect(formatFindPattern('pin', 'wholeWord')).toBe('"pin"');
    expect(formatFindPattern('pin', 'startsWith')).toBe('pin*');
    expect(formatFindPattern('pin', 'endsWith')).toBe('*pin');
    expect(formatFindPattern('pin', 'notContains')).toBe('!pin');
    expect(formatFindPattern('pin', 'notContainsWord')).toBe('!"pin"');
    expect(formatFindPattern('pin', 'notEndsWith')).toBe('!*pin');
    expect(formatFindPattern('pin', 'notStartsWith')).toBe('!pin*');
  });
});

describe('NSS one-way compiler', () => {
  it('produces deterministic output matching Rust compiler contract', () => {
    const cfg = createDefaultConfig();
    const first = compileConfigTs(cfg);
    const second = compileConfigTs(cfg);
    expect(first.files).toEqual(second.files);
    expect(first.files['shell.nss']).toContain("import 'imports/gui/settings.nss'");
    expect(first.files['imports/gui/settings.nss']).toContain('priority = 1');
    expect(first.files['imports/gui/settings.nss']).toContain('exclude.where = !process.is_explorer');
    expect(first.files['imports/gui/theme.nss']).toContain('name = "modern"');
  });

  it('handles extensionless es-ES language pack and language overrides', () => {
    const cfg = createDefaultConfig();
    cfg.language = { mode: 'es-ES', overrides: { file_manage: 'Gestionar' } };
    const out = compileConfigTs(cfg);
    expect(out.files['shell.nss']).toContain("import lang 'imports/lang/es-ES'");
    expect(out.files['shell.nss']).toContain("file_manage = 'Gestionar'");
  });

  it('emits variables, aliases, loops, gradients, and conditional external modules', () => {
    const cfg = createDefaultConfig();
    cfg.variables = [{ id: 'v1', name: 'is_admin', expression: 'key.shift()' }];
    cfg.assets = [{ id: 'a1', alias: 'spark', kind: 'glyph', value: 'E10A', color: '#38bdf8' }];
    cfg.theme.background.gradient = {
      enabled: true,
      mode: 'linear',
      linear: [0, 1, 0, 1],
      radial: [0.5, 0.5, 0.7, 0.5, 0.5],
      stops: [
        { offset: 0, color: '#111827', opacity: 90 },
        { offset: 1, color: '#1e3a8a', opacity: 80 },
      ],
    };
    cfg.menus.push({
      kind: 'loop',
      id: 'lp1',
      enabled: true,
      loopKind: 'for',
      header: '$i = 0; $i < 2; $i++',
      children: [
        {
          kind: 'item',
          id: 'li1',
          enabled: true,
          title: 'Slot @i',
          cmdType: 'cmd',
          cmd: 'cmd.exe',
          admin: true,
          wait: false,
          isDefault: false,
          conditions: emptyConditions({ types: ['dir'], excludeTypes: ['desktop'], extensions: ['.txt'], excludeExtensions: ['.tmp'], holdShift: true }),
          multiCommands: [],
        },
      ],
    });
    cfg.externalModules = [
      { id: 'e1', name: 'extra.nss', path: 'imports/custom/extra.nss', enabled: true, slot: 'after_menus', condition: 'key.shift()' },
    ];

    const out = compileConfigTs(cfg);
    expect(out.files['imports/gui/variables.nss']).toContain('$is_admin = key.shift()');
    expect(out.files['imports/gui/assets.nss']).toContain('@spark = image.glyph(\\uE10A, #38bdf8)');
    expect(out.files['imports/gui/theme.nss']).toContain('stop = [[0, #111827, 90], [1, #1e3a8a, 80]]');
    expect(out.files['imports/gui/menus.nss']).toContain('for($i = 0; $i < 2; $i++)');
    expect(out.files['imports/gui/menus.nss']).toContain('type="dir|~desktop"');
    expect(out.files['imports/gui/menus.nss']).toContain('find=".txt|!.tmp"');
    expect(out.files['shell.nss']).toContain("import if(key.shift(), 'imports/custom/extra.nss', '')");
    expect(validateNssTs(out.files['shell.nss']).valid).toBe(true);
    expect(validateNssTs(out.files['imports/gui/settings.nss']).valid).toBe(true);
    expect(validateNssTs(out.files['imports/gui/theme.nss']).valid).toBe(true);
    expect(validateNssTs(out.files['imports/gui/menus.nss']).valid).toBe(true);
    expect(validateNssTs(out.files['imports/gui/modify.nss']).valid).toBe(true);
  });
});

describe('NSS syntax validator', () => {
  it('accepts valid NSS snippets', () => {
    const res = validateNssTs('settings { priority = 1 }\nmenu(title="Tools" image=\\uE10A) { item(title=\'Cmd\' cmd=\'cmd.exe\') }');
    expect(res.valid).toBe(true);
    expect(res.diagnostics).toHaveLength(0);
  });

  it('catches unclosed quotes, comments, and delimiters', () => {
    expect(validateNssTs('item(title="broken)').valid).toBe(false);
    expect(validateNssTs('/* open comment').diagnostics[0]?.code).toBe('CloseCommentExpected');
    expect(validateNssTs('menu(title="x") { item(title="a")').valid).toBe(false);
    expect(validateNssTs('item(title="x")]').valid).toBe(false);
  });

  it('flags invalid color literals and unicode escapes', () => {
    const colorRes = validateNssTs('theme { background.color = #12345z }');
    expect(colorRes.diagnostics.some((d) => d.code === 'ColorInvalid')).toBe(true);
    const escRes = validateNssTs('item(title="\\u12Z4")');
    expect(escRes.diagnostics.some((d) => d.code === 'CharacterHexaDecimalExpected')).toBe(true);
  });
});
