import type { FindMatchMode, ThemeConfig, TipColors } from '../types/schema';
import { matchesFsoContext } from '../lib/windowsMenus';

export const EFFECT_NAMES = ['Solid', 'Transparent', 'Blur', 'Acrylic', 'Mica', 'Tabbed'] as const;

/** Exact mirror of `VIEWMODE` in `src/dll/src/Include/Theme.h:69-90` (top/bottom item padding in px). */
export const VIEW_DENSITY_PAD: Record<string, number> = {
  compact: 0,
  small: 2,
  medium: 4,
  large: 8,
  wide: 10,
};

/** Exact mirror of `Theme::radius()` in `src/dll/src/Include/Theme.h:340-351`. */
export function radiusToPx(value: number | null | undefined, fallback = 4): number {
  if (value == null) return fallback;
  switch (value) {
    case 0:
      return 0;
    case 1:
      return 4;
    case 2:
      return 8;
    case 3:
      return 12;
    case 4:
      return 16;
    default:
      return 4;
  }
}

/** Exact mirror of `Theme::set_symbols_as_text()` in `src/dll/src/Include/Theme.h:265-295` (BGR converted to RGB hex). */
export const TIP_STYLE_ORDER: Array<{
  key: keyof TipColors;
  label: string;
  darkFallback: [string, string];
  lightFallback: [string, string];
}> = [
  { key: 'default', label: 'Default', darkFallback: ['#2b2b2b', '#ffffff'], lightFallback: ['#f9f9f9', '#000000'] },
  { key: 'primary', label: 'Primary', darkFallback: ['#263c71', '#ffffff'], lightFallback: ['#dee9f7', '#000000'] },
  { key: 'info', label: 'Info', darkFallback: ['#392c57', '#ffffff'], lightFallback: ['#e9d8fc', '#000000'] },
  { key: 'success', label: 'Success', darkFallback: ['#284b19', '#ffffff'], lightFallback: ['#e6f6de', '#000000'] },
  { key: 'warning', label: 'Warning', darkFallback: ['#614e1b', '#ffffff'], lightFallback: ['#fbf6d0', '#000000'] },
  { key: 'danger', label: 'Danger', darkFallback: ['#531005', '#ffffff'], lightFallback: ['#f6e8e9', '#000000'] },
];

export interface ResolvedThemeMetrics {
  bgBase: string;
  bgOpacity: number;
  effect: number;
  borderEnabled: boolean;
  borderSize: number;
  borderColor: string;
  borderOpacity: number;
  borderRadius: number;
  borderPadding: [number, number, number, number];
  itemRadius: number;
  itemPadding: [number, number, number, number];
  itemMargin: [number, number, number, number];
  itemOpacity: number;
  textNormal: string;
  textNormalDisabled: string;
  textSelect: string;
  textSelectDisabled: string;
  backNormal: string;
  backNormalDisabled: string;
  backSelect: string;
  backSelectDisabled: string;
  borderNormal: string;
  borderNormalDisabled: string;
  borderSelect: string;
  borderSelectDisabled: string;
  separatorSize: number;
  separatorColor: string;
  separatorOpacity: number;
  separatorMargin: [number, number, number, number];
  shadowEnabled: boolean;
  shadowSize: number;
  shadowOffset: number;
  shadowColor: string;
  shadowOpacity: number;
  fontSize: number;
  fontWeight: number;
  imageSize: number;
  imageGap: number;
}

/**
 * Mirrors built-in C++ theme initialization in `src/dll/src/Include/Theme.h`
 * (`Default`, `Light(false)`, `Dark(false)`, `Modern`, `White`, `Black`) and
 * evaluation order in `src/dll/src/ContextMenu.cpp:2710-3430`.
 */
