import { describe, expect, it } from 'vitest';
import {
  colorsCatalog,
  commandsCatalog,
  fsoCatalog,
  functionsCatalog,
  glyphsCatalog,
  idsCatalog,
  imagesCatalog,
  languagesCatalog,
  recolorSvg,
  themePresetsCatalog,
} from '../src/lib/catalogs';

describe('Extracted Nilesoft Shell catalogs', () => {
  it('contains all 29 FSO entries from FileSystemObjects.h', () => {
    expect(fsoCatalog).toHaveLength(29);
    expect(fsoCatalog.some((f) => f.enumName === 'FSO_BACK_DRIVE_REMOTE')).toBe(true);
  });

  it('contains all 100 built-in SVGs from images.nss and recolors with xmlns', () => {
    expect(imagesCatalog).toHaveLength(100);
    expect(imagesCatalog.some((i) => i.aliases.includes('create_shortcuts_here'))).toBe(true);
    const sample = recolorSvg(imagesCatalog[0].svg, ['#fff', '#60a5fa', '#1e3a5f'], true);
    expect(sample).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(sample).not.toContain('@image.color1');
  });

  it('contains extracted Shell.ttf glyphs', () => {
    expect(glyphsCatalog.length).toBeGreaterThan(600);
  });

  it('contains all 16 language packs including extensionless es-ES', () => {
    expect(languagesCatalog).toHaveLength(16);
    expect(languagesCatalog.some((l) => l.code === 'es-ES' && l.fileName === 'es-ES')).toBe(true);
    expect(languagesCatalog.some((l) => l.code === 'ar' && l.rtl)).toBe(true);
  });

  it('contains all 22 function namespaces, IDs, commands, colors, and themes', () => {
    expect(functionsCatalog).toHaveLength(22);
    expect(idsCatalog.length).toBeGreaterThan(150);
    expect(commandsCatalog.length).toBeGreaterThan(20);
    expect(colorsCatalog.length).toBeGreaterThan(140);
    expect(themePresetsCatalog.length).toBeGreaterThanOrEqual(12);
  });
});
