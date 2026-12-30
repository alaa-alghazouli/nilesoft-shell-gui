import { commandsCatalog } from './catalogs';
import type { ItemNodeData, MultiCommandStep } from '../types/schema';

export type ActionBuilderMode =
  | 'copyFolder'
  | 'moveFolder'
  | 'createFile'
  | 'openApp'
  | 'openFolder'
  | 'openUrl'
  | 'terminal'
  | 'builtin'
  | 'copyText'
  | 'multi'
  | 'custom';

export interface ActionModeMeta {
  id: ActionBuilderMode;
  label: string;
  description: string;
}

export const ACTION_MODE_LIST: ActionModeMeta[] = [
  { id: 'copyFolder', label: 'Copy to Folder', description: 'Copy selected item(s) to a chosen folder' },
  { id: 'moveFolder', label: 'Move to Folder', description: 'Move selected item(s) to a chosen folder' },
  { id: 'createFile', label: 'Create File', description: 'Create a new file in the current folder' },
  { id: 'openApp', label: 'Open App / File', description: 'Launch a program with optional arguments' },
  { id: 'openFolder', label: 'Open Folder', description: 'Jump to a custom or Windows user folder' },
  { id: 'openUrl', label: 'Open Website / URI', description: 'Open a web link or ms-settings: page' },
  { id: 'terminal', label: 'Shell / Terminal', description: 'Run CMD, PowerShell, pwsh, or shell command' },
  { id: 'builtin', label: 'Built-in Command', description: 'All 27 native Nilesoft Shell commands' },
  { id: 'copyText', label: 'Copy to Clipboard', description: 'Copy file path, name, or custom text' },
  { id: 'multi', label: 'Multi-Step', description: 'Chain multiple commands in sequence' },
  { id: 'custom', label: 'Custom / Raw', description: 'Direct cmd=, cmd-*, or expr syntax' },
];

export const SPECIAL_FOLDERS: Array<{ expr: string; label: string }> = [
  { expr: 'user.downloads', label: 'Downloads' },
  { expr: 'user.documents', label: 'Documents' },
  { expr: 'user.desktop', label: 'Desktop' },
  { expr: 'user.pictures', label: 'Pictures' },
  { expr: 'user.music', label: 'Music' },
  { expr: 'user.videos', label: 'Videos' },
  { expr: 'user.appdata', label: 'AppData (Roaming)' },
  { expr: 'user.localappdata', label: 'AppData (Local)' },
  { expr: 'user.temp', label: 'Temp Folder' },
  { expr: 'user.home', label: 'User Home' },
  { expr: 'user.profile', label: 'User Profile' },
  { expr: 'user.favorites', label: 'Favorites' },
  { expr: 'user.sendto', label: 'Send To' },
  { expr: 'user.startmenu', label: 'Start Menu' },
  { expr: 'user.templates', label: 'Templates' },
  { expr: 'user.quicklaunch', label: 'Quick Launch' },
  { expr: 'user.libraries', label: 'Libraries' },
  { expr: 'user.documentslibrary', label: 'Documents Library' },
  { expr: 'user.contacts', label: 'Contacts' },
];

export const SHELL_TYPES = [
  { id: 'cmd-prompt', label: 'Command Prompt (cmd-prompt)' },
  { id: 'cmd-line', label: 'Command Prompt (cmd-line)' },
  { id: 'cmd-ps', label: 'PowerShell (cmd-ps)' },
  { id: 'cmd-pwsh', label: 'PowerShell 7+ (cmd-pwsh)' },
  { id: 'cmd-powershell', label: 'PowerShell (cmd-powershell)' },
  { id: 'cmd-shell', label: 'Windows Shell (cmd-shell)' },
  { id: 'cmd-explorer', label: 'Explorer (cmd-explorer)' },
] as const;

export const CMD_SHORTHAND_SET = new Set<string>([
  'cmd-line',
  'cmd-prompt',
  'cmd-explorer',
  'cmd-shell',
  'cmd-powershell',
  'cmd-ps',
  'cmd-pwsh',
]);

export const QUICK_TEMPLATES = [
  { label: 'Open App / Executable', cmdType: 'cmd', cmd: 'notepad.exe', args: '"@sel.path"' },
  { label: 'Open Folder / Special Folder', cmdType: 'expr', cmd: 'user.downloads', args: '' },
  { label: 'Open Website / URI', cmdType: 'cmd', cmd: 'https://nilesoft.org/docs', args: '' },
  { label: 'Command Prompt Here', cmdType: 'cmd-prompt', cmd: '/K PUSHD "@sel.dir"', args: '' },
  { label: 'PowerShell Here', cmdType: 'cmd-ps', cmd: "-noexit -command Set-Location -Path '@sel.dir'", args: '' },
  { label: 'Copy Full Path', cmdType: 'expr', cmd: 'command.copy(sel.path)', args: '' },
  { label: 'Restart Explorer', cmdType: 'expr', cmd: 'command.restart_explorer', args: '' },
  { label: 'Toggle File Extensions', cmdType: 'expr', cmd: 'command.toggleext', args: '' },
];