export function resolveEffectiveThemeMetrics(theme: ThemeConfig, isDark: boolean): ResolvedThemeMetrics {
  const kind = (theme.name || 'system').toLowerCase();
  const effect = theme.background.effect === 'auto' ? 3 : Math.min(5, Math.max(0, theme.background.effect));
  const transparent = effect > 0;

  // Defaults from Theme.h (Windows 11 baseline)
  let bgDefault = isDark ? '#2b2b2b' : '#f9f9f9';
  let borderSizeDefault = 1;
  let borderColorDefault = isDark ? '#3e3e3e' : '#e5e5e5';
  let borderRadiusDefault = 8; // radius(2)
  let borderPadDefault: [number, number, number, number] = [2, 2, 2, 2];
  let itemRadiusDefault = 4; // radius(1)
  let itemPadDefault: [number, number, number, number] = [8, 2, 8, 2];
  let itemMarginDefault: [number, number, number, number] = [2, 0, 2, 0];
  let textNormalDefault = isDark ? '#ffffff' : '#000000';
  let textDisabledDefault = isDark ? '#6d6d6d' : '#9f9f9f';
  let backSelectDefault = isDark ? '#414141' : '#e5e5e5';
  let sepSizeDefault = 1;
  let sepColorDefault = isDark ? '#3e3e3e' : '#d7d7d7';
  let sepMarginDefault: [number, number, number, number] = [8, 3, 8, 3];
  let shadowOpacityDefault = isDark ? 25 : 6; // 0x10 / 255 ≈ 6%
  let fontSizeDefault = 12;

  if (kind === 'modern') {
    bgDefault = isDark ? '#2c2c2c' : '#f9f9f9';
    borderSizeDefault = transparent && isDark ? 1 : 0;
    borderColorDefault = transparent
      ? isDark
        ? 'rgba(255,255,255,0.08)'
        : 'rgba(0,0,0,0.09)'
      : bgDefault;
    borderRadiusDefault = 8;
    borderPadDefault = [0, 4, 0, 4];
    itemRadiusDefault = 4;
    itemPadDefault = [10, 4, 10, 4];
    itemMarginDefault = [4, 0, 4, 0];
    textNormalDefault = isDark ? '#ffffff' : '#000000';
    textDisabledDefault = isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)';
    backSelectDefault = transparent
      ? isDark
        ? 'rgba(255,255,255,0.06)'
        : 'rgba(0,0,0,0.03)'
      : isDark
      ? '#383838'
      : '#f0f0f0';
    sepSizeDefault = 1;
    sepColorDefault = transparent
      ? isDark
        ? 'rgba(255,255,255,0.08)'
        : 'rgba(0,0,0,0.08)'
      : isDark
      ? '#3d3d3d'
      : '#eaeaea';
    sepMarginDefault = [0, 4, 0, 4];
    shadowOpacityDefault = isDark ? 13 : 6; // 0x20/255 ≈ 13%, 0x10/255 ≈ 6%
    fontSizeDefault = 14;
  } else if (kind === 'white') {
    bgDefault = '#ffffff';
    borderSizeDefault = transparent ? 1 : 0;
    borderColorDefault = '#e3e3e3';
    borderRadiusDefault = 8;
    borderPadDefault = [0, 4, 0, 4];
    itemRadiusDefault = 4;
    itemPadDefault = [10, 4, 10, 4];
    itemMarginDefault = [4, 0, 4, 0];
    textNormalDefault = '#000000';
    textDisabledDefault = '#808080';
    backSelectDefault = '#f0f0f0';
    sepSizeDefault = 3;
    sepColorDefault = transparent ? 'transparent' : '#ffffff';
    sepMarginDefault = [0, 4, 0, 4];
    shadowOpacityDefault = 6;
    fontSizeDefault = 14;
  } else if (kind === 'black') {
    bgDefault = '#000000';
    borderSizeDefault = transparent ? 1 : 0;
    borderColorDefault = transparent ? '#000000' : 'rgba(255,255,255,0.05)';
    borderRadiusDefault = 8;
    borderPadDefault = [0, 4, 0, 4];
    itemRadiusDefault = 4;
    itemPadDefault = [10, 4, 10, 4];
    itemMarginDefault = [4, 0, 4, 0];
    textNormalDefault = '#ffffff';
    textDisabledDefault = '#808080';
    backSelectDefault = transparent ? 'rgba(255,255,255,0.06)' : '#202020';
    sepSizeDefault = 3;
    sepColorDefault = transparent ? 'transparent' : '#000000';
    sepMarginDefault = [0, 4, 0, 4];
    shadowOpacityDefault = 25;
    fontSizeDefault = 14;
  } else if (kind === 'classic') {
    // Per ContextMenu.cpp:2817, ThemeType::Classic delegates to Theme::Dark(false) / Theme::Light(false)
    // which on Windows 11 uses borderRadius=8, itemRadius=4, and native neutral selection fills.
    bgDefault = isDark ? '#2b2b2b' : '#f9f9f9';
    borderSizeDefault = 1;
    borderColorDefault = isDark ? '#3e3e3e' : '#e5e5e5';
    borderRadiusDefault = 8;
    borderPadDefault = [2, 2, 2, 2];
    itemRadiusDefault = 4;
    itemPadDefault = [8, 2, 8, 2];
    itemMarginDefault = [2, 0, 2, 0];
    textNormalDefault = isDark ? '#ffffff' : '#000000';
    textDisabledDefault = isDark ? '#6d6d6d' : '#9f9f9f';
    backSelectDefault = isDark ? '#414141' : '#e5e5e5';
    sepSizeDefault = 1;
    sepColorDefault = isDark ? '#3e3e3e' : '#d7d7d7';
    sepMarginDefault = [8, 3, 8, 3];
    shadowOpacityDefault = isDark ? 25 : 6;
    fontSizeDefault = 12;
  }

  const bgBase = resolveColor(theme.background.color, bgDefault);
  // Per ContextMenu.cpp:3184-3200: effect=0 forces opaque (100%); opacity=auto uses 82% dark / 90% light when translucent.
  const bgOpacity =
    effect === 0
      ? 100
      : theme.background.opacity === 'auto'
      ? isDark
        ? 82
        : 90
      : Math.min(100, Math.max(0, theme.background.opacity));

  // Per ContextMenu.cpp:3215-3221 then 3416-3419: view sets item top/bottom padding first,
  // and explicit theme.item.padding overrides it afterwards.
  const viewPad = theme.view !== 'auto' ? VIEW_DENSITY_PAD[theme.view] : undefined;
  const itemPadding: [number, number, number, number] = theme.item.padding
    ? [...theme.item.padding]
    : viewPad !== undefined
    ? [itemPadDefault[0], viewPad, itemPadDefault[2], viewPad]
    : itemPadDefault;

  const borderSizeRaw = Math.min(10, Math.max(0, theme.border.size ?? borderSizeDefault));
  const borderEnabled = theme.border.enabled && borderSizeRaw > 0 && (theme.border.opacity ?? 100) > 0;
  const borderSize = borderEnabled ? borderSizeRaw : 0;

  const shadowSize = Math.min(30, Math.max(0, theme.shadow.size ?? 3));
  const shadowOpacity = theme.shadow.opacity ?? shadowOpacityDefault;
  const shadowEnabled = theme.shadow.enabled && shadowSize > 0 && shadowOpacity > 0;

  const textNormal = resolveColor(theme.item.text.normal, textNormalDefault);
  const textNormalDisabled = resolveColor(theme.item.text.normalDisabled, textDisabledDefault);
  const textSelect = resolveColor(theme.item.text.select, textNormal);
  const textSelectDisabled = resolveColor(theme.item.text.selectDisabled, textNormalDisabled);

  return {
    bgBase,
    bgOpacity,
    effect,
    borderEnabled,
    borderSize,
    borderColor: resolveColor(theme.border.color, borderColorDefault),
    borderOpacity: theme.border.opacity ?? 100,
    borderRadius: radiusToPx(theme.border.radius, borderRadiusDefault),
    borderPadding: theme.border.padding ? [...theme.border.padding] : borderPadDefault,
    itemRadius: radiusToPx(theme.item.radius, itemRadiusDefault),
    itemPadding,
    itemMargin: theme.item.margin ? [...theme.item.margin] : itemMarginDefault,
    itemOpacity: theme.item.opacity != null ? Math.min(100, Math.max(0, theme.item.opacity)) : 100,
    textNormal,
    textNormalDisabled,
    textSelect,
    textSelectDisabled,
    backNormal: resolveColor(theme.item.back.normal, 'transparent'),
    backNormalDisabled: resolveColor(theme.item.back.normalDisabled, 'transparent'),
    backSelect: resolveColor(theme.item.back.select, backSelectDefault),
    backSelectDisabled: resolveColor(theme.item.back.selectDisabled, transparent ? (isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)') : 'transparent'),
    borderNormal: resolveColor(theme.item.border.normal, 'transparent'),
    borderNormalDisabled: resolveColor(theme.item.border.normalDisabled, 'transparent'),
    borderSelect: resolveColor(theme.item.border.select, 'transparent'),
    borderSelectDisabled: resolveColor(theme.item.border.selectDisabled, resolveColor(theme.item.border.normalDisabled, 'transparent')),
    separatorSize: Math.max(1, theme.separator.size ?? sepSizeDefault),
    separatorColor: resolveColor(theme.separator.color, sepColorDefault),
    separatorOpacity: theme.separator.opacity ?? 100,
    separatorMargin: theme.separator.margin ? [...theme.separator.margin] : sepMarginDefault,
    shadowEnabled,
    shadowSize,
    shadowOffset: theme.shadow.offset ?? 2,
    shadowColor: resolveColor(theme.shadow.color, '#000000'),
    shadowOpacity,
    fontSize: theme.font.size ?? fontSizeDefault,
    fontWeight: theme.font.weight ? theme.font.weight * 100 : 400,
    imageSize: theme.image.size ?? 16,
    imageGap: theme.image.gap ?? 10,
  };
}

