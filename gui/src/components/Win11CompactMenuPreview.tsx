import { useMemo } from 'react';
import {
  AppWindow,
  ArrowUpDown,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Eye,
  FolderOpen,
  Layers,
  LayoutGrid,
  Link2,
  Lock,
  Monitor,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Scissors,
  Settings2,
  Share2,
  SquarePlus,
  Terminal,
  Trash2,
  Wallpaper,
} from 'lucide-react';
import { getWin11CompactMenu, type WinIconKey } from '../lib/windowsMenus';
import { resolveIsDark } from '../lib/themeUtils';
import type { AutoOrBool } from '../types/schema';

interface Win11CompactMenuPreviewProps {
  contextType: string;
  darkMode: AutoOrBool;
  blockedClsidCount: number;
  enablingFullMenu?: boolean;
  onShowMore: () => void;
  onEnableFullMenu: () => void;
}

const COMPACT_ICONS: Partial<Record<WinIconKey, React.ComponentType<{ size?: number; strokeWidth?: number }>>> = {
  open: FolderOpen,
  openNewWindow: SquarePlus,
  openWith: AppWindow,
  terminal: Terminal,
  pin: Pin,
  share: Share2,
  wallpaper: Wallpaper,
  copyPath: Link2,
  cut: Scissors,
  copy: Copy,
  paste: ClipboardPaste,
  delete: Trash2,
  rename: Pencil,
  newItem: Plus,
  refresh: RefreshCw,
  view: Eye,
  sort: ArrowUpDown,
  groupBy: Layers,
  properties: Settings2,
  monitor: Monitor,
};

