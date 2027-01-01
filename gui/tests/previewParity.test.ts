import { describe, expect, it } from 'vitest';
import {
  TIP_STYLE_ORDER,
  VIEW_DENSITY_PAD,
  applyRowPositionOverrides,
  filterDiscoveredForContext,
  matchesCleanupRule,
  matchesSelectionMode,
  normalizeSeparators,
  placeCustomItems,
  radiusToPx,
  resolveEffectiveThemeMetrics,
} from '../src/components/previewHelpers';
import { createDefaultTheme } from '../src/lib/defaults';
import { themePresetsCatalog } from '../src/lib/catalogs';
import type { ThemeConfig } from '../src/types/schema';

describe('Preview <-> C++ Theme.h parity', () => {
  it('matches C++ VIEWMODE constants (src/dll/src/Include/Theme.h:69-90)', () => {
    expect(VIEW_DENSITY_PAD).toEqual({
      compact: 0,
      small: 2,
      medium: 4,
      large: 8,
      wide: 10,
    });
  });

  it('matches C++ Theme::radius() curve (src/dll/src/Include/Theme.h:340-351)', () => {
    expect(radiusToPx(0)).toBe(0);
    expect(radiusToPx(1)).toBe(4);
    expect(radiusToPx(2)).toBe(8);
    expect(radiusToPx(3)).toBe(12);
    expect(radiusToPx(4)).toBe(16);
    expect(radiusToPx(99)).toBe(4);
    expect(radiusToPx(null, 8)).toBe(8);
  });

  it('matches C++ Theme::set_symbols_as_text() BGR->RGB tooltip fallbacks', () => {
    const byKey = Object.fromEntries(TIP_STYLE_ORDER.map((t) => [t.key, t]));
    expect(byKey.primary.darkFallback).toEqual(['#263c71', '#ffffff']);
    expect(byKey.info.darkFallback).toEqual(['#392c57', '#ffffff']);
    expect(byKey.success.darkFallback).toEqual(['#284b19', '#ffffff']);
    expect(byKey.warning.darkFallback).toEqual(['#614e1b', '#ffffff']);
    expect(byKey.danger.darkFallback).toEqual(['#531005', '#ffffff']);
    expect(byKey.primary.lightFallback).toEqual(['#dee9f7', '#000000']);
    expect(byKey.info.lightFallback).toEqual(['#e9d8fc', '#000000']);
    expect(byKey.success.lightFallback).toEqual(['#e6f6de', '#000000']);
    expect(byKey.warning.lightFallback).toEqual(['#fbf6d0', '#000000']);
    expect(byKey.danger.lightFallback).toEqual(['#f6e8e9', '#000000']);
  });

  it('defaults to Windows 11 compact glass menu style', () => {
    const theme = createDefaultTheme();
    expect(theme.presetId).toBe('win11-glass');
    expect(theme.name).toBe('modern');
    expect(theme.background.effect).toBe(3);
    expect(theme.background.opacity).toBe('auto');

    const dark = resolveEffectiveThemeMetrics(theme, true);
    expect(dark.bgBase).toBe('#2c2c2c');
    expect(dark.bgOpacity).toBe(82);
    expect(dark.borderColor).toBe('rgba(255,255,255,0.08)');
    expect(dark.borderPadding).toEqual([0, 4, 0, 4]);
    expect(dark.itemPadding).toEqual([10, 4, 10, 4]);
    expect(dark.itemMargin).toEqual([4, 0, 4, 0]);
    expect(dark.borderRadius).toBe(8);
    expect(dark.itemRadius).toBe(4);
    expect(dark.fontSize).toBe(13);

    const light = resolveEffectiveThemeMetrics(theme, false);
    expect(light.bgBase).toBe('#f9f9f9');
    expect(light.bgOpacity).toBe(90);
    expect(light.borderColor).toBe('rgba(0,0,0,0.09)');
  });

  it('resolves system theme to compact native Windows 11 defaults', () => {
    const theme = createDefaultTheme();
    theme.presetId = 'system-auto';
    theme.name = 'system';
    theme.background.effect = 0;
    theme.background.opacity = 100;
    theme.border.padding = null;
    theme.border.radius = null;
    theme.item.padding = null;
    theme.item.margin = null;
    theme.item.radius = null;
    theme.font.size = null;
    theme.separator.margin = null;

    const dark = resolveEffectiveThemeMetrics(theme, true);
    expect(dark.bgBase).toBe('#2b2b2b');
    expect(dark.bgOpacity).toBe(100);
    expect(dark.borderPadding).toEqual([2, 2, 2, 2]);
    expect(dark.itemPadding).toEqual([8, 2, 8, 2]);
    expect(dark.itemMargin).toEqual([2, 0, 2, 0]);
    expect(dark.borderRadius).toBe(8);
    expect(dark.itemRadius).toBe(4);
    expect(dark.imageGap).toBe(10);
    expect(dark.separatorMargin).toEqual([8, 3, 8, 3]);
    expect(dark.fontSize).toBe(12);

    const light = resolveEffectiveThemeMetrics(theme, false);
    expect(light.bgBase).toBe('#f9f9f9');
    expect(light.backSelect).toBe('#e5e5e5');
    expect(light.separatorColor).toBe('#d7d7d7');
  });

  it('resolves modern (auto) theme with non-zero translucent opacity matching ContextMenu.cpp', () => {
    const theme = createDefaultTheme();
    theme.name = 'modern';
    theme.background.opacity = 'auto';
    theme.background.effect = 'auto';
    theme.font.size = null;

    const dark = resolveEffectiveThemeMetrics(theme, true);
    expect(dark.effect).toBe(3);
    expect(dark.bgOpacity).toBe(82);
    expect(dark.bgBase).toBe('#2c2c2c');
    expect(dark.borderPadding).toEqual([0, 4, 0, 4]);
    expect(dark.itemPadding).toEqual([10, 4, 10, 4]);
    expect(dark.itemMargin).toEqual([4, 0, 4, 0]);
    expect(dark.fontSize).toBe(14);

    const light = resolveEffectiveThemeMetrics(theme, false);
    expect(light.effect).toBe(3);
    expect(light.bgOpacity).toBe(90);
    expect(light.bgBase).toBe('#f9f9f9');
  });

  it('forces opaque 100% opacity when effect = 0 (ContextMenu.cpp:3197)', () => {
    const theme = createDefaultTheme();
    theme.background.effect = 0;
    theme.background.opacity = 35;
    const m = resolveEffectiveThemeMetrics(theme, true);
    expect(m.bgOpacity).toBe(100);
  });

  it('lets explicit item.padding override view.* density (ContextMenu.cpp:3215 vs 3416)', () => {
    const theme = createDefaultTheme();
    theme.item.padding = null;
    theme.view = 'wide';
    const fromView = resolveEffectiveThemeMetrics(theme, true);
    expect(fromView.itemPadding[1]).toBe(10);
    expect(fromView.itemPadding[3]).toBe(10);

    theme.item.padding = [12, 1, 12, 1];
    const overridden = resolveEffectiveThemeMetrics(theme, true);
    expect(overridden.itemPadding).toEqual([12, 1, 12, 1]);
  });

  it('disables border and shadow when toggled off or zeroed', () => {
    const theme = createDefaultTheme();
    theme.border.enabled = false;
    theme.shadow.size = 0;
    const m = resolveEffectiveThemeMetrics(theme, true);
    expect(m.borderEnabled).toBe(false);
    expect(m.borderSize).toBe(0);
    expect(m.shadowEnabled).toBe(false);
  });

  it('resolves white, black, and classic built-in themes accurately', () => {
    const white = createDefaultTheme();
    white.name = 'white';
    white.separator.size = null;
    expect(resolveEffectiveThemeMetrics(white, false).bgBase).toBe('#ffffff');
    expect(resolveEffectiveThemeMetrics(white, false).separatorSize).toBe(3);

    const black = createDefaultTheme();
    black.name = 'black';
    black.separator.size = null;
    expect(resolveEffectiveThemeMetrics(black, true).bgBase).toBe('#000000');
    expect(resolveEffectiveThemeMetrics(black, true).separatorSize).toBe(3);

    const classic = createDefaultTheme();
    classic.name = 'classic';
    classic.border.radius = null;
    classic.item.radius = null;
    const cm = resolveEffectiveThemeMetrics(classic, false);
    // Per ContextMenu.cpp:2817, Classic delegates to Theme::Light(false)/Dark(false)
    expect(cm.borderRadius).toBe(8);
    expect(cm.itemRadius).toBe(4);
    expect(cm.backSelect).toBe('#e5e5e5');
    expect(cm.textSelect).toBe('#000000');
  });

  it('resolves every catalog preset with valid numeric geometry', () => {
    for (const preset of themePresetsCatalog) {
      const base = createDefaultTheme();
      const merged: ThemeConfig = {
        ...base,
        ...(preset.theme as Partial<ThemeConfig>),
        background: { ...base.background, ...(preset.theme.background ?? {}) },
        item: {
          ...base.item,
          ...(preset.theme.item ?? {}),
          text: { ...base.item.text, ...(preset.theme.item?.text ?? {}) },
          back: { ...base.item.back, ...(preset.theme.item?.back ?? {}) },
          border: { ...base.item.border, ...(preset.theme.item?.border ?? {}) },
        },
        border: { ...base.border, ...(preset.theme.border ?? {}) },
        shadow: { ...base.shadow, ...(preset.theme.shadow ?? {}) },
        separator: { ...base.separator, ...(preset.theme.separator ?? {}) },
      };
      for (const isDark of [true, false]) {
        const res = resolveEffectiveThemeMetrics(merged, isDark);
        expect(res.bgOpacity).toBeGreaterThanOrEqual(0);
        expect(res.bgOpacity).toBeLessThanOrEqual(100);
        expect(res.borderRadius).toBeGreaterThanOrEqual(0);
        expect(res.itemRadius).toBeGreaterThanOrEqual(0);
        expect(res.fontSize).toBeGreaterThanOrEqual(6);
      }
    }
  });
});

