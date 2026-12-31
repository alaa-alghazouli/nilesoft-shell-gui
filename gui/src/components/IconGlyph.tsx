import React from 'react';
import { findBuiltinImage, recolorSvg } from '../lib/catalogs';
import { getRecoloredSvgDataUrl } from '../lib/svgUtils';
import type { IconRef } from '../types/schema';
import { FileImage, Sparkles, Terminal } from 'lucide-react';

interface IconGlyphProps {
  icon?: IconRef | null;
  size?: number;
  palette?: string[];
  isDark?: boolean;
  className?: string;
}

export const IconGlyph = React.memo(function IconGlyph({
  icon,
  size = 16,
  palette = [],
  isDark = true,
  className = '',
}: IconGlyphProps) {
  if (!icon || icon.kind === 'none') {
    return <span className={`inline-block shrink-0 ${className}`} style={{ width: size, height: size }} aria-hidden="true" />;
  }

  if (icon.kind === 'builtin') {
    const entry = findBuiltinImage(icon.value);
    if (entry) {
      const colored = recolorSvg(entry.svg, palette, isDark);
      const dataUrl = getRecoloredSvgDataUrl(colored, isDark ? 'dark' : 'light');
      return (
        <img
          src={dataUrl}
          alt=""
          aria-hidden="true"
          width={size}
          height={size}
          className={`shrink-0 ${className}`}
          style={{ width: size, height: size }}
        />
      );
    }
  }

  if (icon.kind === 'glyph') {
    const hex = icon.value.replace(/^\\u/i, '').trim();
    const cp = Number.parseInt(hex, 16);
    const char = Number.isFinite(cp) ? String.fromCodePoint(cp) : '?';
    return (
      <span
        aria-hidden="true"
        className={`font-shell-glyph shrink-0 ${className}`}
        style={{
          width: size,
          height: size,
          fontSize: Math.max(12, Math.round(size * 0.95)),
          color: icon.color || undefined,
        }}
      >
        {char}
      </span>
    );
  }

  if (icon.kind === 'cmd') {
    return <Terminal aria-hidden="true" size={size - 2} className={`shrink-0 opacity-80 ${className}`} />;
  }

  if (icon.kind === 'file' && icon.value.startsWith('data:')) {
    return (
      <img
        src={icon.value}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        className={`shrink-0 rounded-sm object-contain ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  if (icon.kind === 'file' || icon.kind === 'res') {
    return <FileImage aria-hidden="true" size={size - 2} className={`shrink-0 opacity-80 ${className}`} />;
  }

  return <Sparkles aria-hidden="true" size={size - 2} className={`shrink-0 opacity-80 ${className}`} />;
});