/**
 * Removes leading, trailing, and consecutive duplicate separators so preview matches
 * `OnInitMenuPopup` + `MENU::insert` cleanup (`ContextMenu.cpp:1347-1373`).
 */
export function normalizeSeparators<T extends { separator?: boolean; sepBefore?: boolean; sepAfter?: boolean }>(
  list: T[],
): T[] {
  const out: T[] = [];
  for (const row of list) {
    if (row.separator) {
      if (out.length === 0) continue;
      const prev = out[out.length - 1];
      if (prev.separator || prev.sepAfter) continue;
      out.push(row);
      continue;
    }
    const copy = { ...row };
    if (out.length === 0 && copy.sepBefore) copy.sepBefore = false;
    else if (copy.sepBefore) {
      const prev = out[out.length - 1];
      if (prev.separator || prev.sepAfter) copy.sepBefore = false;
    }
    out.push(copy);
  }
  while (out.length > 0 && out[out.length - 1].separator) {
    out.pop();
  }
  if (out.length > 0 && out[out.length - 1].sepAfter) {
    out[out.length - 1] = { ...out[out.length - 1], sepAfter: false };
  }
  return out;
}

/**
 * Mirrors custom item positioning in `src/dll/src/ContextMenu.cpp:1143-1245`:
 * - `pos="top"` -> before built-in items
 * - `pos="bottom"` -> after built-in items
 * - `pos="middle"` -> middle of the list
 * - numeric `pos` (e.g. `1`, `2`) -> explicit 0-based index
 * - `pos="auto"` (default) -> bottom for `edit`, top for `taskbar` / `recyclebin`,
 *   otherwise at the separator nearest the middle (`findpos()`).
 */
