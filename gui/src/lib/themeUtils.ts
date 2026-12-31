import type { AutoOrBool } from '../types/schema';

/**
 * Resolves a Nilesoft Shell `dark` setting (`true` | `false` | `'auto'`)
 * against the OS `prefers-color-scheme` media query.
 */
export function resolveIsDark(dark: AutoOrBool | undefined): boolean {
  if (dark === true) return true;
  if (dark === false) return false;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return true;
}

/**
 * Normalizes a glyph hex codepoint (e.g. "E10A" -> "\\uE10A") consistently
 * across preview rendering and NSS compilation.
 */
export function normalizeGlyphCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed.startsWith('\\u') ? trimmed : `\\u${trimmed}`;
}
