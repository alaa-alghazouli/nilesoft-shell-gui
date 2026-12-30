import { useMemo, useState } from 'react';
import { Check, ChevronRight, Circle, Info } from 'lucide-react';
import type { MenuTreeNode, ThemeConfig, TipSettings } from '../types/schema';
import { IconGlyph } from './IconGlyph';

interface LiveMenuPreviewProps {
  theme: ThemeConfig;
  tipSettings: TipSettings;
  sampleNodes?: MenuTreeNode[];
  compact?: boolean;
}

function resolveColor(value: string | null | undefined, fallback: string): string {
  if (!value || value === 'auto') return fallback;
  if (value === 'transparent' || value === 'color.transparent' || value === 'none') return 'transparent';
  if (value.startsWith('color.')) return value.slice(6);
  return value;
}

function hexWithOpacity(color: string, opacity?: number | null): string {
  if (opacity == null || opacity >= 100 || color === 'transparent') return color;
  const pct = Math.max(0, Math.min(100, opacity));
  return `color-mix(in srgb, ${color} ${pct}%, transparent)`;
}

export function LiveMenuPreview({ theme, tipSettings, sampleNodes, compact = false }: LiveMenuPreviewProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number>(1);
  const [showTip, setShowTip] = useState<boolean>(true);

  const isDark = useMemo(() => {
    if (theme.dark === 'auto') return true;
    return theme.dark;
  }, [theme.dark]);

  const bgBase = resolveColor(theme.background.color, isDark ? '#1e2028' : '#f9fafb');
  const bgOpacity = theme.background.opacity === 'auto' ? (isDark ? 88 : 94) : theme.background.opacity;
  const effect = theme.background.effect === 'auto' ? 2 : theme.background.effect;

  const backgroundStyle = useMemo<React.CSSProperties>(() => {
    const grad = theme.background.gradient;
    if (grad?.enabled && grad.stops.length > 0) {
      const stopCss = grad.stops
        .map((s) => `${hexWithOpacity(resolveColor(s.color, bgBase), s.opacity)} ${Math.round(s.offset * 100)}%`)
        .join(', ');
      if (grad.mode === 'radial') {
        return {
          background: `radial-gradient(circle at ${Math.round(grad.radial[0] * 100)}% ${Math.round(grad.radial[1] * 100)}%, ${stopCss})`,
        };
      }
      const dx = grad.linear[1] - grad.linear[0];
      const dy = grad.linear[3] - grad.linear[2];
      const angle = Math.round((Math.atan2(dy, dx) * 180) / Math.PI + 90);
      return {
        background: `linear-gradient(${angle}deg, ${stopCss})`,
      };
    }
    return {
      backgroundColor: hexWithOpacity(bgBase, bgOpacity),
      backdropFilter: effect >= 2 ? `blur(${effect === 3 ? 18 : 10}px) saturate(${effect === 3 ? 1.5 : 1.15})` : undefined,
    };
  }, [bgBase, bgOpacity, effect, theme.background.gradient]);

  const borderRadius = theme.border.radius != null ? theme.border.radius * 4 : 8;
  const itemRadius = theme.item.radius != null ? theme.item.radius * 3 : 6;
  const textNormal = resolveColor(theme.item.text.normal, isDark ? '#f4f4f5' : '#18181b');
  const textDisabled = resolveColor(theme.item.text.normalDisabled, isDark ? '#6b7280' : '#9ca3af');
  const textSelect = resolveColor(theme.item.text.select, isDark ? '#ffffff' : '#0f172a');
  const backSelect = resolveColor(theme.item.back.select, isDark ? '#323846' : '#e5edf7');
  const borderSelect = resolveColor(theme.item.border.select, 'transparent');
  const symNormal = resolveColor(theme.symbol.normal, textNormal);
  const symSelect = resolveColor(theme.symbol.select, textSelect);
  const sepColor = hexWithOpacity(resolveColor(theme.separator.color, isDark ? '#3f4656' : '#e5e7eb'), theme.separator.opacity ?? 100);
  const fontSize = theme.font.size ?? 13;
  const fontWeight = theme.font.weight ? theme.font.weight * 100 : 400;
  const itemPad = theme.item.padding ?? [10, 6, 10, 6];
  const imgSize = theme.image.size ?? 16;
  const imgGap = theme.image.gap ?? 10;

  const activeTip = theme.tipOverride ?? tipSettings;
  const infoPair = activeTip.colors.info ?? (isDark ? ['#1e3a5f', '#e0f2fe'] : ['#dbeafe', '#1e3a8a']);

  const rows: Array<{
    label: string;
    keys?: string;
    submenu?: boolean;
    disabled?: boolean;
    checked?: 'check' | 'bullet';
    separator?: boolean;
    icon?: MenuTreeNode['kind'] extends never ? never : { kind: 'builtin' | 'glyph' | 'cmd'; value: string };
  }> = useMemo(() => {
    if (sampleNodes && sampleNodes.length > 0 && compact) {
      return sampleNodes.slice(0, 6).map((n) => {
        if (n.kind === 'separator') return { label: '', separator: true };
        if (n.kind === 'loop') return { label: `${n.loopKind}(...)`, submenu: true };
        return {
          label: n.title || n.titleExpr || 'Untitled',
          keys: n.keys ?? undefined,
          submenu: n.kind === 'menu',
          disabled: n.vis === 'disable',
          checked: n.checked === 1 ? 'check' : n.checked === 2 ? 'bullet' : undefined,
          icon:
            n.image && (n.image.kind === 'builtin' || n.image.kind === 'glyph' || n.image.kind === 'cmd')
              ? { kind: n.image.kind, value: n.image.value }
              : undefined,
        };
      });
    }
    return [
      { label: 'Open', keys: 'Enter', icon: { kind: 'glyph', value: 'E149' } },
      { label: 'Terminal', submenu: true, icon: { kind: 'builtin', value: 'run_with_powershell' } },
      { label: 'File manage', submenu: true, icon: { kind: 'glyph', value: 'E253' } },
      { label: '', separator: true },
      { label: 'Show file extensions', checked: 'check' },
      { label: 'Compact density', checked: 'bullet' },
      { label: 'Disabled action', disabled: true, keys: 'Ctrl+D' },
      { label: '', separator: true },
      { label: 'Properties', keys: 'Alt+Enter', icon: { kind: 'builtin', value: 'properties' } },
    ];
  }, [compact, sampleNodes]);

  const menuWidth = theme.layout.width ?? (compact ? 250 : 284);

  return (
    <div
      className="relative overflow-hidden rounded-xl border p-5"
      style={{
        borderColor: 'var(--border-color)',
        backgroundImage: isDark
          ? 'radial-gradient(circle at 20% 20%, #1d4ed8 0%, #0f172a 48%, #020617 100%)'
          : 'radial-gradient(circle at 20% 20%, #bfdbfe 0%, #e0e7ff 45%, #f1f5f9 100%)',
      }}
    >
      <div className="mb-3 flex items-center justify-between text-[11px] font-medium" style={{ color: isDark ? 'rgba(255,255,255,0.75)' : 'rgba(15,23,42,0.7)' }}>
        <span>Live Preview · {theme.name} ({isDark ? 'Dark' : 'Light'}{theme.layout.rtl ? ' · RTL' : ''})</span>
        {!compact && (
          <button
            type="button"
            className="rounded px-2 py-0.5 text-[11px] underline-offset-2 hover:underline"
            onClick={() => setShowTip((v) => !v)}
          >
            {showTip ? 'Hide tooltip' : 'Show tooltip'}
          </button>
        )}
      </div>

      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-end" dir={theme.layout.rtl ? 'rtl' : 'ltr'}>
        {/* Context menu box */}
        <div
          role="presentation"
          style={{
            ...backgroundStyle,
            width: Math.min(340, Math.max(200, menuWidth)),
            borderRadius,
            border: theme.border.enabled
              ? `${theme.border.size}px solid ${hexWithOpacity(resolveColor(theme.border.color, isDark ? '#3f4656' : '#cbd5e1'), theme.border.opacity ?? 100)}`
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
          {rows.map((row, idx) => {
            if (row.separator) {
              return (
                <div
                  key={idx}
                  style={{
                    height: Math.max(1, theme.separator.size ?? 1),
                    background: sepColor,
                    margin: theme.separator.margin
                      ? `${theme.separator.margin[1]}px ${theme.separator.margin[2]}px ${theme.separator.margin[3]}px ${theme.separator.margin[0]}px`
                      : '4px 8px',
                  }}
                />
              );
            }
            const active = idx === hoveredIdx && !row.disabled;
            return (
              <button
                key={idx}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onFocus={() => setHoveredIdx(idx)}
                onClick={() => setHoveredIdx(idx)}
                className="flex w-full items-center text-start transition-colors"
                style={{
                  borderRadius: itemRadius,
                  padding: `${itemPad[1]}px ${itemPad[2]}px ${itemPad[3]}px ${itemPad[0]}px`,
                  background: active ? backSelect : 'transparent',
                  border: `1px solid ${active ? borderSelect : 'transparent'}`,
                  color: row.disabled ? textDisabled : active ? textSelect : textNormal,
                  gap: imgGap,
                  opacity: theme.item.opacity != null ? theme.item.opacity / 100 : 1,
                }}
              >
                <span className="flex shrink-0 items-center justify-center" style={{ width: imgSize, height: imgSize }}>
                  {row.checked === 'check' && theme.image.align !== 1 ? (
                    <Check
                      size={imgSize - 2}
                      style={{
                        color: resolveColor(
                          active ? theme.symbol.checkmark?.select : theme.symbol.checkmark?.normal,
                          active ? symSelect : symNormal,
                        ),
                      }}
                    />
                  ) : row.checked === 'bullet' && theme.image.align !== 1 ? (
                    <Circle
                      size={Math.max(8, imgSize - 7)}
                      fill="currentColor"
                      style={{
                        color: resolveColor(
                          active ? theme.symbol.bullet?.select : theme.symbol.bullet?.normal,
                          active ? symSelect : symNormal,
                        ),
                      }}
                    />
                  ) : theme.image.enabled && theme.image.align !== 0 && row.icon ? (
                    <IconGlyph icon={row.icon} size={imgSize} palette={theme.image.colors} isDark={isDark} />
                  ) : null}
                </span>

                <span className="min-w-0 flex-1 truncate">{row.label}</span>

                {row.keys && (
                  <span className="shrink-0 text-[11px] opacity-65">{row.keys}</span>
                )}
                {row.submenu && (
                  <ChevronRight
                    size={14}
                    className={`shrink-0 ${theme.layout.rtl ? 'rotate-180' : ''}`}
                    style={{
                      color: resolveColor(
                        active ? theme.symbol.chevron?.select : theme.symbol.chevron?.normal,
                        active ? symSelect : symNormal,
                      ),
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Tooltip preview */}
        {!compact && activeTip.enabled && showTip && (
          <div
            className="flex max-w-[210px] items-start gap-2 border text-xs shadow-lg"
            style={{
              backgroundColor: hexWithOpacity(resolveColor(infoPair[0], '#1e3a5f'), activeTip.opacity),
              color: resolveColor(infoPair[1], '#e0f2fe'),
              borderColor: resolveColor(activeTip.border, 'rgba(255,255,255,0.18)'),
              borderRadius: activeTip.radius * 4,
              padding: `${activeTip.padding[1]}px ${activeTip.padding[2]}px ${activeTip.padding[3]}px ${activeTip.padding[0]}px`,
            }}
          >
            <Info size={14} className="mt-0.5 shrink-0" />
            <span>Hold <strong>Shift</strong> to launch elevated</span>
          </div>
        )}
      </div>
    </div>
  );
}
