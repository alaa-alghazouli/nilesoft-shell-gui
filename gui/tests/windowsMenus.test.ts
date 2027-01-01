import { describe, expect, it } from 'vitest';
import fsoCatalog from '../src/catalog/fso.json';
import idsCatalog from '../src/catalog/ids.json';
import {
  PREVIEW_CONTEXTS,
  WINDOWS_CONTEXT_MENUS,
  getWin11CompactMenu,
  matchesFsoContext,
} from '../src/lib/windowsMenus';

describe('Windows context menu simulations', () => {
  it('provides a non-empty simulated menu for every FSO context type in fso.json plus Desktop Background', () => {
    expect(PREVIEW_CONTEXTS.length).toBe(fsoCatalog.length + 1);
    expect(PREVIEW_CONTEXTS.some((c) => c.value === 'back.desktop' && c.label === 'Desktop Background')).toBe(true);
    expect(WINDOWS_CONTEXT_MENUS['back.desktop']?.length).toBeGreaterThan(0);
    for (const entry of fsoCatalog) {
      const items = WINDOWS_CONTEXT_MENUS[entry.value];
      expect(items, `Missing menu for context "${entry.value}"`).toBeDefined();
      expect(items.length, `Empty menu for context "${entry.value}"`).toBeGreaterThan(0);
    }
  });

  it('uses valid Shell id.* entries from ids.json across every simulated menu', () => {
    const validIds = new Set(idsCatalog);
    const invalid: string[] = [];
    for (const [ctx, items] of Object.entries(WINDOWS_CONTEXT_MENUS)) {
      for (const item of items) {
        if (item.id.startsWith('id.') && !validIds.has(item.id)) {
          invalid.push(`${ctx}: ${item.id}`);
        }
      }
    }
    expect(invalid).toEqual([]);
  });

  it('matches FSO types with Nilesoft Shell parent inheritance and aliases', () => {
    expect(matchesFsoContext([], 'taskbar')).toBe(true);
    expect(matchesFsoContext(['file'], 'file')).toBe(true);
    expect(matchesFsoContext(['file'], 'dir')).toBe(false);
    expect(matchesFsoContext(['directory'], 'dir')).toBe(true);
    expect(matchesFsoContext(['dir.back'], 'back.dir')).toBe(true);
    expect(matchesFsoContext(['back'], 'back.dir')).toBe(true);
    expect(matchesFsoContext(['back'], 'back.desktop')).toBe(true);
    expect(matchesFsoContext(['desktop'], 'back.desktop')).toBe(true);
    expect(matchesFsoContext(['back.desktop'], 'back.desktop')).toBe(true);
    expect(matchesFsoContext(['back.dir'], 'back.desktop')).toBe(false);
    expect(matchesFsoContext(['file'], 'back.desktop')).toBe(false);
    expect(matchesFsoContext(['back'], 'back.usb')).toBe(true);
    expect(matchesFsoContext(['back'], 'dir')).toBe(false);
    expect(matchesFsoContext(['back.drive'], 'back.remote')).toBe(true);
    expect(matchesFsoContext(['back.drive'], 'back.dir')).toBe(false);
    expect(matchesFsoContext(['back.namespace'], 'back.recyclebin')).toBe(true);
    expect(matchesFsoContext(['drive'], 'usb')).toBe(true);
    expect(matchesFsoContext(['drive'], 'fixed')).toBe(true);
    expect(matchesFsoContext(['drive'], 'file')).toBe(false);
    expect(matchesFsoContext(['root'], 'remote')).toBe(true);
    expect(matchesFsoContext(['namespace'], 'recyclebin')).toBe(true);
    expect(matchesFsoContext(['namespace'], 'computer')).toBe(true);
    expect(matchesFsoContext(['namespace'], 'taskbar')).toBe(false);
  });

  it('provides Windows 11 compact glass menu definitions for Explorer contexts', () => {
    const file = getWin11CompactMenu('file');
    expect(file.supportsShowMore).toBe(true);
    expect(file.toolbar.map((b) => b.id)).toEqual(['cut', 'copy', 'rename', 'share', 'delete']);
    expect(file.items.length).toBeGreaterThan(0);

    const desktop = getWin11CompactMenu('back.desktop');
    expect(desktop.supportsShowMore).toBe(true);
    expect(desktop.toolbar.map((b) => b.id)).toEqual(['paste']);

    const taskbar = getWin11CompactMenu('taskbar');
    expect(taskbar.supportsShowMore).toBe(false);
  });
});