describe('Preview <-> C++ ContextMenu.cpp item placement parity', () => {
  type Row = { label: string; pos?: string | null; separator?: boolean; sepBefore?: boolean; sepAfter?: boolean };
  const sep = (): Row => ({ label: '---', separator: true });
  const winRows: Row[] = [
    { label: 'Open' },
    { label: 'Open with' },
    { label: 'Share', sepBefore: true },
    { label: 'Copy as path' },
    { label: 'Cut', sepBefore: true },
    { label: 'Properties', sepBefore: true },
  ];

  it('places pos="top" before built-in items and pos="bottom" after', () => {
    const out = placeCustomItems(
      winRows,
      [
        { label: 'TopItem', pos: 'top' },
        { label: 'BotItem', pos: 'bottom' },
      ],
      'file',
      sep,
    );
    expect(out[0].label).toBe('TopItem');
    expect(out[out.length - 1].label).toBe('BotItem');
  });

  it('places auto items at bottom for edit, top for taskbar/recyclebin, and near middle separator otherwise', () => {
    const custom: Row[] = [{ label: 'Custom' }];

    const editOut = placeCustomItems(winRows, custom, 'edit', sep);
    expect(editOut[editOut.length - 1].label).toBe('Custom');

    const tbOut = placeCustomItems(winRows, custom, 'taskbar', sep);
    expect(tbOut[0].label).toBe('Custom');

    const rbOut = placeCustomItems(winRows, custom, 'recyclebin', sep);
    expect(rbOut[0].label).toBe('Custom');

    const fileOut = placeCustomItems(winRows, custom, 'file', sep);
    const idx = fileOut.findIndex((r) => r.label === 'Custom');
    expect(idx).toBeGreaterThan(1);
    expect(idx).toBeLessThan(fileOut.length - 1);
  });

  it('supports numeric pos and strips leading/trailing/duplicate separators', () => {
    const out = placeCustomItems(
      winRows,
      [{ label: 'IndexOne', pos: '1' }],
      'file',
      sep,
    );
    expect(out[1].label).toBe('IndexOne');
    expect(out[0].separator).toBeFalsy();
    expect(out[out.length - 1].separator).toBeFalsy();

    const cleaned = normalizeSeparators([
      { label: '---', separator: true },
      { label: 'First', sepBefore: true },
      { label: '---', separator: true },
      { label: '---', separator: true },
      { label: 'Last', sepAfter: true },
      { label: '---', separator: true },
    ]);
    expect(cleaned.map((r) => r.label)).toEqual(['First', '---', 'Last']);
    expect(cleaned[0].sepBefore).toBe(false);
    expect(cleaned[cleaned.length - 1].sepAfter).toBe(false);
  });

  it('mirrors C++ selection mode matching (ContextMenu.cpp:349 + Selections.cpp:362)', () => {
    // Omitted mode defaults to single in C++
    expect(matchesSelectionMode(null, 'single', 'file')).toBe(true);
    expect(matchesSelectionMode(null, 'multiple', 'file')).toBe(false);
    // Explicit multiple shows for both single and multiple selections
    expect(matchesSelectionMode('multiple', 'single', 'file')).toBe(true);
    expect(matchesSelectionMode('multiple', 'multiple', 'file')).toBe(true);
    // Taskbar always allows
    expect(matchesSelectionMode('single', 'multiple', 'taskbar')).toBe(true);
  });
});

