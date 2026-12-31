import type { FindMatchMode, TipColors } from '../types/schema';

export const EFFECT_NAMES = ['Solid', 'Transparent', 'Blur', 'Acrylic', 'Mica', 'Tabbed'] as const;

export const VIEW_DENSITY_PAD: Record<string, number> = {
  compact: 3,
  small: 4,
  medium: 6,
  large: 8,
  wide: 11,
};

export const TIP_STYLE_ORDER: Array<{
  key: keyof TipColors;
  label: string;
  darkFallback: [string, string];
  lightFallback: [string, string];
}> = [
  { key: 'default', label: 'Default', darkFallback: ['#1e2433', '#f1f5f9'], lightFallback: ['#f8fafc', '#0f172a'] },
  { key: 'primary', label: 'Primary', darkFallback: ['#1d4ed8', '#ffffff'], lightFallback: ['#1d4ed8', '#ffffff'] },
  { key: 'info', label: 'Info', darkFallback: ['#1e3a5f', '#e0f2fe'], lightFallback: ['#dbeafe', '#1e3a8a'] },
  { key: 'success', label: 'Success', darkFallback: ['#14532d', '#dcfce7'], lightFallback: ['#dcfce7', '#14532d'] },
  { key: 'warning', label: 'Warning', darkFallback: ['#713f12', '#fef9c3'], lightFallback: ['#fef9c3', '#713f12'] },
  { key: 'danger', label: 'Danger', darkFallback: ['#7f1d1d', '#fee2e2'], lightFallback: ['#fee2e2', '#7f1d1d'] },
];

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