export function placeCustomItems<T extends { pos?: string | null; separator?: boolean; sepBefore?: boolean; sepAfter?: boolean }>(
  visibleWinRows: T[],
  customRows: T[],
  contextType: string,
  makeSeparator: () => T,
): T[] {
  const top: T[] = [];
  const auto: T[] = [];
  const middle: T[] = [];
  const bottom: T[] = [];
  const numeric: Array<{ index: number; row: T }> = [];

  for (const row of customRows) {
    const p = (row.pos ?? 'auto').trim().toLowerCase();
    if (p === 'top' || p === '0') top.push(row);
    else if (p === 'bottom') bottom.push(row);
    else if (p === 'middle') middle.push(row);
    else if (/^\d+$/.test(p)) numeric.push({ index: Math.max(0, Number(p)), row });
    else auto.push(row);
  }

  const items: T[] = [];
  if (top.length > 0) {
    items.push(...top);
    if (visibleWinRows.length > 0) items.push(makeSeparator());
  }
  items.push(...visibleWinRows);

  const findMiddleSeparator = (list: T[]): number => {
    const c = list.length;
    if (c === 0) return 0;
    const mid = Math.floor(c / 2);
    for (let i = mid; i >= 0; i--) {
      if (list[i].separator || list[i].sepBefore) return i;
    }
    for (let i = mid; i < c; i++) {
      if (list[i].separator || list[i].sepBefore) return i;
    }
    return mid;
  };

  if (auto.length > 0) {
    let idx = 0;
    if (contextType === 'edit') {
      idx = items.length;
    } else if (contextType === 'taskbar' || contextType === 'recyclebin') {
      idx = 0;
    } else {
      idx = findMiddleSeparator(items);
    }
    const insert: T[] = [];
    const prev = idx > 0 ? items[idx - 1] : undefined;
    const next = idx < items.length ? items[idx] : undefined;
    if (prev && !prev.separator && !prev.sepAfter) insert.push(makeSeparator());
    insert.push(...auto);
    if (next && !next.separator && !next.sepBefore) insert.push(makeSeparator());
    items.splice(idx, 0, ...insert);
  }

  if (middle.length > 0) {
    const midIdx = Math.floor(items.length / 2);
    const insert: T[] = [];
    if (midIdx > 0 && !items[midIdx - 1].separator) insert.push(makeSeparator());
    insert.push(...middle);
    if (midIdx < items.length && !items[midIdx].separator) insert.push(makeSeparator());
    items.splice(midIdx, 0, ...insert);
  }

  if (bottom.length > 0) {
    if (items.length > 0 && !items[items.length - 1].separator) items.push(makeSeparator());
    items.push(...bottom);
  }

  for (const entry of numeric) {
    const clamped = Math.min(entry.index, items.length);
    items.splice(clamped, 0, entry.row);
  }

  return normalizeSeparators(items);
}