describe('Discovered third-party app items filtering & CLSID rule matching', () => {
  it('filters discovered items by active context, Shift-only extended flag, and duplicates', () => {
    const discovered = [
      { label: 'Open with Code', contexts: ['file', 'dir'], extended: false },
      { label: 'Git Bash Here', contexts: ['dir', 'back.dir'], extended: false },
      { label: 'Secret Shift Tool', contexts: ['file'], extended: true },
      { label: 'Open', contexts: ['file'], extended: false }, // duplicates built-in
    ];
    const withoutShift = filterDiscoveredForContext(discovered, ['Open', 'Copy'], 'file', false);
    expect(withoutShift.map((i) => i.label)).toEqual(['Open with Code']);

    const withShift = filterDiscoveredForContext(discovered, ['Open', 'Copy'], 'file', true);
    expect(withShift.map((i) => i.label)).toEqual(['Open with Code', 'Secret Shift Tool']);

    const dirItems = filterDiscoveredForContext(discovered, ['Open'], 'dir', false);
    expect(dirItems.map((i) => i.label)).toEqual(['Open with Code', 'Git Bash Here']);
  });

  it('matches inherited FSO contexts when filtering discovered app items', () => {
    const discovered = [
      { label: 'Folder BG Tool', contexts: ['back'], extended: false },
      { label: 'Drive Tool', contexts: ['drive'], extended: false },
      { label: 'Desktop Item', contexts: ['desktop'], extended: false },
    ];
    expect(filterDiscoveredForContext(discovered, [], 'back.dir', false).map((i) => i.label)).toEqual([
      'Folder BG Tool',
    ]);
    expect(filterDiscoveredForContext(discovered, [], 'back.desktop', false).map((i) => i.label)).toEqual([
      'Folder BG Tool',
      'Desktop Item',
    ]);
    expect(filterDiscoveredForContext(discovered, [], 'fixed', false).map((i) => i.label)).toEqual([
      'Drive Tool',
    ]);
  });

  it('includes all discovered app items (verbs and handlers) by default and can hide handlers', () => {
    const discovered = [
      { label: 'Open with Code', source: 'verb', contexts: ['file'], extended: false },
      { label: '7-Zip', source: 'handler', contexts: ['file'], extended: false },
    ];
    expect(filterDiscoveredForContext(discovered, ['Open'], 'file', false).map((i) => i.label)).toEqual([
      'Open with Code',
      '7-Zip',
    ]);
    expect(filterDiscoveredForContext(discovered, ['Open'], 'file', false, false).map((i) => i.label)).toEqual([
      'Open with Code',
    ]);
  });

  it('applies cleanup position overrides (top, bottom, numeric) to built-in rows', () => {
    const rows = [
      { label: 'Open' },
      { label: 'Share', pos: 'bottom' },
      { label: 'Properties', pos: 'top' },
      { label: 'Copy', pos: '1' },
    ];
    expect(applyRowPositionOverrides(rows).map((r) => r.label)).toEqual([
      'Properties',
      'Copy',
      'Open',
      'Share',
    ]);
  });

  it('matches cleanup rules by CLSID (case-insensitive), targetId, or findText', () => {
    const item = {
      id: 'handler:7zip',
      label: '7-Zip',
      clsid: '{23170F69-40C1-278A-1000-000100020000}',
    };
    expect(matchesCleanupRule({ clsid: '{23170f69-40c1-278a-1000-000100020000}' }, item)).toBe(true);
    expect(matchesCleanupRule({ clsid: '{00000000-0000-0000-0000-000000000000}' }, item)).toBe(false);
    expect(matchesCleanupRule({ findText: '7-zip', findMode: 'contains' }, item)).toBe(true);
    expect(matchesCleanupRule({ targetIds: ['handler:7zip'] }, item)).toBe(true);
  });
});
