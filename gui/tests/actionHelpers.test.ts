import { describe, expect, it } from 'vitest';
import {
  SPECIAL_FOLDERS,
  buildBuiltinPatch,
  buildCopyToFolderPatch,
  buildCreateFilePatch,
  buildMoveToFolderPatch,
  buildTerminalPatch,
  detectActionMode,
  parseCopyMoveState,
} from '../src/lib/actionHelpers';
import { createDefaultConfig, emptyConditions } from '../src/lib/defaults';
import { compileConfigTs } from '../src/lib/nssCompiler';
import { validateNssTs } from '../src/lib/nssValidator';
import type { ItemNodeData } from '../src/types/schema';

function baseItem(overrides: Partial<ItemNodeData> = {}): ItemNodeData {
  return {
    kind: 'item',
    id: 'test-action',
    enabled: true,
    title: 'Test Action',
    image: { kind: 'none', value: '' },
    cmdType: 'cmd',
    cmd: '',
    admin: false,
    wait: false,
    isDefault: false,
    conditions: emptyConditions({ types: ['file'] }),
    multiCommands: [],
    ...overrides,
  };
}

describe('No-code ActionBuilder helpers', () => {
  it('builds valid PowerShell and native io.copy() actions for Copy to Folder', () => {
    const psPatch = buildCopyToFolderPatch({
      destination: "D:\\John's Backups",
      createDir: true,
      overwrite: true,
      useNative: false,
      perItem: true,
    });
    expect(psPatch.cmdType).toBe('cmd-ps');
    expect(psPatch.window).toBe('hidden');
    expect(psPatch.invoke).toBe(1);
    expect(psPatch.cmd).toContain("D:\\John''s Backups");
    expect(psPatch.cmd).toContain('Copy-Item -LiteralPath');

    const nativePatch = buildCopyToFolderPatch({
      destination: 'D:\\Backups',
      createDir: false,
      overwrite: false,
      useNative: true,
      perItem: false,
    });
    expect(nativePatch.cmdType).toBe('expr');
    expect(nativePatch.cmd).toBe("io.copy(sel.path, path.join('D:\\Backups', sel.file.name), 1 | 16)");

    const cfg = createDefaultConfig();
    cfg.menus = [baseItem(psPatch), baseItem({ id: 'native-copy', ...nativePatch })];
    const out = compileConfigTs(cfg);
    expect(out.warnings).toEqual([]);
    for (const src of Object.values(out.files)) {
      expect(validateNssTs(src).valid).toBe(true);
    }
    expect(out.files['imports/gui/menus.nss']).toContain('invoke="multiple"');
  });

  it('builds valid Move to Folder, Create File, and Terminal/Shell actions', () => {
    const movePatch = buildMoveToFolderPatch({
      destination: 'D:\\Archive',
      createDir: true,
      overwrite: true,
      useNative: false,
      perItem: false,
    });
    expect(movePatch.cmd).toContain('Move-Item -LiteralPath');

    const createPatch = buildCreateFilePatch({
      fileName: 'README.md',
      content: 'Hello',
      overwrite: false,
    });
    expect(createPatch.cmd).toContain('Set-Content -LiteralPath');

    const cmdPatch = buildTerminalPatch({
      shell: 'cmd-prompt',
      command: 'git status',
      keepOpen: true,
      startInDir: true,
    });
    expect(cmdPatch.cmdType).toBe('cmd-prompt');
    expect(cmdPatch.cmd).toBe('/K git status');
    expect(cmdPatch.args).toBeNull();
    expect(cmdPatch.dir).toBe('@sel.dir');

    const psPatch = buildTerminalPatch({
      shell: 'cmd-pwsh',
      command: 'Get-ChildItem',
      keepOpen: false,
      startInDir: true,
    });
    expect(psPatch.cmdType).toBe('cmd-pwsh');
    expect(psPatch.cmd).toContain('-NoProfile -Command');

    const cfg = createDefaultConfig();
    cfg.menus = [
      baseItem({ id: 'mv', ...movePatch }),
      baseItem({ id: 'cf', ...createPatch }),
      baseItem({ id: 'sh1', ...cmdPatch }),
      baseItem({ id: 'sh2', ...psPatch }),
      baseItem({ id: 'b1', ...buildBuiltinPatch('command.copy_to_folder', '') }),
      baseItem({ id: 'b2', ...buildBuiltinPatch('command.navigate', 'user.downloads') }),
    ];
    const out = compileConfigTs(cfg);
    expect(out.warnings).toEqual([]);
    for (const src of Object.values(out.files)) {
      expect(validateNssTs(src).valid).toBe(true);
    }
  });

  it('detects existing action modes accurately when re-opening items', () => {
    expect(detectActionMode(baseItem(buildCopyToFolderPatch({ destination: 'D:\\B', createDir: true, overwrite: true, useNative: false, perItem: false })))).toBe('copyFolder');
    expect(detectActionMode(baseItem(buildMoveToFolderPatch({ destination: 'D:\\A', createDir: false, overwrite: true, useNative: true, perItem: false })))).toBe('moveFolder');
    expect(detectActionMode(baseItem(buildCreateFilePatch({ fileName: 'a.txt', content: '', overwrite: true })))).toBe('createFile');
    expect(detectActionMode(baseItem(buildTerminalPatch({ shell: 'cmd-prompt', command: 'dir', keepOpen: true, startInDir: true })))).toBe('terminal');
    expect(detectActionMode(baseItem({ cmdType: 'expr', cmd: 'command.copy(sel.path)' }))).toBe('copyText');
    expect(detectActionMode(baseItem({ cmdType: 'expr', cmd: 'command.restart_explorer' }))).toBe('builtin');
    expect(detectActionMode(baseItem({ cmdType: 'expr', cmd: SPECIAL_FOLDERS[0].expr }))).toBe('openFolder');
    expect(detectActionMode(baseItem({ cmdType: 'cmd', cmd: 'https://nilesoft.org' }))).toBe('openUrl');
    expect(detectActionMode(baseItem({ cmdType: 'multi' }))).toBe('multi');
    expect(parseCopyMoveState(baseItem({ cmd: 'notepad.exe' }), 'copy').createDir).toBe(true);
    expect(parseCopyMoveState(baseItem({ cmd: 'notepad.exe' }), 'copy').overwrite).toBe(true);
  });

  it('emits col and expanded on modify() rules and guards image+checked conflict', () => {
    const cfg = createDefaultConfig();
    cfg.cleanupRules = [
      {
        id: 'r1',
        enabled: true,
        label: 'Test rule',
        targetIds: ['id.open_with'],
        types: ['file'],
        excludeTypes: ['desktop'],
        visibility: 'keep',
        col: 2,
        expanded: true,
        checked: 1,
        invoke: 1,
        image: { kind: 'glyph', value: 'E100' },
        imageSelect: { kind: 'builtin', value: 'copy' },
      },
    ];
    cfg.menus = [
      baseItem({
        id: 'i1',
        checked: 1,
        image: { kind: 'glyph', value: 'E100' },
        imageSelect: { kind: 'builtin', value: 'edit' },
        cmdType: 'multi',
        cmd: '',
        multiCommands: [
          { cmdType: 'cmd', cmd: 'notepad.exe', verb: 'edit', invoke: 1, admin: false, wait: false },
        ],
      }),
    ];
    const out = compileConfigTs(cfg);
    // Properties.cpp::parse_modify_properties rejects col= and expanded= inside modify().
    expect(out.files['imports/gui/modify.nss']).not.toContain('col=2');
    expect(out.files['imports/gui/modify.nss']).not.toContain('expanded=true');
    expect(out.files['imports/gui/modify.nss']).toContain('type="file|~desktop"');
    expect(out.files['imports/gui/modify.nss']).toContain('invoke="multiple"');
    expect(out.files['imports/gui/modify.nss']).toContain('image.select=icon.copy');
    expect(out.files['imports/gui/modify.nss']).toContain('checked=1');
    expect(out.files['imports/gui/modify.nss']).not.toContain('image=\\uE100');
    expect(out.files['imports/gui/menus.nss']).not.toContain('image=\\uE100');
    expect(out.files['imports/gui/menus.nss']).toContain('image.select=icon.edit');
    expect(out.files['imports/gui/menus.nss']).toContain('verb=\'edit\'');
    expect(out.files['imports/gui/menus.nss']).toContain('invoke="multiple"');
    expect(out.warnings.length).toBeGreaterThanOrEqual(4);
  });
});