/**
 * Applies `CleanupRule.position` overrides (`top`, `bottom`, or numeric index)
 * to built-in Windows/app preview rows so position edits show live in the preview.
 */
export function applyRowPositionOverrides<T extends { pos?: string | null }>(rows: T[]): T[] {
  const top: T[] = [];
  const middle: T[] = [];
  const bottom: T[] = [];
  const numeric: Array<{ index: number; row: T }> = [];
  for (const row of rows) {
    const p = row.pos?.trim().toLowerCase() ?? '';
    if (!p || p === 'auto') middle.push(row);
    else if (p === 'top' || p === '0') top.push(row);
    else if (p === 'bottom') bottom.push(row);
    else if (/^\d+$/.test(p)) numeric.push({ index: Math.max(0, Number(p)), row });
    else middle.push(row);
  }
  const out = [...top, ...middle, ...bottom];
  for (const entry of numeric) {
    out.splice(Math.min(entry.index, out.length), 0, entry.row);
  }
  return out;
}

/**
 * Mirrors C++ selection-mode & modifier filtering (`ContextMenu.cpp:305-360` + `Selections.cpp:362-375`).
 * Note: omitted `mode` on a menu item defaults to `single` in `ContextMenu.cpp:349`.
 */
export function matchesSelectionMode(
  itemMode: string | null | undefined,
  activeMode: 'single' | 'multiple',
  contextType: string,
): boolean {
  if (contextType === 'taskbar') return true;
  const effective = (itemMode ?? 'single').trim().toLowerCase();
  if (!effective || effective === 'none' || effective === 'multiple') return true;
  if (effective === 'single') return activeMode === 'single';
  if (effective === 'multi_single') return true;
  if (effective === 'multi_unique') return activeMode === 'single';
  return true;
}

