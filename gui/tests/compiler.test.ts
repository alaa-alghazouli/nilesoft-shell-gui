import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  compileConfigTs,
  formatBox,
  formatColor,
  formatFindPattern,
  formatFsoPipe,
  quoteBacktick,
  quoteFind,
  quoteSingle,
  quoteSmart,
} from '../src/lib/nssCompiler';
import { validateNssTs } from '../src/lib/nssValidator';
import { createDefaultConfig, emptyConditions, STARTER_PACKS } from '../src/lib/defaults';
import { fsoCatalog, languagesCatalog, themePresetsCatalog } from '../src/lib/catalogs';
import type { CleanupRule, GuiConfig, ThemeConfig } from '../src/types/schema';

function expectAllFilesValid(out: ReturnType<typeof compileConfigTs>) {
  for (const [file, content] of Object.entries(out.files)) {
    const res = validateNssTs(content);
    const errors = res.diagnostics.filter((d) => d.severity === 'error');
    expect(errors, `Validation errors in ${file}:\n${JSON.stringify(errors, null, 2)}\n${content}`).toHaveLength(0);
    expect(res.valid, `Expected ${file} to be valid`).toBe(true);
  }
}

describe('NSS escaping & formatting helpers (Lexer.cpp + ContextMenu.cpp)', () => {
  it('keeps single-quoted strings literal and falls back to double quotes when containing single quote', () => {
    expect(quoteSingle('imports\\lang\\')).toBe("'imports\\lang\\'");
    expect(quoteSingle("it's")).toBe('"it\'s"');
    expect(quoteSingle('a\\b\nc')).toBe('"a\\\\b\\nc"');
  });

  it('uses single quotes for @ and % interpolation per Lexer.cpp', () => {
    expect(quoteSmart('@sel.path')).toBe("'@sel.path'");
    expect(quoteSmart('%USERPROFILE%')).toBe("'%USERPROFILE%'");
    expect(quoteSmart('Plain text')).toBe("'Plain text'");
  });

  it('prefers backticks for Windows paths without backticks', () => {
    expect(quoteBacktick('C:\\Tools\\app.exe')).toBe('`C:\\Tools\\app.exe`');
    expect(quoteBacktick('has `tick` @x')).toBe("'has `tick` @x'");
    expect(quoteBacktick("has `tick` and 'quote'")).toBe('"has `tick` and \'quote\'"');
  });

  it('quotes find patterns safely without invalid backslash escapes inside single quotes', () => {
    expect(quoteFind('copy')).toBe('"copy"');
    expect(quoteFind('"pin"')).toBe('\'"pin"\'');
    expect(quoteFind('it\'s "quoted"')).toBe('"it\'s \\"quoted\\""');
    expect(validateNssTs(`modify(find=${quoteFind('it\'s "quoted"')} vis=vis.remove)`).valid).toBe(true);
  });

  it('formats colors cleanly', () => {
    expect(formatColor('auto')).toBe('auto');
    expect(formatColor('')).toBe('auto');
    expect(formatColor('transparent')).toBe('color.transparent');
    expect(formatColor('none')).toBe('color.transparent');
    expect(formatColor('#ff00aa')).toBe('#ff00aa');
    expect(formatColor('dodgerblue')).toBe('color.dodgerblue');
    expect(formatColor('color.red')).toBe('color.red');
    expect(formatColor('theme.accent')).toBe('theme.accent');
    expect(formatColor('image.color1')).toBe('image.color1');
  });

  it('formats 4-side [left, top, right, bottom] box shorthand matching ContextMenu.cpp get_rect', () => {
    expect(formatBox([8, 8, 8, 8])).toBe('8');
    expect(formatBox([8, 4, 8, 4])).toBe('[8, 4]');
    expect(formatBox([1, 2, 3, 4])).toBe('[1, 2, 3, 4]');
  });

  it('formats FSO pipes with excludes', () => {
    expect(formatFsoPipe(['file', 'dir'], ['desktop'])).toBe('file|dir|~desktop');
    expect(formatFsoPipe(['file'], ['~usb'])).toBe('file|~usb');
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

describe('Settings block coverage (Parser.cpp + docs/configuration/settings.html)', () => {
  it('writes every settings field and clamps ranges to shell.dll limits', () => {
    const cfg = createDefaultConfig();
    cfg.settings = {
      priority: 1,
      showDelay: 99999, // clamped to 4000
      exclude: {
        explorerOnly: true,
        windows: ['CabinetWClass', 'Notepad'],
        processes: ['code.exe'],
        customWhere: 'window.title == "Secret"',
      },
      modify: {
        enabled: true,
        image: 2,
        title: false,
        visibility: true,
        parent: false,
        position: true,
        separator: false,
        auto: true,
        remove: { duplicate: true, disabled: true, separator: true },
      },
      newItems: { enabled: true, image: false },
      tip: {
        enabled: true,
        width: 5000, // clamped to 2000
        opacity: 150, // clamped to 100
        radius: 9, // clamped to 3
        time: 25, // clamped to 10 per ContextMenu.cpp:3644
        padding: [10, 6, 10, 6],
        border: '#334155',
        colors: {
          default: ['#111111', '#ffffff'],
          primary: ['#1d4ed8', '#ffffff'],
          info: ['#0369a1', '#e0f2fe'],
          success: ['#15803d', '#dcfce7'],
          warning: ['#a16207', '#fef9c3'],
          danger: ['#b91c1c', '#fee2e2'],
        },
      },
      screenshot: { enabled: true, directory: 'C:\\Temp\\Shots' },
    };

    const out = compileConfigTs(cfg);
    const s = out.files['imports/gui/settings.nss'];
    expect(s).toContain('priority = 1');
    expect(s).toContain('showdelay = 4000');
    expect(s).toContain('exclude.where = !process.is_explorer or (window.title == "Secret")');
    expect(s).toContain("exclude.window = ['CabinetWClass', 'Notepad']");
    expect(s).toContain("exclude.process = ['code.exe']");
    expect(s).toContain('image = 2');
    expect(s).toContain('title = false');
    expect(s).toContain('remove.duplicate = true');
    expect(s).toContain('remove.disabled = true');
    expect(s).toContain('remove.separator = true');
    expect(s).toContain('new.enabled = true');
    expect(s).toContain('new.image = false');
    // Parser.cpp uses IDENT_DEFAULT (`default = [...]`), NOT `normal = [...]`
    expect(s).toContain('default = [#111111, #ffffff]');
    expect(s).not.toContain('\tnormal = [');
    expect(s).toContain('primary = [#1d4ed8, #ffffff]');
    expect(s).toContain('info = [#0369a1, #e0f2fe]');
    expect(s).toContain('success = [#15803d, #dcfce7]');
    expect(s).toContain('warning = [#a16207, #fef9c3]');
    expect(s).toContain('danger = [#b91c1c, #fee2e2]');
    expect(s).toContain('width = 2000');
    expect(s).toContain('opacity = 100');
    expect(s).toContain('radius = 3');
    expect(s).toContain('time = 10');
    expect(s).toContain('padding = [10, 6]');
    expect(s).toContain('border = #334155');
    expect(s).toContain('directory = `C:\\Temp\\Shots`');
    expectAllFilesValid(out);
  });

  it('clamps low out-of-range tip values cleanly', () => {
    const cfg = createDefaultConfig();
    cfg.settings.tip.width = 50;
    cfg.settings.tip.time = -3;
    cfg.settings.showDelay = -100;
    const out = compileConfigTs(cfg);
    expect(out.files['imports/gui/settings.nss']).toContain('showdelay = 0');
    expect(out.files['imports/gui/settings.nss']).toContain('width = 200');
    expect(out.files['imports/gui/settings.nss']).toContain('time = 0');
    expectAllFilesValid(out);
  });
});

describe('Theme block coverage (Parser.cpp + ContextMenu.cpp)', () => {
  it('writes every theme field including effects 0..5, gradients, matrices, layout, and tip override', () => {
    const cfg = createDefaultConfig();
    cfg.theme = {
      ...cfg.theme,
      name: 'modern',
      dark: true,
      view: 'compact',
      background: {
        color: '#0f172a',
        opacity: 85,
        effect: 5, // tabbed (Win11), ContextMenu.cpp supports 0..5
        tintColor: '#1e3a8a',
        image: 'assets/bg.png',
        gradient: {
          enabled: true,
          mode: 'radial',
          linear: [0, 1, 0, 1],
          radial: [0.5, 0.5, 0.8, 0.5, 0.5],
          stops: [
            { offset: 0, color: '#0ea5e9', opacity: 90 },
            { offset: 1, color: '#1e1b4b', opacity: 120 }, // clamped to 100
          ],
        },
      },
      item: {
        opacity: 95,
        radius: 2,
        prefix: '1',
        text: { align: 'left', normal: '#f8fafc', normalDisabled: '#64748b', select: '#ffffff', selectDisabled: '#94a3b8' },
        back: { normal: 'transparent', normalDisabled: 'transparent', select: '#2563eb', selectDisabled: '#1e293b' },
        border: { normal: 'transparent', normalDisabled: 'transparent', select: '#60a5fa', selectDisabled: '#334155' },
        padding: [10, 6, 10, 6],
        margin: [2, 1, 2, 1],
      },
      border: { enabled: true, size: 1, color: '#38bdf8', opacity: 60, radius: 2, padding: [4, 4, 4, 4] },
      shadow: { enabled: true, size: 12, color: '#000000', opacity: 50, offset: 6 },
      font: { name: 'Segoe UI', size: 13, weight: 5, italic: true },
      separator: { size: 1, color: '#334155', opacity: 80, margin: [8, 4, 8, 4] },
      symbol: {
        normal: '#cbd5e1',
        normalDisabled: '#475569',
        select: '#ffffff',
        selectDisabled: '#94a3b8',
        chevron: { normal: '#38bdf8', select: '#ffffff' },
        checkmark: { normal: '#4ade80', select: '#ffffff' },
        bullet: { normal: '#a78bfa', select: '#ffffff' },
      },
      image: { enabled: true, colors: ['#38bdf8', '#818cf8', '#f472b6'], gap: 8, size: 16, glyph: 'Segoe Fluent Icons', scale: true, align: 2 },
      layout: { width: 280, rtl: true, popupAlign: 30 }, // clamped to 20
      tipOverride: structuredClone(cfg.settings.tip),
    };

    const out = compileConfigTs(cfg);
    const th = out.files['imports/gui/theme.nss'];
    expect(th).toContain('view = view.compact');
    expect(th).toContain('effect = 5');
    expect(th).toContain('tintcolor = #1e3a8a');
    expect(th).toContain('radial = [0.5, 0.5, 0.8, 0.5, 0.5]');
    expect(th).toContain('stop = [[0, #0ea5e9, 90], [1, #1e1b4b, 100]]');
    expect(th).toContain('text.align = left');
    expect(th).toContain('prefix = 1');
    expect(th).toContain('font');
    expect(th).toContain('italic = true');
    expect(th).toContain('chevron.normal = #38bdf8');
    expect(th).toContain('checkmark.normal = #4ade80');
    expect(th).toContain('bullet.normal = #a78bfa');
    expect(th).toContain('color = [#38bdf8, #818cf8, #f472b6]');
    expect(th).toContain('align = 2');
    expect(th).toContain('width = 280');
    expect(th).toContain('rtl = true');
    expect(th).toContain('popup.align = 20');
    expectAllFilesValid(out);
  });

  it('compiles all bundled theme presets cleanly with zero validation errors', () => {
    for (const preset of themePresetsCatalog) {
      const cfg = createDefaultConfig();
      cfg.theme = {
        ...cfg.theme,
        ...(preset.theme as Partial<ThemeConfig>),
        background: { ...cfg.theme.background, ...(preset.theme.background ?? {}) },
        item: {
          ...cfg.theme.item,
          ...(preset.theme.item ?? {}),
          text: { ...cfg.theme.item.text, ...(preset.theme.item?.text ?? {}) },
          back: { ...cfg.theme.item.back, ...(preset.theme.item?.back ?? {}) },
          border: { ...cfg.theme.item.border, ...(preset.theme.item?.border ?? {}) },
        },
        border: { ...cfg.theme.border, ...(preset.theme.border ?? {}) },
        shadow: { ...cfg.theme.shadow, ...(preset.theme.shadow ?? {}) },
        separator: { ...cfg.theme.separator, ...(preset.theme.separator ?? {}) },
        symbol: { ...cfg.theme.symbol, ...(preset.theme.symbol ?? {}) },
      };
      expectAllFilesValid(compileConfigTs(cfg));
    }
  });
});

describe('Modify / cleanup rules (Properties.cpp)', () => {
  it('guarantees >= 2 props for non-CLSID rules and skips empty actions or matcher-less rules', () => {
    const cfg = createDefaultConfig();
    const rules: CleanupRule[] = [
      {
        id: 'empty-action',
        enabled: true,
        label: 'No action',
        curated: false,
        targetIds: ['id.print'],
        visibility: 'keep',
        rename: '   ',
        types: [],
      },
      {
        id: 'no-matcher',
        enabled: true,
        label: 'Missing matcher',
        curated: false,
        targetIds: [],
        visibility: 'remove',
        types: [],
      },
      {
        id: 'clsid-only',
        enabled: true,
        label: 'CLSID rule',
        curated: false,
        targetIds: [],
        clsid: '{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF1}',
        visibility: 'remove',
        types: [],
      },
      {
        id: 'full-rule',
        enabled: true,
        label: 'Full modify',
        curated: false,
        targetIds: ['id.send_to', 'id.share'],
        findText: 'it\'s "quoted"',
        findMode: 'contains',
        inMenu: 'More',
        types: ['file', 'dir'],
        mode: 'multiple',
        visibility: 'keep',
        rename: 'Send Elsewhere',
        moveTo: 'Extras',
        position: '2',
        separator: 'both',
        image: { kind: 'glyph', value: 'E14A', color: '#38bdf8' },
        keys: 'Ctrl+M',
        tip: 'Moved item',
        checked: 1,
      },
    ];
    cfg.cleanupRules = rules;
    const out = compileConfigTs(cfg);
    const mod = out.files['imports/gui/modify.nss'];
    expect(mod).not.toContain('No action');
    expect(out.warnings.some((w) => w.includes('Missing matcher'))).toBe(true);
    expect(mod).toContain('clsid="{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF1}" vis=vis.remove');
    expect(mod).toContain('find="it\'s \\"quoted\\""');
    expect(mod).toContain('where=this.id(id.send_to, id.share)');
    expect(mod).toContain('pos=2 sep=sep.both');
    expect(mod).toContain('checked=1');
    expectAllFilesValid(out);
  });
});

describe('Menus, items, shorthands, FSO types, languages & starter packs', () => {
  it('omits args= alongside cmd-* shorthands per Properties.cpp and falls back for unsupported cmd-open/run', () => {
    const cfg = createDefaultConfig();
    cfg.menus = [
      {
        kind: 'item',
        id: 'ps-conflict',
        enabled: true,
        title: 'PS Conflict',
        cmdType: 'cmd-ps',
        cmd: '-noexit',
        args: 'SHOULD_BE_OMITTED',
        admin: true,
        wait: true,
        window: 'maximized',
        verb: 'runas',
        invoke: 1,
        isDefault: true,
        checked: 2,
        tip: { text: 'Elevated PS', style: 'warning', time: 45 }, // clamped to 10
        conditions: emptyConditions({
          types: fsoCatalog.map((f) => f.value),
          excludeTypes: ['taskbar'],
          extensions: ['txt', '.md'],
          excludeExtensions: ['.tmp'],
          holdShift: true,
          holdCtrl: true,
          holdAlt: true,
          desktopOnly: true,
          explorerOnly: true,
          pathExists: 'C:\\Windows\\System32\\cmd.exe',
          packageExists: 'Microsoft.WindowsTerminal',
        }),
        multiCommands: [],
      },
      {
        kind: 'item',
        id: 'legacy-open',
        enabled: true,
        title: 'Legacy Open',
        cmdType: 'cmd-open',
        cmd: 'notepad.exe',
        args: '"@sel.path"',
        admin: false,
        wait: false,
        isDefault: false,
        conditions: emptyConditions(),
        multiCommands: [],
      },
      {
        kind: 'item',
        id: 'multi-step',
        enabled: true,
        title: 'Multi Step',
        cmdType: 'multi',
        cmd: '',
        admin: false,
        wait: false,
        isDefault: false,
        conditions: emptyConditions(),
        multiCommands: [
          { cmdType: 'cmd-line', cmd: '/c echo hi', args: 'DROP_ME', admin: false, wait: true },
          { cmdType: 'expr', cmd: 'command.restart_explorer', admin: false, wait: false },
        ],
      },
    ];
    const out = compileConfigTs(cfg);
    const menus = out.files['imports/gui/menus.nss'];
    expect(menus).toContain('cmd-ps=`-noexit`');
    expect(menus).not.toContain('SHOULD_BE_OMITTED');
    expect(out.warnings.some((w) => w.includes('cmd-ps') && w.includes('args='))).toBe(true);
    expect(out.warnings.some((w) => w.includes('cmd-open'))).toBe(true);
    expect(menus).toContain('cmd=`notepad.exe` args=`"@sel.path"`');
    expect(menus).not.toContain('DROP_ME');
    expect(menus).toContain('tip=[\'Elevated PS\', tip.warning, 10]');
    expect(menus).toContain('invoke="multiple"');
    expect(menus).toContain('window=maximized');
    expect(menus).toContain("verb='runas'");
    expectAllFilesValid(out);
  });

  it('compiles all 16 bundled languages (including es-ES extensionless and ar RTL) cleanly', () => {
    for (const lang of languagesCatalog) {
      const cfg = createDefaultConfig();
      cfg.language = { mode: lang.code, overrides: { file_manage: 'Manage' } };
      const out = compileConfigTs(cfg);
      if (lang.code === 'es-ES') {
        expect(out.files['shell.nss']).toContain("import lang 'imports/lang/es-ES'");
        expect(out.files['shell.nss']).not.toContain('es-ES.nss');
      } else {
        expect(out.files['shell.nss']).toContain(`import lang 'imports/lang/${lang.code}.nss'`);
      }
      expectAllFilesValid(out);
    }
  });

  it('compiles all 5 starter packs + variables + assets + all external module slots validly', () => {
    const cfg: GuiConfig = createDefaultConfig();
    cfg.menus = STARTER_PACKS.flatMap((p) => p.createNodes());
    cfg.variables = [{ id: 'v1', name: 'is_admin', expression: 'key.shift()', comment: 'Check shift' }];
    cfg.assets = [
      { id: 'a1', alias: 'ico_svg', kind: 'svg', value: '<svg></svg>' },
      { id: 'a2', alias: 'ico_glyph', kind: 'glyph', value: 'E10A', color: '#38bdf8' },
      { id: 'a3', alias: 'ico_file', kind: 'file', value: 'C:\\Icons\\app.ico' },
      { id: 'a4', alias: 'ico_res', kind: 'res', value: 'shell32.dll', index: 3 },
    ];
    cfg.externalModules = [
      { id: 'e1', name: 's.nss', path: 'imports/custom/s.nss', enabled: true, slot: 'settings' },
      { id: 'e2', name: 't.nss', path: 'imports/custom/t.nss', enabled: true, slot: 'after_theme' },
      { id: 'e3', name: 'b.nss', path: 'imports/custom/b.nss', enabled: true, slot: 'before_menus' },
      { id: 'e4', name: 'a.nss', path: 'imports/custom/a.nss', enabled: true, slot: 'after_menus', condition: 'key.shift()' },
    ];
    const out = compileConfigTs(cfg);
    expect(out.files['imports/gui/assets.nss']).toContain("@ico_svg = '<svg></svg>'");
    expect(out.files['imports/gui/assets.nss']).toContain('@ico_glyph = image.glyph(\\uE10A, #38bdf8)');
    expect(out.files['imports/gui/assets.nss']).toContain('@ico_file = `C:\\Icons\\app.ico`');
    expect(out.files['imports/gui/assets.nss']).toContain('@ico_res = image.res(`shell32.dll`, 3)');
    expect(out.files['shell.nss']).toContain("import 'imports/custom/s.nss'");
    expect(out.files['shell.nss']).toContain("import 'imports/custom/t.nss'");
    expect(out.files['shell.nss']).toContain("import 'imports/custom/b.nss'");
    expect(out.files['shell.nss']).toContain("import if(key.shift(), 'imports/custom/a.nss', '')");
    expectAllFilesValid(out);
  });

  it('emits wildcard type="*" on top-level items, omits keys= on menu(), and skips unsupported loops', () => {
    const cfg = createDefaultConfig();
    cfg.menus = [
      {
        kind: 'item',
        id: 'new-top-item',
        enabled: true,
        title: 'Quick Action',
        keys: 'Ctrl+Q',
        image: { kind: 'cmd', value: '' },
        cmdType: 'cmd',
        cmd: 'notepad.exe',
        args: '"@sel.path"',
        admin: false,
        wait: false,
        isDefault: false,
        conditions: emptyConditions({ mode: 'multiple' }),
        multiCommands: [],
      },
      {
        kind: 'menu',
        id: 'submenu-keys',
        enabled: true,
        title: 'My Group',
        keys: 'Ctrl+G',
        expanded: false,
        isDefault: false,
        conditions: emptyConditions({ mode: 'multiple' }),
        children: [],
      },
      {
        kind: 'loop',
        id: 'loop-1',
        enabled: true,
        loopKind: 'foreach',
        header: '$x in [1,2]',
        children: [],
      },
    ];
    const out = compileConfigTs(cfg);
    const menus = out.files['imports/gui/menus.nss'];
    expect(menus).toContain('type="*" mode=mode.multiple title=\'Quick Action\'');
    expect(menus).toContain("keys='Ctrl+Q'");
    expect(menus).not.toContain('Ctrl+G');
    expect(menus).not.toContain('\nforeach(');
    expect(menus).toContain('// Skipped unsupported loop: foreach(');
    expect(out.warnings.some((w) => w.includes('submenu-keys') && w.includes('keys='))).toBe(true);
    expect(out.warnings.some((w) => w.includes('loop-1') && w.includes('foreach()'))).toBe(true);
    expectAllFilesValid(out);
  });

  it('emits row=<n> on items grouped into a horizontal icon row and omits row when unset', () => {
    const cfg = createDefaultConfig();
    cfg.menus = [
      {
        kind: 'item',
        id: 'ir-1',
        enabled: true,
        title: 'Copy',
        row: 1,
        cmdType: 'expr',
        cmd: 'command.copy(sel.path)',
        admin: false,
        wait: false,
        isDefault: false,
        conditions: emptyConditions({ mode: 'multiple' }),
        multiCommands: [],
      },
      {
        kind: 'item',
        id: 'ir-2',
        enabled: true,
        title: 'Normal',
        cmdType: 'cmd',
        cmd: 'notepad.exe',
        admin: false,
        wait: false,
        isDefault: false,
        conditions: emptyConditions({ mode: 'multiple' }),
        multiCommands: [],
      },
    ];
    const out = compileConfigTs(cfg);
    expect(out.files['imports/gui/menus.nss']).toContain('row=1');
    expect(out.files['imports/gui/menus.nss']).not.toContain('row=0');
  });

  it('produces deterministic identical output on repeated compiles', () => {
    const cfg = createDefaultConfig();
    expect(compileConfigTs(cfg).files).toEqual(compileConfigTs(cfg).files);
  });

  it('defaults to a clean configuration that does not add, hide, or auto-modify Windows menu items', () => {
    const cfg = createDefaultConfig();
    expect(cfg.settings.priority).toBe(0);
    expect(cfg.settings.modify.enabled).toBe(false);
    expect(cfg.settings.modify.image).toBe(0);
    expect(cfg.settings.modify.auto).toBe(false);
    expect(cfg.settings.modify.remove.duplicate).toBe(false);
    expect(cfg.settings.modify.remove.disabled).toBe(false);
    expect(cfg.settings.modify.remove.separator).toBe(false);
    expect(cfg.theme.name).toBe('modern');
    expect(cfg.theme.background.opacity).toBe('auto');
    expect(cfg.theme.background.effect).toBe(3);
    expect(cfg.theme.border.padding).toEqual([0, 4, 0, 4]);
    expect(cfg.theme.shadow.size).toBe(4);
    expect(cfg.cleanupRules.every((r) => !r.enabled)).toBe(true);
    expect(cfg.menus).toHaveLength(0);

    const out = compileConfigTs(cfg);
    expect(out.files['imports/gui/settings.nss']).toContain('priority = 0');
    expect(out.files['imports/gui/settings.nss']).toContain('enabled = false');
    expect(out.files['imports/gui/settings.nss']).toContain('auto = false');
    expect(out.files['imports/gui/settings.nss']).toContain('remove.duplicate = false');
    expect(out.files['imports/gui/theme.nss']).toContain('name = "modern"');
    expect(out.files['imports/gui/theme.nss']).toContain('opacity = auto');
    expect(out.files['imports/gui/theme.nss']).toContain('effect = 3');
    expect(out.files['imports/gui/theme.nss']).not.toContain('padding = 0');
    expect(out.files['imports/gui/theme.nss']).toContain('size = 4');
    expect(out.files['imports/gui/modify.nss']).not.toContain('modify(');
    expect(out.files['imports/gui/menus.nss']).not.toContain('menu(');
    expect(out.files['imports/gui/menus.nss']).not.toContain('item(');
    expectAllFilesValid(out);
  });

  it('stages a valid neutral shell.nss via stage_shell.py with no automatic menu modifications', () => {
    const testDir = dirname(fileURLToPath(import.meta.url));
    const scriptPath = resolve(testDir, '../scripts/stage_shell.py');
    const scriptSrc = readFileSync(scriptPath, 'utf-8');
    const match = scriptSrc.match(/CLEAN_SHELL_NSS = """([\s\S]*?)"""/);
    expect(match, 'CLEAN_SHELL_NSS constant missing in stage_shell.py').not.toBeNull();
    const cleanNss = match![1].replace(/\\t/g, '\t');
    expect(cleanNss).toContain('enabled = false');
    expect(cleanNss).toContain('auto = false');
    expect(cleanNss).toContain('remove.duplicate = false');
    expect(cleanNss).toContain('name = "system"');
    expect(cleanNss).toContain('opacity = 100');
    expect(cleanNss).toContain('effect = 0');
    expect(cleanNss).not.toContain('padding = 0');
    expect(cleanNss).toContain('size = 3');
    expect(cleanNss).not.toContain('import ');
    expect(cleanNss).not.toContain('modify(');
    expect(cleanNss).not.toContain('menu(');
    expect(cleanNss).not.toContain('item(');
    expect(validateNssTs(cleanNss).valid).toBe(true);
  });
});

describe('NSS validator against real upstream Nilesoft Shell files', () => {
  it('validates src/bin/shell.nss and src/bin/imports/*.nss with zero syntax errors', () => {
    const testDir = dirname(fileURLToPath(import.meta.url));
    const binDir = resolve(testDir, '../../src/bin');
    const filesToCheck = [resolve(binDir, 'shell.nss')];
    const importsDir = resolve(binDir, 'imports');
    for (const entry of readdirSync(importsDir)) {
      if (entry.endsWith('.nss')) filesToCheck.push(resolve(importsDir, entry));
    }
    for (const filePath of filesToCheck) {
      const content = readFileSync(filePath, 'utf-8').replace(/^\uFEFF/, '');
      const res = validateNssTs(content);
      const errors = res.diagnostics.filter((d) => d.severity === 'error');
      expect(errors, `Unexpected validator errors in ${filePath}:\n${JSON.stringify(errors, null, 2)}`).toHaveLength(0);
    }
  });

  it('accepts valid NSS snippets and catches malformed constructs', () => {
    expect(validateNssTs('settings { priority = 1 }\nmenu(title="Tools" image=\\uE10A) { item(title=\'Cmd\' cmd=\'cmd.exe\') }').valid).toBe(true);
    expect(validateNssTs('item(title="broken)').valid).toBe(false);
    expect(validateNssTs('/* open comment').diagnostics[0]?.code).toBe('CloseCommentExpected');
    expect(validateNssTs('menu(title="x") { item(title="a")').valid).toBe(false);
    expect(validateNssTs('item(title="x")]').valid).toBe(false);
    expect(validateNssTs('theme { background.color = #12345z }').diagnostics.some((d) => d.code === 'ColorInvalid')).toBe(true);
    expect(validateNssTs('item(title="\\u12Z4")').diagnostics.some((d) => d.code === 'CharacterHexaDecimalExpected')).toBe(true);
  });
});
