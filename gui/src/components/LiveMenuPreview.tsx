import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { resolveIsDark } from '../lib/themeUtils';
import {
  EFFECT_NAMES,
  TIP_STYLE_ORDER,
  applyRowPositionOverrides,
  filterDiscoveredForContext,
  hexWithOpacity,
  matchesCleanupRule,
  matchesSelectionMode,
  normalizeSeparators,
  placeCustomItems,
  resolveColor,
  resolveEffectiveThemeMetrics,
} from './previewHelpers';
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
  EyeOff,
  Filter,
  FolderInput,
  FolderOpen,
  GripVertical,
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
  ArrowDown,
  ArrowUp,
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
  DiscoveredMenuItem,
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

import type { CleanupFocusTarget, QuickCleanupAction, QuickCleanupTarget } from '../state/store';

export interface LiveMenuPreviewProps {
  theme: ThemeConfig;
  tipSettings: TipSettings;
  sampleNodes?: MenuTreeNode[];
  cleanupRules?: CleanupRule[];
  discoveredItems?: DiscoveredMenuItem[];
  includeAppExtensions?: boolean;
  onQuickCleanup?: (item: DiscoveredMenuItem, action: 'remove' | 'hidden' | 'move') => void;
  onQuickCleanupTarget?: (target: QuickCleanupTarget, action: QuickCleanupAction) => void;
  onEditCleanupItem?: (target: CleanupFocusTarget) => void;
  onEditCustomNode?: (nodeId: string) => void;
  onReorderCustomNode?: (activeId: string, overId: string) => boolean;
  onMoveCustomNode?: (nodeId: string, direction: -1 | 1) => boolean;
  onUpdateCustomNode?: (nodeId: string, updater: (node: MenuTreeNode) => MenuTreeNode) => void;
  onDuplicateCustomNode?: (nodeId: string) => string | null;
  onDeleteCustomNode?: (nodeId: string) => void;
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
  selectionMode?: 'single' | 'multiple';
  mode?: 'windows' | 'mine';
  holdShift?: boolean;
  stacked?: boolean;
  showTooltip?: boolean;
  delayMs?: number;
  highlightLabel?: React.ReactNode;
}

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
  nodeId?: string;
  targetId?: string;
  clsid?: string | null;
  discoveredRef?: DiscoveredMenuItem;
  hasRule?: boolean;
  label: string;
  source: 'custom' | 'windows' | 'app' | 'group';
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
  pos?: string | null;
  parent?: string | null;
  admin?: boolean;
  col?: number | null;
  row?: number | null;
  rowItems?: PreviewRow[];
  tipText?: string;
  tipStyle?: keyof TipColors;
  icon?: IconRef;
  winIcon?: WinIconKey;
}

interface SortablePreviewItemProps {
  id?: string;
  sortable: boolean;
  children: (dragHandleProps: {
    attributes: Record<string, unknown>;
    listeners: Record<string, unknown> | undefined;
    isDragging: boolean;
  }) => React.ReactNode;
}

function SortablePreviewItem({ id, sortable, children }: SortablePreviewItemProps) {
  const hook = useSortable({ id: id ?? '__non-sortable__', disabled: !sortable || !id });
  const style: React.CSSProperties | undefined =
    sortable && id
      ? {
          transform: CSS.Transform.toString(hook.transform),
          transition: hook.transition,
          opacity: hook.isDragging ? 0.6 : 1,
          position: hook.isDragging ? 'relative' : undefined,
          zIndex: hook.isDragging ? 20 : undefined,
        }
      : undefined;

  return (
    <div ref={sortable && id ? hook.setNodeRef : undefined} style={style}>
      {children({
        attributes: (hook.attributes ?? {}) as unknown as Record<string, unknown>,
        listeners: hook.listeners as Record<string, unknown> | undefined,
        isDragging: hook.isDragging,
      })}
    </div>
  );
}

