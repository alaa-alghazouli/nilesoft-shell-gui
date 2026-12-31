import { useEffect, useMemo, useState } from 'react';
import { resolveIsDark } from '../lib/themeUtils';
import {
  AppWindow,
  ArrowUpDown,
  ArrowUpFromLine,
  Cast,
  Check,
  ChevronRight,
  Circle,
  ClipboardPaste,
  CloudOff,
  Copy,
  Cpu,
  Disc,
  Eraser,
  ExternalLink,
  Eye,
  FolderOpen,
  HardDrive,
  History,
  Image as ImageIcon,
  Info,
  Layers,
  LayoutGrid,
  Library,
  Link2,
  Lock,
  Maximize2,
  Minimize2,
  Monitor,
  MoreHorizontal,
  Move,
  Network,
  Newspaper,
  Pencil,
  Pin,
  PlayCircle,
  Plus,
  Power,
  Printer,
  Redo2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Scissors,
  Search,
  Send,
  Settings,
  Settings2,
  Share2,
  Shield,
  SlidersHorizontal,
  SquareCheckBig,
  SquarePlus,
  Star,
  Terminal,
  Trash2,
  Type,
  Undo2,
  Unplug,
  Users,
  Wallpaper,
  X,
} from 'lucide-react';
import type {
  CleanupRule,
  FindMatchMode,
  IconRef,
  MenuTreeNode,
  ThemeConfig,
  TipColors,
  TipSettings,
} from '../types/schema';
import {
  WINDOWS_CONTEXT_MENUS,
  matchesFsoContext,
  type WinIconKey,
} from '../lib/windowsMenus';
import { IconGlyph } from './IconGlyph';

export interface LiveMenuPreviewProps {
  theme: ThemeConfig;
  tipSettings: TipSettings;
  sampleNodes?: MenuTreeNode[];
  cleanupRules?: CleanupRule[];
  newItemsEnabled?: boolean;
  newItemsImage?: boolean;
  modifyEnabled?: boolean;
  modifyImage?: number;
  modifyTitle?: boolean;
  modifyVisibility?: boolean;
  modifyParent?: boolean;
  priority?: number;
  languageOverrides?: Record<string, string>;
  contextType?: string;
  mode?: 'windows' | 'mine';
  holdShift?: boolean;
  stacked?: boolean;
  showTooltip?: boolean;
  delayMs?: number;
  highlightLabel?: React.ReactNode;
}

const EFFECT_NAMES = ['Solid', 'Transparent', 'Blur', 'Acrylic', 'Mica', 'Tabbed'];

const VIEW_DENSITY_PAD: Record<string, number> = {
  compact: 3,
  small: 4,
  medium: 6,
  large: 8,
  wide: 11,
};

const TIP_STYLE_ORDER: Array<{ key: keyof TipColors; label: string; darkFallback: [string, string]; lightFallback: [string, string] }> = [
  { key: 'default', label: 'Default', darkFallback: ['#1e2433', '#f1f5f9'], lightFallback: ['#f8fafc', '#0f172a'] },
  { key: 'primary', label: 'Primary', darkFallback: ['#1d4ed8', '#ffffff'], lightFallback: ['#1d4ed8', '#ffffff'] },
  { key: 'info', label: 'Info', darkFallback: ['#1e3a5f', '#e0f2fe'], lightFallback: ['#dbeafe', '#1e3a8a'] },
  { key: 'success', label: 'Success', darkFallback: ['#14532d', '#dcfce7'], lightFallback: ['#dcfce7', '#14532d'] },
  { key: 'warning', label: 'Warning', darkFallback: ['#713f12', '#fef9c3'], lightFallback: ['#fef9c3', '#713f12'] },
  { key: 'danger', label: 'Danger', darkFallback: ['#7f1d1d', '#fee2e2'], lightFallback: ['#fee2e2', '#7f1d1d'] },
];

const WIN_ICON_MAP: Record<WinIconKey, React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>> = {
  open: FolderOpen,
  openNewWindow: SquarePlus,
  openWith: AppWindow,
  powershell: Terminal,
  terminal: Terminal,
  pin: Pin,
  pinStart: Star,
  share: Share2,
  cast: Cast,
  users: Users,
  library: Library,
  history: History,
  wallpaper: Wallpaper,
  rotateLeft: RotateCcw,
  rotateRight: RotateCw,
  print: Printer,
  copyPath: Link2,
  send: Send,
  cut: Scissors,
  copy: Copy,
  paste: ClipboardPaste,
  undo: Undo2,
  redo: Redo2,
  shortcut: ExternalLink,
  delete: Trash2,
  rename: Pencil,
  selectAll: SquareCheckBig,
  newItem: Plus,
  refresh: RefreshCw,
  view: Eye,
  sort: ArrowUpDown,
  groupBy: Layers,
  customize: SlidersHorizontal,
  mapDrive: HardDrive,
  disconnectDrive: Unplug,
  format: Disc,
  eject: ArrowUpFromLine,
  erase: Eraser,
  recycle: Trash2,
  properties: Settings2,
  settings: Settings,
  search: Search,
  admin: Shield,
  lock: Lock,
  monitor: Monitor,
  layout: LayoutGrid,
  autoplay: PlayCircle,
  offline: CloudOff,
  network: Network,
  power: Power,
  cpu: Cpu,
  newspaper: Newspaper,
  minimize: Minimize2,
  maximize: Maximize2,
  restore: Copy,
  move: Move,
  close: X,
  type: Type,
  group: MoreHorizontal,
};