export function Win11CompactMenuPreview({
  contextType,
  darkMode,
  blockedClsidCount,
  enablingFullMenu = false,
  onShowMore,
  onEnableFullMenu,
}: Win11CompactMenuPreviewProps) {
  const isDark = useMemo(() => resolveIsDark(darkMode), [darkMode]);
  const def = useMemo(() => getWin11CompactMenu(contextType), [contextType]);

  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-2xl border p-3 pb-10"
      style={{
        borderColor: 'color-mix(in oklab, var(--border-strong) 85%, transparent)',
        backgroundImage: isDark
          ? 'radial-gradient(240px 210px at 56% 52%, rgba(56, 189, 248, 0.34), transparent 62%), radial-gradient(260px 220px at 42% 46%, rgba(59, 130, 246, 0.42), transparent 65%), radial-gradient(300px 220px at 66% 36%, rgba(99, 102, 241, 0.32), transparent 66%), linear-gradient(160deg, #04091a 0%, #091836 48%, #040b1c 100%)'
          : 'radial-gradient(240px 210px at 56% 50%, rgba(125, 211, 252, 0.65), transparent 62%), radial-gradient(260px 220px at 42% 46%, rgba(59, 130, 246, 0.42), transparent 64%), radial-gradient(290px 210px at 68% 36%, rgba(165, 180, 252, 0.55), transparent 66%), linear-gradient(160deg, #cfe8ff 0%, #dcebff 48%, #eef4ff 100%)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14)',
      }}
    >
      {/* Taskbar strip */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 flex h-7 items-center justify-between border-t px-2.5 backdrop-blur-md"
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

      {/* Top status bar */}
      <div
        className="relative z-10 mb-2 flex items-center justify-between gap-2 text-[10.5px] font-medium"
        style={{ color: isDark ? 'rgba(226,232,240,0.92)' : 'rgba(15,23,42,0.85)' }}
      >
        <span className="inline-flex items-center gap-1 truncate">
          <Lock size={10} aria-hidden="true" />
          Win11 Compact Glass Menu
        </span>
        <span
          className="shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide"
          style={{
            borderColor: isDark ? 'rgba(251,191,36,0.45)' : 'rgba(180,83,9,0.35)',
            background: isDark ? 'rgba(251,191,36,0.14)' : 'rgba(251,191,36,0.18)',
            color: isDark ? '#fde68a' : '#92400e',
          }}
        >
          Locked by Win11
        </span>
      </div>

      {/* Simulated Windows 11 Frosted Glass Compact Menu */}
      <div
        className="relative z-10 w-full rounded-[10px] border p-1 shadow-2xl"
        style={{
          backgroundColor: isDark ? 'rgba(44, 44, 44, 0.78)' : 'rgba(249, 249, 249, 0.84)',
          borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.1)',
          backdropFilter: 'blur(26px) saturate(1.6)',
          WebkitBackdropFilter: 'blur(26px) saturate(1.6)',
          color: isDark ? '#f8fafc' : '#0f172a',
        }}
      >
        {def.toolbar.length > 0 && (
          <div
            className="mb-1 flex items-center gap-1 border-b px-1.5 pb-1.5 pt-0.5"
            style={{ borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)' }}
          >
            {def.toolbar.map((btn) => {
              const Icon = COMPACT_ICONS[btn.icon] ?? MoreHorizontal;
              return (
                <div
                  key={btn.id}
                  title={`${btn.label} (locked by Windows 11)`}
                  className="flex h-8 w-8 items-center justify-center rounded-md opacity-90"
                  style={{ color: isDark ? '#f1f5f9' : '#0f172a' }}
                >
                  <Icon size={15} strokeWidth={1.7} />
                </div>
              );
            })}
          </div>
        )}

        <div className="space-y-0.5">
          {def.items.map((item) => {
            const Icon = COMPACT_ICONS[item.icon] ?? MoreHorizontal;
            return (
              <div key={item.id}>
                {item.sepBefore && (
                  <div
                    className="mx-2 my-1 h-px"
                    style={{ background: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.09)' }}
                  />
                )}
                <div
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[12.5px] opacity-90"
                  title="Built-in Windows 11 item (cannot be edited or themed in the compact menu)"
                >
                  <Icon size={14} strokeWidth={1.7} />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.submenu && <ChevronRight size={12} className="opacity-65" />}
                </div>
              </div>
            );
          })}

          {def.supportsShowMore && (
            <>
              <div
                className="mx-2 my-1 h-px"
                style={{ background: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.09)' }}
              />
              <button
                type="button"
                onClick={onShowMore}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[12.5px] font-medium transition-colors"
                style={{
                  background: isDark ? 'rgba(56,189,248,0.16)' : 'rgba(14,165,233,0.14)',
                  color: isDark ? '#7dd3fc' : '#0369a1',
                }}
              >
                <MoreHorizontal size={14} strokeWidth={1.9} />
                <span className="min-w-0 flex-1 truncate">Show more options</span>
                <span className="shrink-0 text-[10px] opacity-75">Shift+F10</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Clear explanation & one-click bypass */}
      <div
        className="relative z-10 mt-2.5 space-y-2 rounded-xl border p-2.5 text-[10.5px] leading-relaxed"
        style={{
          borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)',
          background: isDark ? 'rgba(15,23,42,0.74)' : 'rgba(255,255,255,0.82)',
          color: isDark ? '#cbd5e1' : '#334155',
        }}
      >
        <p>
          Windows 11 locks this first glass menu — your custom items and theme only run in{' '}
          <strong style={{ color: isDark ? '#f8fafc' : '#0f172a' }}>Show more options</strong>
          {blockedClsidCount > 0 ? ` (${blockedClsidCount} CLSID block rule${blockedClsidCount === 1 ? '' : 's'} still apply).` : '.'}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={enablingFullMenu}
            onClick={onEnableFullMenu}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition-opacity hover:opacity-90"
            style={{
              borderColor: 'color-mix(in oklab, var(--accent) 55%, transparent)',
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            <LayoutGrid size={11} aria-hidden="true" />
            <span>{enablingFullMenu ? 'Enabling…' : 'Turn On Win11 Full Menu'}</span>
          </button>
          <button
            type="button"
            onClick={onShowMore}
            className="rounded-lg border px-2 py-1 text-[10.5px] font-medium transition-opacity hover:opacity-90"
            style={{
              borderColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.2)',
              background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)',
            }}
          >
            Edit Full Menu
          </button>
        </div>
      </div>
    </div>
  );
}