export function LiveMenuPreview({
  theme,
  tipSettings,
  sampleNodes,
  cleanupRules,
  discoveredItems,
  includeAppExtensions = true,
  onQuickCleanup,
  onQuickCleanupTarget,
  onEditCleanupItem,
  onEditCustomNode,
  onReorderCustomNode,
  onMoveCustomNode,
  onUpdateCustomNode,
  onDuplicateCustomNode,
  onDeleteCustomNode,
  newItemsEnabled = true,
  newItemsImage = true,
  modifyEnabled = true,
  modifyImage = 1,
  modifyTitle = true,
  modifyVisibility = true,
  modifyParent = true,
  languageOverrides,
  contextType = 'file',
  selectionMode = 'single',
  mode = 'windows',
  holdShift = false,
  stacked = false,
  showTooltip = true,
  delayMs,
  highlightLabel,
}: LiveMenuPreviewProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number>(0);
  const [hoveredRowBtnIdx, setHoveredRowBtnIdx] = useState<number>(0);
  const [showTip, setShowTip] = useState<boolean>(showTooltip);
  const [activeTipKey, setActiveTipKey] = useState<keyof TipColors>('info');
  const [showSubmenu, setShowSubmenu] = useState<boolean>(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; row: PreviewRow } | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const menuPopoverRef = useRef<HTMLDivElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    setShowTip(showTooltip);
  }, [showTooltip]);

  useEffect(() => {
    if (!contextMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuPopoverRef.current && !menuPopoverRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    const onScroll = () => setContextMenu(null);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [contextMenu]);

  const isDark = useMemo(() => resolveIsDark(theme.dark), [theme.dark]);
  const m = useMemo(() => resolveEffectiveThemeMetrics(theme, isDark), [theme, isDark]);

  const { bgBase, bgOpacity, effect } = m;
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

  const {
    borderRadius,
    itemRadius,
    textNormal,
    textNormalDisabled,
    textSelect,
    textSelectDisabled,
    backNormal,
    backNormalDisabled,
    backSelect,
    backSelectDisabled,
    borderNormal,
    borderNormalDisabled,
    borderSelect,
    borderSelectDisabled,
    fontSize,
    fontWeight,
    itemPadding: itemPad,
    itemMargin,
    imageSize: imgSize,
    imageGap: imgGap,
  } = m;

  const symNormal = resolveColor(theme.symbol.normal, textNormal);
  const symNormalDisabled = resolveColor(theme.symbol.normalDisabled, textNormalDisabled);
  const symSelect = resolveColor(theme.symbol.select, textSelect);
  const symSelectDisabled = resolveColor(theme.symbol.selectDisabled, textSelectDisabled);

  const sepColor = hexWithOpacity(m.separatorColor, m.separatorOpacity);
  const scaledImgSize = theme.image.scale ? imgSize : Math.min(15, imgSize);
  const textAlign =
    theme.item.text.align === 'center'
      ? 'center'
      : theme.item.text.align === 'right'
      ? 'right'
      : 'left';

  const activeTip = theme.tipOverride ?? tipSettings;

  const contextItems = WINDOWS_CONTEXT_MENUS[contextType] ?? WINDOWS_CONTEXT_MENUS.file;

  const isDesktopContext = contextType === 'back.desktop' || contextType === 'desktop';

  // Build simulated custom rows from user's menu tree, filtered by active context, desktopOnly & Shift state
  const customRows = useMemo<PreviewRow[]>(() => {
    if (!newItemsEnabled || !sampleNodes || sampleNodes.length === 0) return [];
    const mapped: PreviewRow[] = [];
    for (const n of sampleNodes) {
      if (!n.enabled) continue;
      if (n.kind !== 'loop') {
        if (!matchesFsoContext(n.conditions.types, contextType)) continue;
        if (n.conditions.excludeTypes.length > 0 && matchesFsoContext(n.conditions.excludeTypes, contextType)) continue;
        if (!matchesSelectionMode(n.conditions.mode, selectionMode, contextType)) continue;
        if (n.conditions.desktopOnly && !isDesktopContext) continue;
        if (n.conditions.holdShift && !holdShift) continue;
        if (n.conditions.holdCtrl || n.conditions.holdAlt) continue;
      }
      if (n.kind === 'separator') {
        mapped.push({ nodeId: n.id, label: '', source: 'custom', separator: true });
        continue;
      }
      if (n.kind === 'loop') {
        // Loop blocks are skipped by compiler because shell.dll Parser.cpp does not support for()/foreach().
        continue;
      }
      if (n.vis === 'hidden' && !holdShift) continue;
      const baseLabel = n.title || n.titleExpr || 'Untitled';
      mapped.push({
        nodeId: n.id,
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
                    if (c.conditions.excludeTypes.length > 0 && matchesFsoContext(c.conditions.excludeTypes, contextType)) return false;
                    if (c.conditions.desktopOnly && !isDesktopContext) return false;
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
        pos: n.pos ?? null,
        parent: n.parent ?? null,
        admin: n.kind === 'item' ? n.admin : false,
        col: n.col ?? null,
        row: n.kind === 'item' ? n.row ?? null : null,
        tipText: n.tip?.text,
        tipStyle: n.tip?.style ?? undefined,
        icon: newItemsImage ? n.image ?? undefined : undefined,
      });
    }
    return mapped;
  }, [contextType, holdShift, isDesktopContext, languageOverrides, newItemsEnabled, newItemsImage, sampleNodes, selectionMode]);

  // Simulate real Windows context menu for the selected case + live Cleanup rules + merge moved items into submenus
  const { rows, removedCount, movedCount, hiddenCount } = useMemo(() => {
    if (mode === 'mine') {
      return { rows: normalizeSeparators(customRows), removedCount: 0, movedCount: 0, hiddenCount: 0 };
    }

    const enabledRules = modifyEnabled
      ? (cleanupRules ?? []).filter((r) => {
          if (!r.enabled || !matchesFsoContext(r.types, contextType)) return false;
          const cw = r.customWhere?.trim() ?? '';
          if (/^\s*(?:window|wnd)\.is_desktop\s*$/i.test(cw) && !isDesktopContext) return false;
          if (/^\s*!(?:window|wnd)\.is_desktop\s*$/i.test(cw) && isDesktopContext) return false;
          return true;
        })
      : [];
    const customMap = new Map<string, PreviewRow>();
    const topCustomRows: PreviewRow[] = [];
    const customRowGroups = new Map<number, PreviewRow>();
    const virtualSubmenus = new Map<string, PreviewRow>();
    for (const c of customRows) {
      const copy: PreviewRow = { ...c, children: c.children ? [...c.children] : undefined };
      if (copy.submenu) customMap.set(copy.label.toLowerCase(), copy);
    }
    for (const c of customRows) {
      const copy: PreviewRow = { ...c, children: c.children ? [...c.children] : undefined };
      const parentTarget = copy.parent?.trim();
      if (parentTarget) {
        const key = parentTarget.toLowerCase();
        const existingCustom = customMap.get(key);
        if (existingCustom) {
          existingCustom.children = [...(existingCustom.children ?? []), copy.label];
          continue;
        }
        let group = virtualSubmenus.get(key);
        if (!group) {
          group = {
            label: parentTarget,
            source: 'group',
            submenu: true,
            children: [],
            winIcon: key.includes('pin') ? 'pin' : 'group',
          };
          virtualSubmenus.set(key, group);
        }
        group.children = [...(group.children ?? []), copy.label];
        continue;
      }
      if (!copy.submenu && !copy.separator && copy.row && copy.row > 0) {
        const existingBar = customRowGroups.get(copy.row);
        if (existingBar) {
          existingBar.rowItems = [...(existingBar.rowItems ?? []), copy];
          continue;
        }
        const bar: PreviewRow = {
          ...copy,
          rowItems: [copy],
        };
        customRowGroups.set(copy.row, bar);
        topCustomRows.push(bar);
        continue;
      }
      topCustomRows.push(copy.submenu ? (customMap.get(copy.label.toLowerCase()) ?? copy) : copy);
    }

    const visibleWinRows: PreviewRow[] = [];
    let removed = 0;
    let moved = 0;
    let hidden = 0;

    const matchingApps = filterDiscoveredForContext(
      discoveredItems ?? [],
      contextItems.map((it) => it.label),
      contextType,
      holdShift,
      includeAppExtensions,
    );

    const combinedBase: Array<{
      id: string;
      label: string;
      source: 'windows' | 'app';
      clsid?: string | null;
      discoveredRef?: DiscoveredMenuItem;
      keys?: string;
      bold?: boolean;
      submenu?: boolean;
      children?: string[];
      winIcon?: WinIconKey;
      sepBefore?: boolean;
      sepAfter?: boolean;
      hiddenShiftDefault?: boolean;
    }> = [
      ...contextItems.map((it) => ({ ...it, source: 'windows' as const })),
      ...matchingApps.map((app, i) => ({
        id: app.id,
        label: app.label,
        source: 'app' as const,
        clsid: app.clsid ?? null,
        discoveredRef: app,
        winIcon: (app.source === 'handler' ? 'openWith' : 'openNewWindow') as WinIconKey,
        sepBefore: i === 0,
        hiddenShiftDefault: app.extended,
      })),
    ];

    for (const base of combinedBase) {
      let label = base.label;
      let vis: CleanupRule['visibility'] = 'keep';
      let moveTo: string | null = null;
      let pos: string | null = null;
      let hasRule = false;
      let icon: IconRef | undefined;
      let winIcon: WinIconKey | undefined = modifyImage === 0 ? undefined : base.winIcon;
      let keys = base.keys;
      let tipText: string | undefined;
      let checked: 'check' | 'bullet' | undefined;
      let sepBefore = base.sepBefore;
      let sepAfter = base.sepAfter;

      for (const rule of enabledRules) {
        if (!matchesCleanupRule(rule, { id: base.id, label: base.label, clsid: base.clsid })) continue;
        hasRule = true;
        if (modifyVisibility && rule.visibility !== 'keep') vis = rule.visibility;
        if (modifyTitle && rule.rename?.trim()) label = rule.rename.trim();
        if (modifyParent && rule.moveTo?.trim()) moveTo = rule.moveTo.trim();
        if (rule.position?.trim()) pos = rule.position.trim();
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
        clsid: base.clsid ?? null,
        discoveredRef: base.discoveredRef,
        hasRule,
        pos,
        label,
        source: base.source,
        keys,
        bold: base.bold,
        submenu: base.submenu,
        children: base.children,
        disabled: vis === 'disable',
        labelOnly: vis === 'label' || vis === 'static',
        hiddenShift: vis === 'hidden' || Boolean(base.hiddenShiftDefault),
        checked,
        sepBefore,
        sepAfter,
        tipText:
          tipText ??
          (base.discoveredRef
            ? `${base.discoveredRef.source === 'handler' ? 'Shell Extension' : 'App command'}${base.discoveredRef.appName ? ` (${base.discoveredRef.appName})` : ''}${base.discoveredRef.clsid ? ` · ${base.discoveredRef.clsid}` : ''}`
            : undefined),
        icon,
        winIcon,
      });
    }

    const groupedRows = Array.from(virtualSubmenus.values());
    const orderedWinRows = applyRowPositionOverrides(visibleWinRows);

    // Place custom items using the exact positioning rules from ContextMenu.cpp:1143-1245
    const combined = placeCustomItems(
      orderedWinRows,
      topCustomRows,
      contextType,
      () => ({ label: '', source: 'windows' as const, separator: true }),
    );
    if (groupedRows.length > 0) {
      combined.push({ label: '', source: 'group', separator: true });
      combined.push(...groupedRows);
    }

    return { rows: normalizeSeparators(combined), removedCount: removed, movedCount: moved, hiddenCount: hidden };
  }, [cleanupRules, contextItems, contextType, customRows, discoveredItems, holdShift, includeAppExtensions, isDesktopContext, mode, modifyEnabled, modifyImage, modifyParent, modifyTitle, modifyVisibility]);

  const sortableCustomIds = useMemo(
    () =>
      onReorderCustomNode
        ? rows.filter((r) => r.source === 'custom' && !r.separator && r.nodeId).map((r) => r.nodeId!)
        : [],
    [onReorderCustomNode, rows],
  );

  const handlePreviewDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !onReorderCustomNode) return;
    const moved = onReorderCustomNode(String(active.id), String(over.id));
    if (moved) {
      setLiveAnnouncement('Reordered custom menu item.');
    }
  };

  const openRowContextMenu = (e: React.MouseEvent, row: PreviewRow) => {
    if (row.separator) return;
    e.preventDefault();
    e.stopPropagation();
    const clampedX = Math.min(e.clientX, window.innerWidth - 220);
    const clampedY = Math.min(e.clientY, window.innerHeight - 300);
    setContextMenu({ x: Math.max(8, clampedX), y: Math.max(8, clampedY), row });
  };

  const handleRowDoubleClick = (row: PreviewRow) => {
    if (row.source === 'custom' && row.nodeId && onEditCustomNode) {
      onEditCustomNode(row.nodeId);
    } else if ((row.source === 'windows' || row.source === 'app') && onEditCleanupItem) {
      onEditCleanupItem({
        id: row.targetId,
        label: row.label,
        clsid: row.clsid ?? null,
        source: row.source,
      });
    }
  };

  const runQuickAction = (row: PreviewRow, action: QuickCleanupAction) => {
    if (onQuickCleanupTarget) {
      onQuickCleanupTarget(
        {
          id: row.targetId,
          label: row.discoveredRef?.label ?? row.label,
          clsid: row.clsid ?? null,
          source: row.source === 'app' ? 'app' : 'windows',
        },
        action,
      );
    } else if (row.discoveredRef && onQuickCleanup && (action.type === 'remove' || action.type === 'hidden' || action.type === 'move')) {
      onQuickCleanup(row.discoveredRef, action.type);
    }
  };

  const safeHoveredIdx = rows.length > 0 ? Math.min(hoveredIdx, rows.length - 1) : -1;
  const activeContainerRow = safeHoveredIdx >= 0 ? rows[safeHoveredIdx] : undefined;
  const activeRow =
    activeContainerRow?.rowItems && activeContainerRow.rowItems.length > 0
      ? activeContainerRow.rowItems[Math.min(hoveredRowBtnIdx, activeContainerRow.rowItems.length - 1)]
      : activeContainerRow;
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
        height: m.separatorSize,
        background: sepColor,
        margin: `${m.separatorMargin[1]}px ${m.separatorMargin[2]}px ${m.separatorMargin[3]}px ${m.separatorMargin[0]}px`,
      }}
    />
  );

  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-2xl border p-3 pb-10"
      style={{
        borderColor: 'color-mix(in oklab, var(--border-strong) 85%, transparent)',
        backgroundImage: isDark
          ? 'radial-gradient(240px 210px at 56% 52%, rgba(56, 189, 248, 0.34), transparent 62%), radial-gradient(260px 220px at 42% 46%, rgba(59, 130, 246, 0.42), transparent 65%), radial-gradient(300px 220px at 66% 36%, rgba(99, 102, 241, 0.32), transparent 66%), radial-gradient(220px 180px at 26% 78%, rgba(14, 165, 233, 0.22), transparent 68%), linear-gradient(160deg, #04091a 0%, #091836 48%, #040b1c 100%)'
          : 'radial-gradient(240px 210px at 56% 50%, rgba(125, 211, 252, 0.65), transparent 62%), radial-gradient(260px 220px at 42% 46%, rgba(59, 130, 246, 0.42), transparent 64%), radial-gradient(290px 210px at 68% 36%, rgba(165, 180, 252, 0.55), transparent 66%), radial-gradient(240px 180px at 25% 80%, rgba(186, 230, 253, 0.65), transparent 68%), linear-gradient(160deg, #cfe8ff 0%, #dcebff 48%, #eef4ff 100%)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14)',
      }}
    >
      {/* Realistic Desktop Wallpaper Bloom + Icons + Taskbar */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -right-10 top-1/4 h-44 w-44 rounded-full opacity-55 blur-2xl"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(34,211,238,0.45), rgba(37,99,235,0.15) 60%, transparent 75%)'
              : 'radial-gradient(circle, rgba(56,189,248,0.55), rgba(99,102,241,0.18) 60%, transparent 75%)',
          }}
        />
        <div
          className="absolute -left-8 bottom-12 h-36 w-36 rounded-full opacity-50 blur-2xl"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(99,102,241,0.48), transparent 72%)'
              : 'radial-gradient(circle, rgba(96,165,250,0.48), transparent 72%)',
          }}
        />
        {/* Desktop icon silhouettes */}
        <div
          className="absolute left-2.5 top-9 flex flex-col gap-3 opacity-85"
          style={{ color: isDark ? 'rgba(241,245,249,0.88)' : 'rgba(15,23,42,0.8)' }}
        >
          {[
            { label: 'This PC', Icon: Monitor },
            { label: 'Recycle Bin', Icon: Trash2 },
            { label: 'Documents', Icon: FolderOpen },
          ].map(({ label, Icon }) => (
            <div key={label} className="flex w-12 flex-col items-center gap-0.5 text-center">
              <div
                className="flex h-7 w-7 items-center justify-center rounded-md border shadow-sm"
                style={{
                  borderColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.75)',
                  background: isDark ? 'rgba(15,23,42,0.45)' : 'rgba(255,255,255,0.58)',
                }}
              >
                <Icon size={14} strokeWidth={1.7} />
              </div>
              <span
                className="w-full truncate text-[8px] font-medium leading-tight"
                style={{
                  textShadow: isDark ? '0 1px 2px rgba(0,0,0,0.85)' : '0 1px 2px rgba(255,255,255,0.9)',
                }}
              >
                {label}
              </span>
            </div>
          ))}
        </div>
        {/* Taskbar strip */}
        <div
          className="absolute inset-x-0 bottom-0 flex h-7 items-center justify-between border-t px-2.5 backdrop-blur-md"
          style={{
            borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)',
            background: isDark ? 'rgba(15,23,42,0.68)' : 'rgba(241,245,249,0.72)',
          }}
        >
          <span className="w-8" />
          <div className="flex items-center gap-1.5">
            {['#38bdf8', '#60a5fa', '#fbbf24', '#34d399'].map((dot, di) => (
              <span
                key={di}
                className="h-3.5 w-3.5 rounded-[4px] border"
                style={{
                  background: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.85)',
                  borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)',
                  boxShadow: `inset 0 0 0 2px ${dot}33`,
                }}
              />
            ))}
          </div>
          <span
            className="text-[8.5px] font-medium tabular-nums"
            style={{ color: isDark ? 'rgba(226,232,240,0.82)' : 'rgba(15,23,42,0.72)' }}
          >
            10:24
          </span>
        </div>
      </div>

      {/* Header status bar */}
      <div
        className="relative z-10 mb-2 flex items-center justify-between gap-2 text-[10.5px] font-medium"
        style={{ color: isDark ? 'rgba(226,232,240,0.9)' : 'rgba(15,23,42,0.82)' }}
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
        <div className="relative z-10 mb-2 flex flex-wrap gap-1 text-[9.5px]">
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
        className={`relative z-10 flex ${stacked ? 'flex-col items-stretch' : 'flex-col items-start sm:flex-row sm:items-end'} gap-2.5`}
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
            border: m.borderEnabled
              ? `${m.borderSize}px solid ${hexWithOpacity(m.borderColor, m.borderOpacity)}`
              : 'none',
            padding: `${m.borderPadding[1]}px ${m.borderPadding[2]}px ${m.borderPadding[3]}px ${m.borderPadding[0]}px`,
            boxShadow: m.shadowEnabled
              ? `0 ${m.shadowOffset}px ${Math.max(4, m.shadowSize * 2)}px ${hexWithOpacity(m.shadowColor, m.shadowOpacity)}`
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
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handlePreviewDragEnd}>
              <SortableContext items={sortableCustomIds} strategy={verticalListSortingStrategy}>
                {rows.map((row, idx) => {
                  if (row.separator) return renderSeparator(`sep-${idx}`);
                  const active = idx === safeHoveredIdx;
                  if (row.rowItems && row.rowItems.length > 0) {
                    return (
                      <div
                        key={`iconrow-${row.row}-${idx}`}
                        className="flex items-center gap-1"
                        style={{
                          margin: `${itemMargin[1]}px ${itemMargin[2]}px ${itemMargin[3]}px ${itemMargin[0]}px`,
                          width: `calc(100% - ${itemMargin[0] + itemMargin[2]}px)`,
                        }}
                        aria-label={`Icon Row ${row.row}`}
                      >
                        {row.rowItems.map((btn, bi) => {
                          const btnActive = active && hoveredRowBtnIdx === bi;
                          const btnDisabled = Boolean(btn.disabled);
                          const btnFg = btnActive
                            ? btnDisabled
                              ? textSelectDisabled
                              : textSelect
                            : btnDisabled
                            ? textNormalDisabled
                            : textNormal;
                          const btnBg = btnActive
                            ? btnDisabled
                              ? backSelectDisabled
                              : backSelect
                            : btnDisabled
                            ? backNormalDisabled
                            : backNormal;
                          const btnBrd = btnActive
                            ? btnDisabled
                              ? borderSelectDisabled
                              : borderSelect
                            : btnDisabled
                            ? borderNormalDisabled
                            : borderNormal;
                          return (
                            <button
                              key={btn.nodeId ?? `${btn.label}-${bi}`}
                              type="button"
                              title={btn.tipText || btn.label}
                              onMouseEnter={() => {
                                setHoveredIdx(idx);
                                setHoveredRowBtnIdx(bi);
                                setShowSubmenu(false);
                              }}
                              onFocus={() => {
                                setHoveredIdx(idx);
                                setHoveredRowBtnIdx(bi);
                                setShowSubmenu(false);
                              }}
                              onClick={() => {
                                setHoveredIdx(idx);
                                setHoveredRowBtnIdx(bi);
                                setShowSubmenu(false);
                              }}
                              onDoubleClick={() => handleRowDoubleClick(btn)}
                              onContextMenu={(e) => openRowContextMenu(e, btn)}
                              className="flex flex-1 items-center justify-center border-none transition-colors"
                              style={{
                                minWidth: 32,
                                height: Math.max(32, scaledImgSize + 16),
                                borderRadius: itemRadius,
                                background: btnBg,
                                boxShadow: btnBrd && btnBrd !== 'transparent' ? `inset 0 0 0 1px ${btnBrd}` : undefined,
                                color: btnFg,
                                opacity: btn.hiddenShift ? 0.68 : 1,
                              }}
                              aria-label={btn.label}
                            >
                              {btn.icon && btn.icon.kind !== 'none' ? (
                                <IconGlyph icon={btn.icon} size={scaledImgSize} palette={theme.image.colors} isDark={isDark} />
                              ) : (
                                <span className="text-xs font-semibold leading-none">{btn.label.charAt(0).toUpperCase()}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  }
                  const isDisabled = Boolean(row.disabled);
                  const fg = active ? (isDisabled ? textSelectDisabled : textSelect) : isDisabled ? textNormalDisabled : textNormal;
                  const bg = active ? (isDisabled ? backSelectDisabled : backSelect) : isDisabled ? backNormalDisabled : backNormal;
                  const brd = active ? (isDisabled ? borderSelectDisabled : borderSelect) : isDisabled ? borderNormalDisabled : borderNormal;
                  const showCheck = theme.image.align === 0 || theme.image.align === 2;
                  const showImg = theme.image.enabled && (theme.image.align === 1 || theme.image.align === 2);
                  const canDrag = row.source === 'custom' && Boolean(row.nodeId && onReorderCustomNode);

                  return (
                    <SortablePreviewItem
                      key={row.nodeId ? `c-${row.nodeId}-${idx}` : `${row.source}-${row.targetId ?? row.label}-${idx}`}
                      id={row.nodeId}
                      sortable={canDrag}
                    >
                      {({ attributes, listeners }) => (
                        <div>
                          {row.sepBefore && renderSeparator(`sep-b-${idx}`)}
                          <div
                            className="group relative flex items-center transition-colors"
                            style={{
                              borderRadius: itemRadius,
                              margin: `${itemMargin[1]}px ${itemMargin[2]}px ${itemMargin[3]}px ${itemMargin[0]}px`,
                              width: `calc(100% - ${itemMargin[0] + itemMargin[2]}px)`,
                              background: active && m.itemOpacity < 100 ? hexWithOpacity(bg, m.itemOpacity) : bg,
                              boxShadow: brd && brd !== 'transparent' ? `inset 0 0 0 1px ${brd}` : undefined,
                              color: fg,
                              opacity: row.hiddenShift ? 0.68 : 1,
                            }}
                            onContextMenu={(e) => openRowContextMenu(e, row)}
                          >
                            {canDrag && (
                              <button
                                type="button"
                                className="drag-handle ml-0.5 flex h-5 w-4 shrink-0 items-center justify-center rounded opacity-35 transition-opacity hover:opacity-100 group-hover:opacity-75"
                                aria-label={`Drag to reorder ${row.label}`}
                                title="Drag to reorder"
                                style={{ color: fg }}
                                {...(attributes as React.ButtonHTMLAttributes<HTMLButtonElement>)}
                                {...(listeners as React.ButtonHTMLAttributes<HTMLButtonElement>)}
                              >
                                <GripVertical size={11} />
                              </button>
                            )}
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
                              onDoubleClick={() => handleRowDoubleClick(row)}
                              className="flex min-w-0 flex-1 items-center border-none bg-transparent"
                              style={{
                                padding: `${itemPad[1]}px ${itemPad[2]}px ${itemPad[3]}px ${canDrag ? 2 : itemPad[0]}px`,
                                color: 'inherit',
                                gap: imgGap,
                                fontWeight: row.bold ? Math.max(600, fontWeight) : row.labelOnly ? 600 : fontWeight,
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

                              {row.source === 'custom' && (
                                <span
                                  className="shrink-0 rounded px-1 py-0.5 text-[8px] font-semibold uppercase tracking-wide opacity-65"
                                  style={{
                                    background: isDark ? 'rgba(99,102,241,0.22)' : 'rgba(79,70,229,0.12)',
                                    color: isDark ? '#c7d2fe' : '#4338ca',
                                  }}
                                >
                                  Custom
                                </span>
                              )}
                              {row.source === 'app' && (
                                <span
                                  className="shrink-0 rounded px-1 py-0.5 text-[8.5px] font-semibold uppercase tracking-wide opacity-75"
                                  style={{
                                    background: isDark ? 'rgba(56,189,248,0.16)' : 'rgba(14,165,233,0.14)',
                                    color: isDark ? '#7dd3fc' : '#0369a1',
                                  }}
                                >
                                  App
                                </span>
                              )}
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
                          </div>
                          {row.sepAfter && renderSeparator(`sep-a-${idx}`)}
                        </div>
                      )}
                    </SortablePreviewItem>
                  );
                })}
              </SortableContext>
            </DndContext>
          )}
          <div aria-live="polite" className="visually-hidden">{liveAnnouncement}</div>
        </div>

        {/* Submenu flyout preview (uses exact theme metrics to match Windows submenu styling) */}
        {stacked && showSubmenu && activeRow?.children && activeRow.children.length > 0 && (
          <div
            className="text-[11px]"
            style={{
              ...backgroundStyle,
              borderRadius,
              border: m.borderEnabled
                ? `${m.borderSize}px solid ${hexWithOpacity(m.borderColor, m.borderOpacity)}`
                : 'none',
              padding: `${m.borderPadding[1]}px ${m.borderPadding[2]}px ${m.borderPadding[3]}px ${m.borderPadding[0]}px`,
              boxShadow: m.shadowEnabled
                ? `0 ${m.shadowOffset}px ${Math.max(4, m.shadowSize * 2)}px ${hexWithOpacity(m.shadowColor, m.shadowOpacity)}`
                : 'none',
              color: textNormal,
              fontFamily: theme.font.name || undefined,
              fontSize,
              fontWeight,
              fontStyle: theme.font.italic ? 'italic' : 'normal',
              marginTop: Math.max(-8, Math.min(18, popupShift)),
              marginInlineStart: 14,
            }}
          >
            <div
              className="mb-1 flex items-center justify-between gap-2 text-[9.5px] opacity-70"
              style={{ padding: `2px ${itemPad[0]}px` }}
            >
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
            <div className="scroller max-h-72 overflow-y-auto">
              {activeRow.children.map((ch, ci) => (
                <div
                  key={`${ch}-${ci}`}
                  className="truncate transition-colors hover:brightness-110"
                  style={{
                    borderRadius: itemRadius,
                    margin: `${itemMargin[1]}px ${itemMargin[2]}px ${itemMargin[3]}px ${itemMargin[0]}px`,
                    padding: `${itemPad[1]}px ${itemPad[2]}px ${itemPad[3]}px ${itemPad[0]}px`,
                    background: ci === 0 ? backSelect : backNormal,
                    color: ci === 0 ? textSelect : textNormal,
                  }}
                >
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

      {/* Compact interactive quick-action bar for selected row */}
      {activeRow && !activeRow.separator && (
        <div
          className="relative z-10 mt-2 flex flex-wrap items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-[10px]"
          style={{
            borderColor: isDark ? 'rgba(56,189,248,0.32)' : 'rgba(14,165,233,0.3)',
            background: isDark ? 'rgba(15,23,42,0.78)' : 'rgba(255,255,255,0.84)',
            color: isDark ? '#e2e8f0' : '#0f172a',
          }}
        >
          <span className="min-w-0 truncate font-medium" title="Right-click any row for more actions, or double-click to edit">
            {activeRow.label}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            {activeRow.source === 'custom' && activeRow.nodeId ? (
              <>
                {onEditCustomNode && (
                  <button
                    type="button"
                    onClick={() => onEditCustomNode(activeRow.nodeId!)}
                    className="rounded border px-1.5 py-0.5 font-semibold transition-opacity hover:opacity-90"
                    style={{
                      borderColor: 'color-mix(in oklab, var(--accent) 50%, transparent)',
                      background: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    Edit
                  </button>
                )}
                {onMoveCustomNode && (
                  <>
                    <button
                      type="button"
                      onClick={() => onMoveCustomNode(activeRow.nodeId!, -1)}
                      aria-label={`Move ${activeRow.label} up`}
                      className="rounded border p-0.5 transition-opacity hover:opacity-90"
                      style={{ borderColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.2)' }}
                    >
                      <ArrowUp size={10} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveCustomNode(activeRow.nodeId!, 1)}
                      aria-label={`Move ${activeRow.label} down`}
                      className="rounded border p-0.5 transition-opacity hover:opacity-90"
                      style={{ borderColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.2)' }}
                    >
                      <ArrowDown size={10} />
                    </button>
                  </>
                )}
                {onDeleteCustomNode && (
                  <button
                    type="button"
                    onClick={() => onDeleteCustomNode(activeRow.nodeId!)}
                    className="rounded border px-1.5 py-0.5 font-semibold transition-opacity hover:opacity-90"
                    style={{
                      borderColor: 'rgba(239,68,68,0.45)',
                      background: 'rgba(239,68,68,0.14)',
                      color: isDark ? '#fca5a5' : '#b91c1c',
                    }}
                  >
                    Delete
                  </button>
                )}
              </>
            ) : (activeRow.source === 'windows' || activeRow.source === 'app') && (onQuickCleanupTarget || (activeRow.discoveredRef && onQuickCleanup)) ? (
              <>
                {onEditCleanupItem && (
                  <button
                    type="button"
                    onClick={() =>
                      onEditCleanupItem({
                        id: activeRow.targetId,
                        label: activeRow.discoveredRef?.label ?? activeRow.label,
                        clsid: activeRow.clsid ?? null,
                        source: activeRow.source === 'app' ? 'app' : 'windows',
                      })
                    }
                    className="rounded border px-1.5 py-0.5 font-semibold transition-opacity hover:opacity-90"
                    style={{
                      borderColor: 'color-mix(in oklab, var(--accent) 50%, transparent)',
                      background: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    Clean Up
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => runQuickAction(activeRow, { type: 'remove' })}
                  className="rounded border px-1.5 py-0.5 font-semibold transition-opacity hover:opacity-90"
                  style={{
                    borderColor: 'rgba(239,68,68,0.45)',
                    background: 'rgba(239,68,68,0.14)',
                    color: isDark ? '#fca5a5' : '#b91c1c',
                  }}
                >
                  Remove
                </button>
                <button
                  type="button"
                  onClick={() => runQuickAction(activeRow, { type: 'hidden' })}
                  className="rounded border px-1.5 py-0.5 font-medium transition-opacity hover:opacity-90"
                  style={{
                    borderColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.2)',
                    background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.05)',
                  }}
                >
                  Hide
                </button>
                <button
                  type="button"
                  onClick={() => runQuickAction(activeRow, { type: 'move', moveTo: 'More options' })}
                  className="rounded border px-1.5 py-0.5 font-medium transition-opacity hover:opacity-90"
                  style={{
                    borderColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.2)',
                    background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.05)',
                  }}
                >
                  Move
                </button>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Right-click context menu portal */}
      {contextMenu &&
        createPortal(
          <div
            ref={menuPopoverRef}
            role="menu"
            aria-label={`Actions for ${contextMenu.row.label}`}
            className="fixed z-[10000] min-w-[200px] rounded-xl border p-1.5 text-xs shadow-2xl"
            style={{
              left: contextMenu.x,
              top: contextMenu.y,
              background: 'var(--surface-panel-solid)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
              backdropFilter: 'blur(20px)',
            }}
          >
            <div className="truncate border-b px-2.5 py-1.5 text-[10.5px] font-semibold" style={{ borderColor: 'var(--border-color)', color: 'var(--text-muted)' }}>
              {contextMenu.row.label}
            </div>

            {contextMenu.row.source === 'custom' && contextMenu.row.nodeId && (
              <>
                {onEditCustomNode && (
                  <button
                    type="button"
                    role="menuitem"
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                    onClick={() => {
                      onEditCustomNode(contextMenu.row.nodeId!);
                      setContextMenu(null);
                    }}
                  >
                    <Pencil size={13} /> Edit item in Menus
                  </button>
                )}
                {onMoveCustomNode && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                      onClick={() => {
                        onMoveCustomNode(contextMenu.row.nodeId!, -1);
                        setContextMenu(null);
                      }}
                    >
                      <ArrowUp size={13} /> Move up
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                      onClick={() => {
                        onMoveCustomNode(contextMenu.row.nodeId!, 1);
                        setContextMenu(null);
                      }}
                    >
                      <ArrowDown size={13} /> Move down
                    </button>
                  </>
                )}
                {onUpdateCustomNode && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                      onClick={() => {
                        onUpdateCustomNode(contextMenu.row.nodeId!, (n) =>
                          n.kind === 'menu' || n.kind === 'item' ? { ...n, pos: 'top' } : n,
                        );
                        setContextMenu(null);
                      }}
                    >
                      <ArrowUpFromLine size={13} /> Place at top
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                      onClick={() => {
                        onUpdateCustomNode(contextMenu.row.nodeId!, (n) =>
                          n.kind === 'menu' || n.kind === 'item' ? { ...n, pos: 'bottom' } : n,
                        );
                        setContextMenu(null);
                      }}
                    >
                      <ArrowUpDown size={13} /> Place at bottom
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                      onClick={() => {
                        onUpdateCustomNode(contextMenu.row.nodeId!, (n) =>
                          n.kind === 'menu' || n.kind === 'item'
                            ? { ...n, vis: n.vis === 'hidden' ? 'normal' : 'hidden' }
                            : n,
                        );
                        setContextMenu(null);
                      }}
                    >
                      <EyeOff size={13} /> {contextMenu.row.hiddenShift ? 'Show normally' : 'Hide (Shift-only)'}
                    </button>
                    {!contextMenu.row.submenu && (contextMenu.row.row && contextMenu.row.row > 0 ? (
                      <button
                        type="button"
                        role="menuitem"
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                        onClick={() => {
                          onUpdateCustomNode(contextMenu.row.nodeId!, (n) =>
                            n.kind === 'item' ? { ...n, row: null } : n,
                          );
                          setContextMenu(null);
                        }}
                      >
                        <LayoutGrid size={13} /> Move out of Icon Row {contextMenu.row.row}
                      </button>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                        onClick={() => {
                          onUpdateCustomNode(contextMenu.row.nodeId!, (n) =>
                            n.kind === 'item' ? { ...n, row: 1 } : n,
                          );
                          setContextMenu(null);
                        }}
                      >
                        <LayoutGrid size={13} /> Add to Icon Row 1
                      </button>
                    ))}
                  </>
                )}
                {onDuplicateCustomNode && (
                  <button
                    type="button"
                    role="menuitem"
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                    onClick={() => {
                      onDuplicateCustomNode(contextMenu.row.nodeId!);
                      setContextMenu(null);
                    }}
                  >
                    <Copy size={13} /> Duplicate item
                  </button>
                )}
                {onDeleteCustomNode && (
                  <button
                    type="button"
                    role="menuitem"
                    className="mt-0.5 flex w-full items-center gap-2 rounded-lg border-t px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                    style={{ borderColor: 'var(--border-color)', color: 'var(--status-err)' }}
                    onClick={() => {
                      onDeleteCustomNode(contextMenu.row.nodeId!);
                      setContextMenu(null);
                    }}
                  >
                    <Trash2 size={13} /> Delete item
                  </button>
                )}
              </>
            )}

            {(contextMenu.row.source === 'windows' || contextMenu.row.source === 'app') && (
              <>
                {onEditCleanupItem && (
                  <button
                    type="button"
                    role="menuitem"
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                    onClick={() => {
                      onEditCleanupItem({
                        id: contextMenu.row.targetId,
                        label: contextMenu.row.discoveredRef?.label ?? contextMenu.row.label,
                        clsid: contextMenu.row.clsid ?? null,
                        source: contextMenu.row.source === 'app' ? 'app' : 'windows',
                      });
                      setContextMenu(null);
                    }}
                  >
                    <Filter size={13} /> Open in Clean Up
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                  onClick={() => {
                    runQuickAction(contextMenu.row, { type: 'move', moveTo: 'More options' });
                    setContextMenu(null);
                  }}
                >
                  <FolderInput size={13} /> Move to &ldquo;More options&rdquo;
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                  onClick={() => {
                    runQuickAction(contextMenu.row, { type: 'hidden' });
                    setContextMenu(null);
                  }}
                >
                  <EyeOff size={13} /> Hide (Shift-only)
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                  onClick={() => {
                    runQuickAction(contextMenu.row, { type: 'position', position: 'top' });
                    setContextMenu(null);
                  }}
                >
                  <ArrowUpFromLine size={13} /> Pin to top
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                  onClick={() => {
                    runQuickAction(contextMenu.row, { type: 'position', position: 'bottom' });
                    setContextMenu(null);
                  }}
                >
                  <ArrowUpDown size={13} /> Pin to bottom
                </button>
                {contextMenu.row.hasRule && (
                  <button
                    type="button"
                    role="menuitem"
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                    onClick={() => {
                      runQuickAction(contextMenu.row, { type: 'keep' });
                      setContextMenu(null);
                    }}
                  >
                    <RotateCcw size={13} /> Reset to default
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  className="mt-0.5 flex w-full items-center gap-2 rounded-lg border-t px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                  style={{ borderColor: 'var(--border-color)', color: 'var(--status-err)' }}
                  onClick={() => {
                    runQuickAction(contextMenu.row, { type: 'remove' });
                    setContextMenu(null);
                  }}
                >
                  <Trash2 size={13} /> Remove from menu
                </button>
              </>
            )}

            {contextMenu.row.source === 'group' && onEditCleanupItem && (
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                onClick={() => {
                  onEditCleanupItem({ label: contextMenu.row.label, source: 'windows' });
                  setContextMenu(null);
                }}
              >
                <Filter size={13} /> Manage in Clean Up
              </button>
            )}
          </div>,
          document.body,
        )}

      {/* Live cleanup impact bar */}
      {mode === 'windows' && (removedCount > 0 || movedCount > 0 || hiddenCount > 0) && (
        <div
          className="relative z-10 mt-2.5 flex flex-wrap gap-x-2 gap-y-0.5 border-t pt-2 text-[10px]"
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
