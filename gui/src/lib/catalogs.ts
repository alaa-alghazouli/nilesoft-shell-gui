import fsoRaw from '../catalog/fso.json';
import imagesRaw from '../catalog/images.json';
import glyphsRaw from '../catalog/glyphs.json';
import languagesRaw from '../catalog/languages.json';
import idsRaw from '../catalog/ids.json';
import commandsRaw from '../catalog/commands.json';
import colorsRaw from '../catalog/colors.json';
import functionsRaw from '../catalog/functions.json';
import themesRaw from '../catalog/themes.json';
import type { ThemeConfig } from '../types/schema';

export interface FsoEntry {
  enumName: string;
  value: string;
  label: string;
  group: 'window' | 'object' | 'drive' | 'namespace' | 'background' | string;
  aliases: string[];
}

export interface ImageEntry {
  name: string;
  aliases: string[];
  svg: string;
}

export interface GlyphEntry {
  hex: string;
  escape: string;
  codepoint: number;
  inFont: boolean;
  inTemplate: boolean;
}

export interface LanguageEntry {
  code: string;
  fileName: string;
  name: string;
  nativeName: string;
  rtl: boolean;
  entries: Record<string, string>;
}

export interface CommandEntry {
  name: string;
  syntax: string;
  description: string;
  hasArgs: boolean;
}

export interface ColorEntry {
  name: string;
  css: string;
}

export interface FunctionParam {
  name: string;
  description: string;
}

export interface FunctionEntry {
  name: string;
  syntax: string;
  description: string;
  params: FunctionParam[];
  example: string;
}

export interface FunctionNamespace {
  name: string;
  aliases: string[];
  description: string;
  entries: FunctionEntry[];
}

export interface ThemePreset {
  id: string;
  label: string;
  source: 'builtin' | 'community' | 'template' | string;
  description: string;
  theme: Partial<ThemeConfig> & {
    presetId: string;
    name: string;
    dark: 'auto' | boolean;
    view: string;
  };
}

export const fsoCatalog = fsoRaw as FsoEntry[];
export const imagesCatalog = imagesRaw as ImageEntry[];
export const glyphsCatalog = glyphsRaw as GlyphEntry[];
export const languagesCatalog = languagesRaw as unknown as LanguageEntry[];
export const idsCatalog = idsRaw as string[];
export const commandsCatalog = commandsRaw as CommandEntry[];
export const colorsCatalog = colorsRaw as ColorEntry[];
export const functionsCatalog = functionsRaw as FunctionNamespace[];
export const themePresetsCatalog = themesRaw as ThemePreset[];

export function recolorSvg(svg: string, colors: string[], isDark: boolean): string {
  const c1 = colors[0] || (isDark ? '#e4e4e7' : '#3f3f46');
  const c2 = colors[1] || (isDark ? '#60a5fa' : '#2563eb');
  const c3 = colors[2] || (isDark ? 'none' : '#dbeafe');
  const wb = isDark ? '#000000' : '#ffffff';
  let out = svg
    .replaceAll('@image.color1', c1)
    .replaceAll('@image.color2', c2)
    .replaceAll('@image.color3', c3)
    .replaceAll('@color3', isDark ? 'none' : c3)
    .replaceAll('@color_islight_WB', wb);
  if (!/xmlns\s*=/.test(out)) {
    out = out.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return out;
}

export function findBuiltinImage(name: string): ImageEntry | undefined {
  const clean = name.replace(/^icon\./, '').replace(/^@/, '');
  return imagesCatalog.find((img) => img.name === clean || img.aliases.includes(clean));
}
