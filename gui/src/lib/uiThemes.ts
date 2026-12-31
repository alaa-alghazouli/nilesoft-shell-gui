export type UiThemeId =
  | 'system'
  | 'light'
  | 'dark'
  | 'midnight-glass'
  | 'emerald-glass'
  | 'nord-frost'
  | 'aurora-glass'
  | 'carbon-rose'
  | 'amber-graphite';

export interface UiThemeDef {
  id: UiThemeId;
  label: string;
  description: string;
  glassy?: boolean;
  dark?: boolean;
  swatches: [string, string, string]; // [bg, surface, accent]
}

export const UI_THEMES: UiThemeDef[] = [
  {
    id: 'system',
    label: 'System',
    description: 'Matches Windows Light or Dark mode',
    swatches: ['#111827', '#f1f5f9', '#38a8ff'],
  },
  {
    id: 'light',
    label: 'Pearl Light',
    description: 'Bright frosted glass with crisp blue accents',
    glassy: true,
    swatches: ['#edf2f9', '#ffffff', '#0265c9'],
  },
  {
    id: 'dark',
    label: 'Obsidian',
    description: 'Deep sapphire dark glass (default dark)',
    glassy: true,
    dark: true,
    swatches: ['#060911', '#0f1626', '#58c0ff'],
  },
  {
    id: 'midnight-glass',
    label: 'Midnight Glass',
    description: 'Deep indigo frosted glass with electric violet glow',
    glassy: true,
    dark: true,
    swatches: ['#08091a', '#131633', '#818cf8'],
  },
  {
    id: 'emerald-glass',
    label: 'Emerald Glass',
    description: 'Dark obsidian-teal glass with crisp emerald accents',
    glassy: true,
    dark: true,
    swatches: ['#040d0c', '#0b1d1b', '#34d399'],
  },
  {
    id: 'nord-frost',
    label: 'Nord Frost',
    description: 'Cool arctic slate frosted glass inspired by Nord',
    glassy: true,
    dark: true,
    swatches: ['#1d222c', '#2b3240', '#88c0d0'],
  },
  {
    id: 'aurora-glass',
    label: 'Aurora Glass',
    description: 'Deep space glass with cyan and violet aurora glow',
    glassy: true,
    dark: true,
    swatches: ['#050816', '#0e1630', '#38bdf8'],
  },
  {
    id: 'carbon-rose',
    label: 'Carbon Rose',
    description: 'Matte carbon dark surface with muted rose highlights',
    dark: true,
    swatches: ['#0f0f12', '#1a1a20', '#fb7185'],
  },
  {
    id: 'amber-graphite',
    label: 'Amber Graphite',
    description: 'Warm charcoal graphite with crisp amber accents',
    dark: true,
    swatches: ['#111113', '#1d1d21', '#fbbf24'],
  },
];

export const VALID_UI_THEME_IDS = new Set<string>(UI_THEMES.map((t) => t.id));