export const APP_PRESETS = [
  { label: 'Notepad', cmd: 'notepad.exe', args: '"@sel.path"' },
  { label: 'VS Code', cmd: 'code', args: '"@sel.path"' },
  { label: 'Explorer', cmd: 'explorer.exe', args: '/select,"@sel.path"' },
  { label: 'Paint', cmd: 'mspaint.exe', args: '"@sel.path"' },
  { label: 'Calculator', cmd: 'calc.exe', args: '' },
];

export const CLIPBOARD_PRESETS = [
  { label: 'Full path', expr: 'sel.path' },
  { label: 'File / folder name', expr: 'sel.file.name' },
  { label: 'Parent folder', expr: 'sel.dir' },
  { label: 'All selected paths', expr: 'sel(false, "\\n")' },
];

export const TERMINAL_PRESETS = [
  { label: 'Open CMD here', shell: 'cmd-prompt', cmd: 'PUSHD "@sel.dir"', keepOpen: true },
  { label: 'Git status', shell: 'cmd-prompt', cmd: 'git status', keepOpen: true },
  { label: 'List files', shell: 'cmd-ps', cmd: 'Get-ChildItem', keepOpen: true },
  { label: 'npm run dev', shell: 'cmd-prompt', cmd: 'npm run dev', keepOpen: true },
  { label: 'Open PowerShell here', shell: 'cmd-ps', cmd: "Set-Location -Path '@sel.dir'", keepOpen: true },
  { label: 'Open in VS Code', shell: 'cmd-shell', cmd: 'code .', keepOpen: false },
];

export type ItemActionPatch = Pick<
  ItemNodeData,
  'cmdType' | 'cmd' | 'args' | 'dir' | 'window' | 'invoke' | 'multiCommands'
>;

function escapePsSingle(val: string): string {
  return val.replace(/'/g, "''");
}

function quoteNssSingle(val: string): string {
  // Nilesoft Shell single-quoted strings do not interpret \' escapes; fall back to double quotes when needed.
  if (!val.includes("'")) return `'${val}'`;
  return `"${val.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

export function buildCopyToFolderPatch(opts: {
  destination: string;
  createDir: boolean;
  overwrite: boolean;
  useNative: boolean;
  perItem: boolean;
}): Partial<ItemActionPatch> {
  const dest = opts.destination.trim() || 'D:\\Backups';
  if (opts.useNative) {
    const flags = opts.overwrite ? '2 | 16' : '1 | 16';
    return {
      cmdType: 'expr',
      cmd: `io.copy(sel.path, path.join(${quoteNssSingle(dest)}, sel.file.name), ${flags})`,
      args: null,
      dir: null,
      window: 'show',
      invoke: opts.perItem ? 1 : 0,
    };
  }
  const psDest = escapePsSingle(dest);
  const mk = opts.createDir ? `New-Item -ItemType Directory -Force -Path '${psDest}' | Out-Null; ` : '';
  const force = opts.overwrite ? ' -Force' : '';
  return {
    cmdType: 'cmd-ps',
    cmd: `-NoProfile -Command "${mk}Copy-Item -LiteralPath '@sel.path' -Destination '${psDest}' -Recurse${force}"`,
    args: null,
    dir: null,
    window: 'hidden',
    invoke: opts.perItem ? 1 : 0,
  };
}

export function buildMoveToFolderPatch(opts: {
  destination: string;
  createDir: boolean;
  overwrite: boolean;
  useNative: boolean;
  perItem: boolean;
}): Partial<ItemActionPatch> {
  const dest = opts.destination.trim() || 'D:\\Archive';
  if (opts.useNative) {
    return {
      cmdType: 'expr',
      cmd: `io.move(sel.path, path.join(${quoteNssSingle(dest)}, sel.file.name))`,
      args: null,
      dir: null,
      window: 'show',
      invoke: opts.perItem ? 1 : 0,
    };
  }
  const psDest = escapePsSingle(dest);
  const mk = opts.createDir ? `New-Item -ItemType Directory -Force -Path '${psDest}' | Out-Null; ` : '';
  const force = opts.overwrite ? ' -Force' : '';
  return {
    cmdType: 'cmd-ps',
    cmd: `-NoProfile -Command "${mk}Move-Item -LiteralPath '@sel.path' -Destination '${psDest}'${force}"`,
    args: null,
    dir: null,
    window: 'hidden',
    invoke: opts.perItem ? 1 : 0,
  };
}

export function buildCreateFilePatch(opts: {
  fileName: string;
  content: string;
  overwrite: boolean;
}): Partial<ItemActionPatch> {
  const name = opts.fileName.trim() || 'notes.txt';
  const psName = escapePsSingle(name);
  const psContent = escapePsSingle(opts.content);
  const target = `Join-Path -Path '@sel.dir' -ChildPath '${psName}'`;
  const ps = opts.overwrite
    ? `Set-Content -LiteralPath (${target}) -Value '${psContent}' -Encoding UTF8`
    : `if (-not (Test-Path -LiteralPath (${target}))) { Set-Content -LiteralPath (${target}) -Value '${psContent}' -Encoding UTF8 }`;
  return {
    cmdType: 'cmd-ps',
    cmd: `-NoProfile -Command "${ps}"`,
    args: null,
    dir: '@sel.dir',
    window: 'hidden',
    invoke: 0,
  };
}

export function buildTerminalPatch(opts: {
  shell: string;
  command: string;
  keepOpen: boolean;
  startInDir: boolean;
}): Partial<ItemActionPatch> {
  const body = opts.command.trim();
  const isCmd = opts.shell === 'cmd-prompt' || opts.shell === 'cmd-line';
  const isPs = opts.shell === 'cmd-ps' || opts.shell === 'cmd-pwsh' || opts.shell === 'cmd-powershell';
  let fullCmd = body;
  if (isCmd) {
    const flag = opts.keepOpen ? '/K' : '/C';
    fullCmd = body ? `${flag} ${body}` : flag;
  } else if (isPs) {
    const prefix = opts.keepOpen ? '-NoExit -Command' : '-NoProfile -Command';
    fullCmd = body ? `${prefix} "${body.replace(/"/g, '\\"')}"` : '-NoExit';
  }
  return {
    cmdType: opts.shell,
    cmd: fullCmd,
    args: null,
    dir: opts.startInDir ? '@sel.dir' : null,
    window: 'show',
  };
}