function matchesFind(label: string, query: string, mode: FindMatchMode = 'contains'): boolean {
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

function resolveColor(value: string | null | undefined, fallback: string): string {
  if (!value || value === 'auto') return fallback;
  if (value === 'transparent' || value === 'color.transparent' || value === 'none') return 'transparent';
  if (value.startsWith('color.')) return value.slice(6);
  if (value.startsWith('theme.') || value.startsWith('image.')) return fallback;
  return value;
}

function hexWithOpacity(color: string, opacity?: number | null): string {
  if (opacity == null || opacity >= 100 || color === 'transparent') return color;
  const pct = Math.max(0, Math.min(100, opacity));
  return `color-mix(in srgb, ${color} ${pct}%, transparent)`;
}

function renderWithPrefix(label: string, prefixMode: string | null | undefined) {
  if (prefixMode !== '1' || label.length === 0) return label;
  return (
    <>
      <span className="underline decoration-current underline-offset-2">{label[0]}</span>
      {label.slice(1)}
    </>
  );
}

interface PreviewRow {
  targetId?: string;
  label: string;
  source: 'custom' | 'windows' | 'group';
  keys?: string;
  submenu?: boolean;
  children?: string[];
  disabled?: boolean;
  bold?: boolean;
  labelOnly?: boolean;
  hiddenShift?: boolean;
  checked?: 'check' | 'bullet';
  separator?: boolean;
  sepBefore?: boolean;
  sepAfter?: boolean;
  admin?: boolean;
  col?: number | null;
  tipText?: string;
  tipStyle?: keyof TipColors;
  icon?: IconRef;
  winIcon?: WinIconKey;
}

export function LiveMenuPreview({
  theme,
  tipSettings,
  sampleNodes,
  cleanupRules,
  newItemsEnabled = true,
  newItemsImage = true,
  modifyEnabled = true,
  modifyImage = 1,
  modifyTitle = true,
  modifyVisibility = true,
  modifyParent = true,
  priority = 1,
  languageOverrides,
  contextType = 'file',
  mode = 'windows',
  holdShift = false,
  stacked = false,
  showTooltip = true,
  delayMs,
  highlightLabel,
}: LiveMenuPreviewProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number>(0);
  const [showTip, setShowTip] = useState<boolean>(showTooltip);
  const [activeTipKey, setActiveTipKey] = useState<keyof TipColors>('info');
  const [showSubmenu, setShowSubmenu] = useState<boolean>(false);

  useEffect(() => {
    setShowTip(showTooltip);
  }, [showTooltip]);

  const isDark = useMemo(() => resolveIsDark(theme.dark), [theme.dark]);

  const bgBase = resolveColor(theme.background.color, isDark ? '#141a28' : '#f8fafc');
  const bgOpacity = theme.background.opacity === 'auto' ? (isDark ? 82 : 92) : theme.background.opacity;
  const effect = theme.background.effect === 'auto' ? 3 : Math.min(5, Math.max(0, theme.background.effect));
  const effectLabel = EFFECT_NAMES[effect] ?? 'Auto';
  const tintResolved = theme.background.tintColor ? resolveColor(theme.background.tintColor, '') : '';

  const backgroundStyle = useMemo<React.CSSProperties>(() => {
    const grad = theme.background.gradient;
    const baseBlur =
      effect === 0
        ? undefined
        : effect === 1
        ? 'blur(2px)'
        : effect === 2
        ? 'blur(11px) saturate(1.2)'
        : effect === 3
        ? 'blur(20px) saturate(1.55)'
        : effect === 4
        ? 'blur(26px) saturate(1.35) brightness(1.04)'
        : 'blur(18px) saturate(1.25) contrast(1.03)';

    if (grad?.enabled && grad.stops.length > 0) {
      const stopCss = grad.stops
        .map((s) => `${hexWithOpacity(resolveColor(s.color, bgBase), s.opacity)} ${Math.round(s.offset * 100)}%`)
        .join(', ');
      if (grad.mode === 'radial') {
        return {
          backgroundImage: `radial-gradient(circle at ${Math.round(grad.radial[0] * 100)}% ${Math.round(grad.radial[1] * 100)}%, ${stopCss})`,
          backdropFilter: baseBlur,
          WebkitBackdropFilter: baseBlur,
        };
      }
      const dx = grad.linear[1] - grad.linear[0];
      const dy = grad.linear[3] - grad.linear[2];
      const angle = Math.round((Math.atan2(dy, dx) * 180) / Math.PI + 90);
      return {
        backgroundImage: `linear-gradient(${angle}deg, ${stopCss})`,
        backdropFilter: baseBlur,
        WebkitBackdropFilter: baseBlur,
      };
    }

    const baseBg = hexWithOpacity(bgBase, effect === 0 ? 100 : bgOpacity);
    const tintedBg =
      tintResolved && tintResolved !== 'transparent'
        ? `color-mix(in srgb, ${tintResolved} ${effect >= 3 ? 28 : 16}%, ${baseBg})`
        : baseBg;

    return {
      backgroundColor: tintedBg,
      backdropFilter: baseBlur,
      WebkitBackdropFilter: baseBlur,
    };
  }, [bgBase, bgOpacity, effect, theme.background.gradient, tintResolved]);

  const borderRadius = theme.border.radius != null ? theme.border.radius * 4 : 8;
  const itemRadius = theme.item.radius != null ? theme.item.radius * 3 : 6;
  const textNormal = resolveColor(theme.item.text.normal, isDark ? '#f1f5f9' : '#0f172a');
  const textNormalDisabled = resolveColor(theme.item.text.normalDisabled, isDark ? '#64748b' : '#94a3b8');
  const textSelect = resolveColor(theme.item.text.select, isDark ? '#ffffff' : '#0f172a');
  const textSelectDisabled = resolveColor(theme.item.text.selectDisabled, textNormalDisabled);

  const backNormal = resolveColor(theme.item.back.normal, 'transparent');
  const backNormalDisabled = resolveColor(theme.item.back.normalDisabled, 'transparent');
  const backSelect = resolveColor(theme.item.back.select, isDark ? '#2563eb' : '#dbeafe');
  const backSelectDisabled = resolveColor(theme.item.back.selectDisabled, isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)');

  const borderNormal = resolveColor(theme.item.border.normal, 'transparent');
  const borderNormalDisabled = resolveColor(theme.item.border.normalDisabled, 'transparent');
  const borderSelect = resolveColor(theme.item.border.select, 'transparent');
  const borderSelectDisabled = resolveColor(theme.item.border.selectDisabled, borderNormalDisabled);

  const symNormal = resolveColor(theme.symbol.normal, textNormal);
  const symNormalDisabled = resolveColor(theme.symbol.normalDisabled, textNormalDisabled);
  const symSelect = resolveColor(theme.symbol.select, textSelect);
  const symSelectDisabled = resolveColor(theme.symbol.selectDisabled, textSelectDisabled);

  const sepColor = hexWithOpacity(
    resolveColor(theme.separator.color, isDark ? '#334155' : '#cbd5e1'),
    theme.separator.opacity ?? 100,
  );
  const fontSize = theme.font.size ?? 13;
  const fontWeight = theme.font.weight ? theme.font.weight * 100 : 400;
  const densityPad = theme.view !== 'auto' ? VIEW_DENSITY_PAD[theme.view] : undefined;
  const rawItemPad = theme.item.padding ?? [9, 5, 9, 5];
  const itemPad: [number, number, number, number] =
    densityPad !== undefined ? [rawItemPad[0], densityPad, rawItemPad[2], densityPad] : rawItemPad;
  const itemMargin = theme.item.margin ?? [2, 1, 2, 1];
  const imgSize = theme.image.size ?? 16;
  const scaledImgSize = theme.image.scale ? imgSize : Math.min(15, imgSize);
  const imgGap = theme.image.gap ?? 9;
  const textAlign =
    theme.item.text.align === 'center'
      ? 'center'
      : theme.item.text.align === 'right'
      ? 'right'
      : 'left';

  const activeTip = theme.tipOverride ?? tipSettings;

  const contextItems = WINDOWS_CONTEXT_MENUS[contextType] ?? WINDOWS_CONTEXT_MENUS.file;

  // Build simulated custom rows from user's menu tree, filtered by active context & Shift state
  const customRows = useMemo<PreviewRow[]>(() => {
    if (!newItemsEnabled || !sampleNodes || sampleNodes.length === 0) return [];
    const mapped: PreviewRow[] = [];
    for (const n of sampleNodes) {
      if (!n.enabled) continue;
      if (n.kind !== 'loop') {
        if (!matchesFsoContext(n.conditions.types, contextType)) continue;
        if (n.conditions.holdShift && !holdShift) continue;
      }
      if (n.kind === 'separator') {
        mapped.push({ label: '', source: 'custom', separator: true });
        continue;
      }
      if (n.kind === 'loop') {
        mapped.push({
          label: `${n.loopKind}(${n.header || '...'})`,
          source: 'custom',
          submenu: true,
          children: ['Dynamic item 1', 'Dynamic item 2'],
        });
        continue;
      }
      if (n.vis === 'hidden' && !holdShift) continue;
      const baseLabel = n.title || n.titleExpr || 'Untitled';
      mapped.push({
        label: baseLabel === 'File manage' && languageOverrides?.file_manage ? languageOverrides.file_manage : baseLabel,
        source: 'custom',
        keys: n.keys ?? undefined,
        submenu: n.kind === 'menu',
        children:
          n.kind === 'menu'
            ? n.children
                .filter((c) => {
                  if (!c.enabled || c.kind === 'separator') return false;
                  if (c.kind !== 'loop') {
                    if (!matchesFsoContext(c.conditions.types, contextType)) return false;
                    if (c.conditions.holdShift && !holdShift) return false;
                    if (c.vis === 'hidden' && !holdShift) return false;
                  }
                  return true;
                })
                .map((c) =>
                  c.kind === 'menu' || c.kind === 'item'
                    ? c.title || c.titleExpr || 'Untitled'
                    : c.kind === 'loop'
                    ? `${c.loopKind}(...)`
                    : '—',
                )
            : undefined,
        disabled: n.vis === 'disable',
        labelOnly: n.vis === 'label' || n.vis === 'static',
        hiddenShift: n.vis === 'hidden',
        bold: n.isDefault,
        checked: n.checked === 1 ? 'check' : n.checked === 2 ? 'bullet' : undefined,
        sepBefore: n.sep === 'top' || n.sep === 'both',
        sepAfter: n.sep === 'bottom' || n.sep === 'both',
        admin: n.kind === 'item' ? n.admin : false,
        col: n.col ?? null,
        tipText: n.tip?.text,
        tipStyle: n.tip?.style ?? undefined,
        icon: newItemsImage ? n.image ?? undefined : undefined,
      });
    }
    return mapped;
  }, [contextType, holdShift, languageOverrides, newItemsEnabled, newItemsImage, sampleNodes]);

  // Simulate real Windows context menu for the selected case + live Cleanup rules + merge moved items into submenus
  const { rows, removedCount, movedCount, hiddenCount } = useMemo(() => {
    if (mode === 'mine') {
      return { rows: customRows, removedCount: 0, movedCount: 0, hiddenCount: 0 };
    }

    const enabledRules = modifyEnabled
      ? (cleanupRules ?? []).filter((r) => r.enabled && matchesFsoContext(r.types, contextType))
      : [];
    const customMap = new Map<string, PreviewRow>();
    const topCustomRows: PreviewRow[] = [];
    for (const c of customRows) {
      const copy: PreviewRow = { ...c, children: c.children ? [...c.children] : undefined };
      topCustomRows.push(copy);
      if (copy.submenu) customMap.set(copy.label.toLowerCase(), copy);
    }

    const virtualSubmenus = new Map<string, PreviewRow>();
    const visibleWinRows: PreviewRow[] = [];
    let removed = 0;
    let moved = 0;
    let hidden = 0;

    for (const base of contextItems) {
      let label = base.label;
      let vis: CleanupRule['visibility'] = 'keep';
      let moveTo: string | null = null;
      let icon: IconRef | undefined;
      let winIcon: WinIconKey | undefined = modifyImage === 0 ? undefined : base.winIcon;
      let keys = base.keys;
      let tipText: string | undefined;
      let checked: 'check' | 'bullet' | undefined;
      let sepBefore = base.sepBefore;
      let sepAfter = base.sepAfter;

      for (const rule of enabledRules) {
        const idHit = rule.targetIds.includes(base.id);
        const findHit = rule.findText?.trim() ? matchesFind(base.label, rule.findText, rule.findMode ?? 'contains') : false;
        if (!idHit && !findHit) continue;

        if (modifyVisibility && rule.visibility !== 'keep') vis = rule.visibility;
        if (modifyTitle && rule.rename?.trim()) label = rule.rename.trim();
        if (modifyParent && rule.moveTo?.trim()) moveTo = rule.moveTo.trim();
        if (modifyImage !== 0 && rule.image && rule.image.kind !== 'none') {
          icon = rule.image;
          winIcon = undefined;
        }
        if (rule.keys?.trim()) keys = rule.keys.trim();
        if (rule.tip?.trim()) tipText = rule.tip.trim();
        if (rule.checked === 1) checked = 'check';
        else if (rule.checked === 2) checked = 'bullet';
        if (rule.separator === 'top' || rule.separator === 'both') sepBefore = true;
        if (rule.separator === 'bottom' || rule.separator === 'both') sepAfter = true;
      }

      if (vis === 'remove') {
        removed++;
        continue;
      }
      if (vis === 'hidden') {
        hidden++;
        if (!holdShift) continue;
      }

      if (moveTo) {
        moved++;
        const key = moveTo.toLowerCase();
        const existingCustom = customMap.get(key);
        if (existingCustom) {
          existingCustom.children = [...(existingCustom.children ?? []), label];
          continue;
        }
        let group = virtualSubmenus.get(key);
        if (!group) {
          group = {
            label: moveTo,
            source: 'group',
            submenu: true,
            children: [],
            winIcon: moveTo.toLowerCase().includes('pin') ? 'pin' : 'group',
          };
          virtualSubmenus.set(key, group);
        }
        group.children = [...(group.children ?? []), label];
        continue;
      }

      visibleWinRows.push({
        targetId: base.id,
        label,
        source: 'windows',
        keys,
        bold: base.bold,
        submenu: base.submenu,
        children: base.children,
        disabled: vis === 'disable',
        labelOnly: vis === 'label' || vis === 'static',
        hiddenShift: vis === 'hidden',
        checked,
        sepBefore,
        sepAfter,
        tipText,
        icon,
        winIcon,
      });
    }

    const groupedRows = Array.from(virtualSubmenus.values());

    // Place custom items at top (priority === 1) or directly under Open (priority === 0)
    const combined: PreviewRow[] = [];
    if (priority === 1) {
      combined.push(...topCustomRows);
      if (topCustomRows.length > 0 && visibleWinRows.length > 0) combined.push({ label: '', source: 'windows', separator: true });
      combined.push(...visibleWinRows);
      if (groupedRows.length > 0) {
        combined.push({ label: '', source: 'group', separator: true });
        combined.push(...groupedRows);
      }
    } else {
      const openIdx = visibleWinRows.findIndex((r) => r.targetId === 'id.open' || r.label === 'Open');
      if (openIdx >= 0) {
        combined.push(...visibleWinRows.slice(0, openIdx + 1));
        if (topCustomRows.length > 0) {
          combined.push({ label: '', source: 'custom', separator: true });
          combined.push(...topCustomRows);
          combined.push({ label: '', source: 'windows', separator: true });
        }
        combined.push(...visibleWinRows.slice(openIdx + 1));
      } else {
        combined.push(...visibleWinRows, ...topCustomRows);
      }
      if (groupedRows.length > 0) {
        combined.push({ label: '', source: 'group', separator: true });
        combined.push(...groupedRows);
      }
    }

    return { rows: combined, removedCount: removed, movedCount: moved, hiddenCount: hidden };
  }, [cleanupRules, contextItems, contextType, customRows, holdShift, mode, modifyEnabled, modifyImage, modifyParent, modifyTitle, modifyVisibility, priority]);

  const safeHoveredIdx = rows.length > 0 ? Math.min(hoveredIdx, rows.length - 1) : -1;
  const activeRow = safeHoveredIdx >= 0 ? rows[safeHoveredIdx] : undefined;
  const effectiveTipKey: keyof TipColors = activeRow?.tipStyle || activeTipKey;
  const tipDef = TIP_STYLE_ORDER.find((s) => s.key === effectiveTipKey) ?? TIP_STYLE_ORDER[2];
  const tipPair = activeTip.colors[effectiveTipKey] ?? (isDark ? tipDef.darkFallback : tipDef.lightFallback);

  const menuWidth = theme.layout.width ?? 284;
  const popupShift = theme.layout.popupAlign ?? 0;

  const getSymColor = (sym: 'chevron' | 'checkmark' | 'bullet', isSelected: boolean, isDisabled: boolean) => {
    const sub = theme.symbol[sym];
    if (isSelected && isDisabled) return resolveColor(sub?.selectDisabled, symSelectDisabled);
    if (isSelected) return resolveColor(sub?.select, symSelect);
    if (isDisabled) return resolveColor(sub?.normalDisabled, symNormalDisabled);
    return resolveColor(sub?.normal, symNormal);
  };

  const renderCheckIcon = (checked: 'check' | 'bullet' | undefined, isSelected: boolean, isDisabled: boolean) => {
    if (checked === 'check') {
      return <Check size={Math.max(10, scaledImgSize - 2)} style={{ color: getSymColor('checkmark', isSelected, isDisabled) }} />;
    }
    if (checked === 'bullet') {
      return <Circle size={Math.max(6, scaledImgSize - 8)} fill="currentColor" style={{ color: getSymColor('bullet', isSelected, isDisabled) }} />;
    }
    return null;
  };

  const renderSeparator = (key: string) => (
    <div
      key={key}
      style={{
        height: Math.max(1, theme.separator.size ?? 1),
        background: sepColor,
        margin: theme.separator.margin
          ? `${theme.separator.margin[1]}px ${theme.separator.margin[2]}px ${theme.separator.margin[3]}px ${theme.separator.margin[0]}px`
          : '3px 8px',
      }}
    />
  );

  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-2xl border p-3"
      style={{
        borderColor: 'color-mix(in oklab, var(--border-strong) 85%, transparent)',
        backgroundImage: isDark
          ? 'radial-gradient(380px 220px at 14% 16%, rgba(20, 220, 254, 0.24), transparent 68%), radial-gradient(340px 240px at 90% 85%, rgba(20, 101, 255, 0.34), transparent 70%), linear-gradient(150deg, #071022 0%, #0d1830 52%, #050a16 100%)'
          : 'radial-gradient(360px 220px at 14% 16%, rgba(14, 165, 233, 0.26), transparent 68%), radial-gradient(340px 240px at 88% 85%, rgba(99, 102, 241, 0.18), transparent 70%), linear-gradient(150deg, #e0f2fe 0%, #e8eeff 52%, #f1f5f9 100%)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14)',
      }}
    >
      {/* Header status bar */}
      <div
        className="mb-2 flex items-center justify-between gap-2 text-[10.5px] font-medium"
        style={{ color: isDark ? 'rgba(226,232,240,0.88)' : 'rgba(15,23,42,0.78)' }}
      >
        <span className="min-w-0 truncate">
          {theme.name} · {isDark ? 'Dark' : 'Light'} · {effectLabel}
          {theme.view !== 'auto' ? ` · ${theme.view}` : ''}
          {theme.layout.rtl ? ' · RTL' : ''}
          {delayMs !== undefined ? ` · ${delayMs}ms` : ''}
        </span>
        {showTooltip && activeTip.enabled && (
          <button
            type="button"
            className="shrink-0 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] transition-colors"
            style={{
              borderColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.18)',
              background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.58)',
            }}
            onClick={() => setShowTip((v) => !v)}
          >
            {showTip ? 'Hide tip' : 'Show tip'}
          </button>
        )}
      </div>

      {/* Optional status badges */}
      {(theme.background.image || theme.tipOverride || !newItemsEnabled || !modifyEnabled) && (
        <div className="mb-2 flex flex-wrap gap-1 text-[9.5px]">
          {theme.background.image && (
            <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5" style={{ borderColor: 'rgba(255,255,255,0.2)', background: 'rgba(0,0,0,0.25)', color: '#e2e8f0' }}>
              <ImageIcon size={10} /> Texture set
            </span>
          )}
          {theme.tipOverride && (
            <span className="rounded-full border px-2 py-0.5" style={{ borderColor: 'rgba(56,189,248,0.45)', background: 'rgba(14,165,233,0.18)', color: '#bae6fd' }}>
              Custom theme tip
            </span>
          )}
          {!newItemsEnabled && (
            <span className="rounded-full border px-2 py-0.5" style={{ borderColor: 'rgba(251,191,36,0.45)', background: 'rgba(251,191,36,0.16)', color: '#fef08a' }}>
              Custom items off
            </span>
          )}
          {!modifyEnabled && (
            <span className="rounded-full border px-2 py-0.5" style={{ borderColor: 'rgba(251,191,36,0.45)', background: 'rgba(251,191,36,0.16)', color: '#fef08a' }}>
              Cleanup rules paused
            </span>
          )}
        </div>
      )}

      {/* Real Simulated Context Menu */}
      <div
        className={`flex ${stacked ? 'flex-col items-stretch' : 'flex-col items-start sm:flex-row sm:items-end'} gap-2.5`}
        dir={theme.layout.rtl ? 'rtl' : 'ltr'}
      >
        <div
          role="presentation"
          className={stacked ? '' : 'scroller max-h-[460px] overflow-y-auto'}
          style={{
            ...backgroundStyle,
            width: stacked ? '100%' : Math.min(340, Math.max(200, menuWidth)),
            maxWidth: stacked ? Math.min(340, Math.max(220, menuWidth)) : undefined,
            borderRadius,
            border: theme.border.enabled
              ? `${theme.border.size}px solid ${hexWithOpacity(resolveColor(theme.border.color, isDark ? '#3f4b66' : '#cbd5e1'), theme.border.opacity ?? 100)}`
              : 'none',
            padding: theme.border.padding
              ? `${theme.border.padding[1]}px ${theme.border.padding[2]}px ${theme.border.padding[3]}px ${theme.border.padding[0]}px`
              : 5,
            boxShadow: theme.shadow.enabled
              ? `0 ${theme.shadow.offset ?? 4}px ${Math.max(4, theme.shadow.size * 2)}px ${hexWithOpacity(resolveColor(theme.shadow.color, '#000000'), theme.shadow.opacity ?? (isDark ? 55 : 22))}`
              : 'none',
            fontFamily: theme.font.name || undefined,
            fontSize,
            fontWeight,
            fontStyle: theme.font.italic ? 'italic' : 'normal',
          }}
        >
          {rows.length === 0 ? (
            <div className="px-3 py-5 text-center text-xs opacity-70" style={{ color: textNormal }}>
              {mode === 'mine' ? 'No custom menu items match this context.' : 'All items are currently hidden or removed.'}
            </div>
          ) : (
            rows.map((row, idx) => {
              if (row.separator) return renderSeparator(`sep-${idx}`);
              const active = idx === safeHoveredIdx;
              const isDisabled = Boolean(row.disabled);
              const fg = active ? (isDisabled ? textSelectDisabled : textSelect) : isDisabled ? textNormalDisabled : textNormal;
              const bg = active ? (isDisabled ? backSelectDisabled : backSelect) : isDisabled ? backNormalDisabled : backNormal;
              const brd = active ? (isDisabled ? borderSelectDisabled : borderSelect) : isDisabled ? borderNormalDisabled : borderNormal;
              const showCheck = theme.image.align === 0 || theme.image.align === 2;
              const showImg = theme.image.enabled && (theme.image.align === 1 || theme.image.align === 2);

              return (
                <div key={`${row.source}-${row.label}-${idx}`}>
                  {row.sepBefore && renderSeparator(`sep-b-${idx}`)}
                  <button
                    type="button"
                    onMouseEnter={() => {
                      setHoveredIdx(idx);
                      setShowSubmenu(Boolean(row.submenu && row.children?.length));
                    }}
                    onFocus={() => {
                      setHoveredIdx(idx);
                      setShowSubmenu(Boolean(row.submenu && row.children?.length));
                    }}
                    onClick={() => {
                      setHoveredIdx(idx);
                      setShowSubmenu(Boolean(row.submenu && row.children?.length));
                    }}
                    className="flex items-center transition-colors"
                    style={{
                      borderRadius: itemRadius,
                      padding: `${itemPad[1]}px ${itemPad[2]}px ${itemPad[3]}px ${itemPad[0]}px`,
                      margin: `${itemMargin[1]}px ${itemMargin[2]}px ${itemMargin[3]}px ${itemMargin[0]}px`,
                      width: `calc(100% - ${itemMargin[0] + itemMargin[2]}px)`,
                      background: bg,
                      border: `1px solid ${brd}`,
                      color: fg,
                      gap: imgGap,
                      fontWeight: row.bold ? Math.max(600, fontWeight) : row.labelOnly ? 600 : fontWeight,
                      opacity: (theme.item.opacity != null ? theme.item.opacity / 100 : 1) * (row.hiddenShift ? 0.68 : 1),
                      textAlign,
                    }}
                  >
                    {showCheck && row.checked && (
                      <span className="flex shrink-0 items-center justify-center" style={{ width: scaledImgSize, height: scaledImgSize }}>
                        {renderCheckIcon(row.checked, active, isDisabled)}
                      </span>
                    )}

                    {showImg && (
                      <span className="flex shrink-0 items-center justify-center" style={{ width: scaledImgSize, height: scaledImgSize }}>
                        {row.icon && row.icon.kind !== 'none' ? (
                          <IconGlyph icon={row.icon} size={scaledImgSize} palette={theme.image.colors} isDark={isDark} />
                        ) : row.winIcon ? (
                          (() => {
                            const LucideIcon = WIN_ICON_MAP[row.winIcon];
                            return <LucideIcon size={Math.max(12, scaledImgSize - 1)} strokeWidth={1.75} />;
                          })()
                        ) : null}
                      </span>
                    )}

                    <span className="min-w-0 flex-1 truncate" style={{ textAlign }}>
                      {renderWithPrefix(row.label, theme.item.prefix)}
                      {row.hiddenShift && <span className="ml-1 text-[9px] opacity-70">(Shift)</span>}
                      {row.col ? <span className="ml-1 text-[9px] opacity-70">col {row.col}</span> : null}
                    </span>

                    {row.source === 'group' && row.children && (
                      <span className="rounded px-1 text-[9px] opacity-65" style={{ background: 'rgba(255,255,255,0.08)' }}>
                        {row.children.length}
                      </span>
                    )}
                    {row.admin && <Shield size={11} className="shrink-0 opacity-75" aria-label="Runs as admin" />}
                    {row.keys && <span className="shrink-0 text-[10px] opacity-65">{row.keys}</span>}
                    {row.submenu && (
                      <ChevronRight
                        size={13}
                        className={`shrink-0 ${theme.layout.rtl ? 'rotate-180' : ''}`}
                        style={{ color: getSymColor('chevron', active, isDisabled) }}
                      />
                    )}
                  </button>
                  {row.sepAfter && renderSeparator(`sep-a-${idx}`)}
                </div>
              );
            })
          )}
        </div>

        {/* Submenu flyout preview (shows moved Windows items inside More options / File manage / Terminal / etc.) */}
        {stacked && showSubmenu && activeRow?.children && activeRow.children.length > 0 && (
          <div
            className="rounded-lg border px-2.5 py-2 text-[11px]"
            style={{
              ...backgroundStyle,
              borderRadius: Math.max(4, borderRadius - 2),
              borderColor: theme.border.enabled
                ? hexWithOpacity(resolveColor(theme.border.color, isDark ? '#3f4b66' : '#cbd5e1'), theme.border.opacity ?? 100)
                : 'rgba(255,255,255,0.16)',
              color: textNormal,
              marginTop: Math.max(-8, Math.min(18, popupShift)),
              marginInlineStart: 14,
            }}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[9.5px] opacity-70">
              <span className="truncate font-semibold">{activeRow.label} ({activeRow.children.length})</span>
              <div className="flex shrink-0 items-center gap-1.5">
                <span>align {popupShift}</span>
                <button
                  type="button"
                  onClick={() => setShowSubmenu(false)}
                  aria-label="Close submenu preview"
                  className="rounded p-0.5 transition-opacity hover:opacity-100"
                >
                  <X size={11} />
                </button>
              </div>
            </div>
            <div className="scroller max-h-72 space-y-0.5 overflow-y-auto">
              {activeRow.children.map((ch, ci) => (
                <div key={`${ch}-${ci}`} className="truncate rounded px-1.5 py-0.5" style={{ background: 'rgba(255,255,255,0.05)' }}>
                  {ch}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tooltip preview with live style switcher */}
        {activeTip.enabled && showTip && (
          <div className="space-y-1.5">
            <div
              className="flex items-start gap-2 border text-[11px] shadow-lg"
              style={{
                maxWidth: Math.max(180, Math.min(310, Math.round(activeTip.width * 0.68))),
                backgroundColor: hexWithOpacity(resolveColor(tipPair[0], '#1e3a5f'), activeTip.opacity),
                color: resolveColor(tipPair[1], '#e0f2fe'),
                borderColor: resolveColor(activeTip.border, 'rgba(255,255,255,0.22)'),
                borderRadius: activeTip.radius * 4,
                padding: `${activeTip.padding[1]}px ${activeTip.padding[2]}px ${activeTip.padding[3]}px ${activeTip.padding[0]}px`,
                backdropFilter: 'blur(12px)',
              }}
            >
              <Info size={13} className="mt-0.5 shrink-0" />
              <span className="leading-snug">
                {activeRow?.tipText
                  ? activeRow.tipText
                  : highlightLabel ?? <>Hover any row to inspect &amp; test its submenu</>}
              </span>
            </div>

            {stacked && (
              <div className="flex flex-wrap items-center gap-1 xl:flex-nowrap" aria-label="Preview tooltip style">
                {TIP_STYLE_ORDER.map((st) => {
                  const selected = effectiveTipKey === st.key;
                  const pair = activeTip.colors[st.key] ?? (isDark ? st.darkFallback : st.lightFallback);
                  return (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => setActiveTipKey(st.key)}
                      title={`Preview ${st.label} tooltip color`}
                      className="shrink-0 rounded-full border px-1.5 py-0.5 text-[8.5px] font-medium transition-opacity"
                      style={{
                        borderColor: selected ? 'var(--accent)' : 'rgba(255,255,255,0.16)',
                        background: selected ? pair[0] : 'rgba(255,255,255,0.06)',
                        color: selected ? pair[1] : isDark ? '#cbd5e1' : '#334155',
                        opacity: selected ? 1 : 0.78,
                      }}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live cleanup impact bar */}
      {mode === 'windows' && (removedCount > 0 || movedCount > 0 || hiddenCount > 0) && (
        <div
          className="mt-2.5 flex flex-wrap gap-x-2 gap-y-0.5 border-t pt-2 text-[10px]"
          style={{
            borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.1)',
            color: isDark ? 'rgba(226,232,240,0.75)' : 'rgba(15,23,42,0.68)',
          }}
        >
          <span>{removedCount} removed</span>
          <span>· {movedCount} grouped</span>
          {hiddenCount > 0 && <span>· {hiddenCount} Shift-only</span>}
        </div>
      )}
    </div>
  );
}