/**
 * Check whether a CleanupRule targets a Windows built-in or discovered app menu item
 * via `targetIds`, `clsid` (case-insensitive), or `findText` + `findMode`.
 */
export function matchesCleanupRule(
  rule: {
    targetIds?: string[];
    clsid?: string | null;
    findText?: string | null;
    findMode?: FindMatchMode | null;
  },
  item: { id?: string; label: string; clsid?: string | null },
): boolean {
  const idHit = item.id && rule.targetIds?.includes(item.id);
  const clsidHit =
    Boolean(rule.clsid?.trim()) &&
    Boolean(item.clsid?.trim()) &&
    rule.clsid!.trim().toUpperCase() === item.clsid!.trim().toUpperCase();
  const findHit = rule.findText?.trim()
    ? matchesFind(item.label, rule.findText, rule.findMode ?? 'contains')
    : false;
  return Boolean(idHit || clsidHit || findHit);
}

/**
 * Filter real Windows-discovered third-party items for the active preview context,
 * hiding `Extended` (Shift-only) verbs unless Shift is held, hiding opaque COM
 * shell extensions (`source === 'handler'`) unless `includeHandlers` is true, and
 * deduplicating against built-in Windows items.
 */
export function filterDiscoveredForContext<
  T extends { label: string; contexts: string[]; extended: boolean; source?: string },
>(
  discovered: T[],
  existingLabels: Iterable<string>,
  activeContext: string,
  holdShift: boolean,
  includeHandlers = true,
): T[] {
  const taken = new Set(Array.from(existingLabels, (l) => l.trim().toLowerCase()));
  const out: T[] = [];
  for (const item of discovered) {
    if (item.source === 'handler' && !includeHandlers) continue;
    if (item.extended && !holdShift) continue;
    if (!matchesFsoContext(item.contexts, activeContext)) continue;
    const key = item.label.trim().toLowerCase();
    if (!key || taken.has(key)) continue;
    taken.add(key);
    out.push(item);
  }
  return out;
}

export function matchesFind(label: string, query: string, mode: FindMatchMode = 'contains'): boolean {
  const hay = label.toLowerCase();
  const q = query.trim().toLowerCase();
  if (!q) return false;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wordRe = new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, 'iu');
  switch (mode) {
    case 'contains':
      return hay.includes(q);
    case 'wholeWord':
      return wordRe.test(label);
    case 'startsWith':
      return hay.startsWith(q);
    case 'endsWith':
      return hay.endsWith(q);
    case 'notContains':
      return !hay.includes(q);
    case 'notContainsWord':
      return !wordRe.test(label);
    case 'notEndsWith':
      return !hay.endsWith(q);
    case 'notStartsWith':
      return !hay.startsWith(q);
  }
}

export function resolveColor(value: string | null | undefined, fallback: string): string {
  if (!value || value === 'auto') return fallback;
  if (value === 'transparent' || value === 'color.transparent' || value === 'none') return 'transparent';
  if (value.startsWith('color.')) return value.slice(6);
  if (value.startsWith('theme.') || value.startsWith('image.')) return fallback;
  return value;
}

export function hexWithOpacity(color: string, opacity?: number | null): string {
  if (opacity == null || opacity >= 100 || color === 'transparent') return color;
  const pct = Math.max(0, Math.min(100, opacity));
  return `color-mix(in srgb, ${color} ${pct}%, transparent)`;
}