export function buildBuiltinPatch(commandName: string, argText: string): Partial<ItemActionPatch> {
  const meta = commandsCatalog.find((c) => c.name === commandName);
  if (!meta || !meta.hasArgs) {
    return { cmdType: 'expr', cmd: commandName, args: null };
  }
  const arg = argText.trim();
  if (!arg) {
    return { cmdType: 'expr', cmd: `${commandName}()`, args: null };
  }
  // Pass numeric values or bare expressions (sel.path, etc.) raw; quote plain text.
  const looksExpr = /^-?\d+$/.test(arg) || /^(sel|user|sys|path|io|str|clipboard|window|this)\b/.test(arg) || /^['"`]/.test(arg);
  const formatted = looksExpr ? arg : quoteNssSingle(arg);
  return { cmdType: 'expr', cmd: `${commandName}(${formatted})`, args: null };
}

export function detectActionMode(item: ItemNodeData): ActionBuilderMode {
  if (item.cmdType === 'multi') return 'multi';
  const cmd = item.cmd.trim();
  if (/^io\.copy\(/i.test(cmd) || /Copy-Item\s+-LiteralPath/i.test(cmd)) return 'copyFolder';
  if (/^io\.move\(/i.test(cmd) || /Move-Item\s+-LiteralPath/i.test(cmd)) return 'moveFolder';
  if (/Set-Content\s+-LiteralPath/i.test(cmd)) return 'createFile';
  if (item.cmdType === 'expr') {
    if (/^command\.copy\(/.test(cmd)) return 'copyText';
    if (commandsCatalog.some((c) => cmd === c.name || cmd.startsWith(`${c.name}(`))) return 'builtin';
    if (SPECIAL_FOLDERS.some((f) => f.expr === cmd)) return 'openFolder';
    return 'custom';
  }
  if (item.cmdType === 'cmd') {
    if (/^https?:\/\/|^ms-settings:|^shell:/i.test(cmd)) return 'openUrl';
    if (/^explorer(\.exe)?$/i.test(cmd) && item.args && !item.args.includes('/select')) return 'openFolder';
    return 'openApp';
  }
  if (CMD_SHORTHAND_SET.has(item.cmdType)) return 'terminal';
  return 'custom';
}

export function parseCopyMoveState(item: ItemNodeData, kind: 'copy' | 'move') {
  const cmd = item.cmd.trim();
  const isNative = kind === 'copy' ? /^io\.copy\(/i.test(cmd) : /^io\.move\(/i.test(cmd);
  if (isNative) {
    const m = cmd.match(/path\.join\(\s*['"]([^'"]+)['"]/i);
    const overwrite = kind === 'copy' ? !/\b1\s*\|\s*16\b/.test(cmd) : true;
    return {
      destination: m?.[1] ?? 'D:\\Backups',
      createDir: false,
      overwrite,
      useNative: true,
      perItem: (item.invoke ?? 0) > 0,
    };
  }
  const m = cmd.match(/-Destination\s+'((?:''|[^'])*)'/i);
  return {
    destination: m ? m[1].replace(/''/g, "'") : kind === 'copy' ? 'D:\\Backups' : 'D:\\Archive',
    createDir: /New-Item\s+-ItemType\s+Directory/i.test(cmd) || !/Copy-Item|Move-Item/i.test(cmd),
    overwrite: /-Force\b/i.test(cmd) || !/Copy-Item|Move-Item/i.test(cmd),
    useNative: false,
    perItem: (item.invoke ?? 0) > 0,
  };
}

export function createEmptyStep(): MultiCommandStep {
  return { cmdType: 'cmd-prompt', cmd: '/K echo Step', args: null, dir: '@sel.dir', admin: false, wait: true, window: 'show' };
}
