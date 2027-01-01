import fsoCatalog from '../catalog/fso.json';

export type WinIconKey =
  | 'open'
  | 'openNewWindow'
  | 'openWith'
  | 'powershell'
  | 'terminal'
  | 'pin'
  | 'pinStart'
  | 'share'
  | 'cast'
  | 'users'
  | 'library'
  | 'history'
  | 'wallpaper'
  | 'rotateLeft'
  | 'rotateRight'
  | 'print'
  | 'copyPath'
  | 'send'
  | 'cut'
  | 'copy'
  | 'paste'
  | 'undo'
  | 'redo'
  | 'shortcut'
  | 'delete'
  | 'rename'
  | 'selectAll'
  | 'newItem'
  | 'refresh'
  | 'view'
  | 'sort'
  | 'groupBy'
  | 'customize'
  | 'mapDrive'
  | 'disconnectDrive'
  | 'format'
  | 'eject'
  | 'erase'
  | 'recycle'
  | 'properties'
  | 'settings'
  | 'search'
  | 'admin'
  | 'lock'
  | 'monitor'
  | 'layout'
  | 'autoplay'
  | 'offline'
  | 'network'
  | 'power'
  | 'cpu'
  | 'newspaper'
  | 'minimize'
  | 'maximize'
  | 'restore'
  | 'move'
  | 'close'
  | 'type'
  | 'group';

export interface WindowsMenuItem {
  id: string;
  label: string;
  keys?: string;
  bold?: boolean;
  submenu?: boolean;
  children?: string[];
  winIcon: WinIconKey;
  sepBefore?: boolean;
  sepAfter?: boolean;
}

export interface PreviewContextDef {
  value: string;
  label: string;
  shortLabel: string;
  group: 'object' | 'background' | 'drive' | 'namespace' | 'window';
}

export const PREVIEW_CONTEXT_GROUPS: Array<{
  id: PreviewContextDef['group'];
  label: string;
}> = [
  { id: 'object', label: 'Files & Folders' },
  { id: 'background', label: 'Backgrounds' },
  { id: 'drive', label: 'Drives' },
  { id: 'namespace', label: 'System Folders' },
  { id: 'window', label: 'Taskbar & Windows UI' },
];

export const DESKTOP_BACKGROUND_CONTEXT = 'back.desktop';

const BASE_PREVIEW_CONTEXTS: PreviewContextDef[] = fsoCatalog.map((entry) => ({
  value: entry.value,
  label:
    entry.value === 'file'
      ? 'File Menu'
      : entry.value === 'dir'
      ? 'Folder Menu'
      : entry.value === 'desktop'
      ? 'Desktop (Icon / File)'
      : entry.label,
  shortLabel:
    entry.value === 'file'
      ? 'File'
      : entry.value === 'dir'
      ? 'Folder'
      : entry.value === 'desktop'
      ? 'Desktop Icon'
      : entry.label,
  group: entry.group as PreviewContextDef['group'],
}));

// Insert "Desktop Background" (right-clicking empty space on the Desktop) at the start of Backgrounds.
const firstBgIdx = BASE_PREVIEW_CONTEXTS.findIndex((c) => c.group === 'background');
export const PREVIEW_CONTEXTS: PreviewContextDef[] = [
  ...BASE_PREVIEW_CONTEXTS.slice(0, firstBgIdx >= 0 ? firstBgIdx : BASE_PREVIEW_CONTEXTS.length),
  {
    value: DESKTOP_BACKGROUND_CONTEXT,
    label: 'Desktop Background',
    shortLabel: 'Desktop',
    group: 'background',
  },
  ...BASE_PREVIEW_CONTEXTS.slice(firstBgIdx >= 0 ? firstBgIdx : BASE_PREVIEW_CONTEXTS.length),
];

// Normalize aliases straight from fso.json (e.g. `directory` -> `dir`, `root` -> `drive`, `dir.back` -> `back.dir`).
const FSO_ALIAS_MAP = new Map<string, string>();
for (const entry of fsoCatalog) {
  FSO_ALIAS_MAP.set(entry.value.toLowerCase(), entry.value);
  for (const alias of entry.aliases) {
    FSO_ALIAS_MAP.set(alias.toLowerCase(), entry.value);
  }
}

export function normalizeFsoType(raw: string): string {
  const clean = raw.trim().toLowerCase();
  return FSO_ALIAS_MAP.get(clean) ?? clean;
}

/**
 * Matches a rule or menu item's `types` array against the active preview context,
 * mirroring Nilesoft Shell's type inheritance (`back`, `back.drive`, `back.namespace`, `drive`, `namespace`).
 */
export function matchesFsoContext(ruleTypes: string[] | undefined, activeContext: string): boolean {
  if (!ruleTypes || ruleTypes.length === 0) return true;
  const target = normalizeFsoType(activeContext);
  for (const raw of ruleTypes) {
    const t = normalizeFsoType(raw);
    if (t === target) return true;
    // Empty space on Desktop sets FSO_DESKTOP + FSO_BACK (and NOT FSO_BACK_DIRECTORY) in Selections.cpp.
    if (target === DESKTOP_BACKGROUND_CONTEXT && (t === 'back' || t === 'desktop')) return true;
    if (t === 'back' && target.startsWith('back.')) return true;
    if (
      t === 'back.drive' &&
      (target === 'back.fixed' ||
        target === 'back.usb' ||
        target === 'back.vhd' ||
        target === 'back.dvd' ||
        target === 'back.removable' ||
        target === 'back.remote')
    ) {
      return true;
    }
    if (t === 'back.namespace' && (target === 'back.computer' || target === 'back.recyclebin')) {
      return true;
    }
    if (
      t === 'drive' &&
      (target === 'fixed' ||
        target === 'vhd' ||
        target === 'usb' ||
        target === 'dvd' ||
        target === 'removable' ||
        target === 'remote')
    ) {
      return true;
    }
    if (t === 'namespace' && (target === 'computer' || target === 'recyclebin')) {
      return true;
    }
  }
  return false;
}

// Reusable authentic Windows item builders
const VIEW_ITEM: WindowsMenuItem = {
  id: 'id.view',
  label: 'View',
  submenu: true,
  children: ['Extra large icons', 'Large icons', 'Medium icons', 'Small icons', 'List', 'Details', 'Tiles', 'Content'],
  winIcon: 'view',
};

const SORT_BY_ITEM: WindowsMenuItem = {
  id: 'id.sort_by',
  label: 'Sort by',
  submenu: true,
  children: ['Name', 'Date modified', 'Type', 'Size', 'Ascending', 'Descending'],
  winIcon: 'sort',
};

const GROUP_BY_ITEM: WindowsMenuItem = {
  id: 'id.group_by',
  label: 'Group by',
  submenu: true,
  children: ['Name', 'Date modified', 'Type', 'Size', '(None)'],
  winIcon: 'groupBy',
};

const REFRESH_ITEM: WindowsMenuItem = {
  id: 'id.refresh',
  label: 'Refresh',
  winIcon: 'refresh',
};

const NEW_ITEM: WindowsMenuItem = {
  id: 'id.new',
  label: 'New',
  submenu: true,
  children: ['Folder', 'Shortcut', 'Text Document', 'Compressed (zipped) Folder'],
  winIcon: 'newItem',
  sepBefore: true,
};

const PASTE_ITEMS: WindowsMenuItem[] = [
  { id: 'id.paste', label: 'Paste', keys: 'Ctrl+V', winIcon: 'paste', sepBefore: true },
  { id: 'id.paste_shortcut', label: 'Paste shortcut', winIcon: 'shortcut' },
];

const PROPERTIES_ITEM: WindowsMenuItem = {
  id: 'id.properties',
  label: 'Properties',
  keys: 'Alt+Enter',
  winIcon: 'properties',
  sepBefore: true,
};

const EDIT_CLIPBOARD_ITEMS: WindowsMenuItem[] = [
  { id: 'id.cut', label: 'Cut', keys: 'Ctrl+X', winIcon: 'cut', sepBefore: true },
  { id: 'id.copy', label: 'Copy', keys: 'Ctrl+C', winIcon: 'copy' },
  { id: 'id.create_shortcut', label: 'Create shortcut', winIcon: 'shortcut' },
  { id: 'id.delete', label: 'Delete', keys: 'Del', winIcon: 'delete' },
  { id: 'id.rename', label: 'Rename', keys: 'F2', winIcon: 'rename' },
];

function makeDriveObjectMenu(opts: {
  autoplay?: boolean;
  bitlocker?: boolean;
  format?: boolean;
  eject?: boolean;
  erase?: boolean;
  remote?: boolean;
  shellHere?: boolean;
  libraryAndAccess?: boolean;
  restoreVersions?: boolean;
  rename?: boolean;
}): WindowsMenuItem[] {
  const items: WindowsMenuItem[] = [
    { id: 'id.open', label: 'Open', keys: 'Enter', bold: true, winIcon: 'open' },
    { id: 'id.open_in_new_window', label: 'Open in new window', winIcon: 'openNewWindow' },
    { id: 'id.pin_to_quick_access', label: 'Pin to Quick access', winIcon: 'pin' },
  ];
  if (opts.autoplay) {
    items.push({ id: 'id.open_autoplay', label: 'Open AutoPlay…', winIcon: 'autoplay' });
  }
  if (opts.shellHere) {
    items.push({ id: 'id.open_powershell_window_here', label: 'Open PowerShell window here', winIcon: 'powershell' });
  }
  if (opts.bitlocker) {
    items.push({ id: 'id.turn_on_bitlocker', label: 'Turn on BitLocker…', winIcon: 'lock', sepBefore: true });
  }
  if (opts.remote) {
    items.push({ id: 'id.make_available_offline', label: 'Always available offline', winIcon: 'offline', sepBefore: true });
  }
  if (opts.libraryAndAccess) {
    items.push(
      { id: 'id.give_access_to', label: 'Give access to', submenu: true, children: ['Remove access', 'Specific people…'], winIcon: 'users' },
      { id: 'id.include_in_library', label: 'Include in library', submenu: true, children: ['Documents', 'Music', 'Pictures', 'Videos'], winIcon: 'library' },
    );
  }
  if (opts.restoreVersions) {
    items.push({ id: 'id.restore_previous_versions', label: 'Restore previous versions', winIcon: 'history' });
  }
  if (opts.remote) {
    items.push(
      { id: 'id.map_network_drive', label: 'Map network drive', winIcon: 'mapDrive', sepBefore: true },
      { id: 'id.disconnect_network_drive', label: 'Disconnect network drive', winIcon: 'disconnectDrive' },
    );
  }
  if (opts.erase) {
    items.push({ id: 'id.erase_this_disc', label: 'Erase this disc', winIcon: 'erase', sepBefore: true });
  }
  if (opts.format) {
    items.push({ id: 'id.format', label: 'Format…', winIcon: 'format', sepBefore: !opts.erase && !opts.remote });
  }
  if (opts.eject) {
    items.push({ id: 'id.eject', label: 'Eject', winIcon: 'eject' });
  }
  items.push(
    { id: 'id.copy', label: 'Copy', keys: 'Ctrl+C', winIcon: 'copy', sepBefore: true },
    { id: 'id.create_shortcut', label: 'Create shortcut', winIcon: 'shortcut' },
  );
  if (opts.rename !== false) {
    items.push({ id: 'id.rename', label: 'Rename', keys: 'F2', winIcon: 'rename' });
  }
  items.push(PROPERTIES_ITEM);
  return items;
}

function makeDriveBackMenu(opts: {
  shellHere?: boolean;
  paste?: boolean;
  newMenu?: boolean;
  customize?: boolean;
  format?: boolean;
  eject?: boolean;
  erase?: boolean;
  remote?: boolean;
}): WindowsMenuItem[] {
  const items: WindowsMenuItem[] = [VIEW_ITEM, SORT_BY_ITEM, GROUP_BY_ITEM, REFRESH_ITEM];
  if (opts.shellHere) {
    items.push({ id: 'id.open_powershell_window_here', label: 'Open PowerShell window here', winIcon: 'powershell', sepBefore: true });
  }
  if (opts.paste) {
    items.push(...PASTE_ITEMS);
  }
  if (opts.remote) {
    items.push({ id: 'id.disconnect_network_drive', label: 'Disconnect network drive', winIcon: 'disconnectDrive', sepBefore: true });
  }
  if (opts.newMenu) {
    items.push(NEW_ITEM);
  }
  if (opts.erase) {
    items.push({ id: 'id.erase_this_disc', label: 'Erase this disc', winIcon: 'erase', sepBefore: true });
  }
  if (opts.format) {
    items.push({ id: 'id.format', label: 'Format…', winIcon: 'format', sepBefore: !opts.newMenu });
  }
  if (opts.eject) {
    items.push({ id: 'id.eject', label: 'Eject', winIcon: 'eject' });
  }
  if (opts.customize) {
    items.push({ id: 'id.customize_this_folder', label: 'Customize this folder', winIcon: 'customize', sepBefore: true });
  }
  items.push(PROPERTIES_ITEM);
  return items;
}

/**
 * Authentic Windows 10/11 context menus for every single one of the 29 Nilesoft Shell FSO types.
 */
export const WINDOWS_CONTEXT_MENUS: Record<string, WindowsMenuItem[]> = {
  // Objects
  file: [
    { id: 'id.open', label: 'Open', keys: 'Enter', bold: true, winIcon: 'open' },
    {
      id: 'id.open_with',
      label: 'Open with',
      submenu: true,
      children: ['Notepad', 'Visual Studio Code', 'Choose another app'],
      winIcon: 'openWith',
    },
    { id: 'id.pin_to_quick_access', label: 'Pin to Quick access', winIcon: 'pin' },
    { id: 'id.share', label: 'Share', winIcon: 'share', sepBefore: true },
    { id: 'id.cast_to_device', label: 'Cast to Device', submenu: true, children: ['Living Room TV'], winIcon: 'cast' },
    { id: 'id.give_access_to', label: 'Give access to', submenu: true, children: ['Remove access', 'Specific people…'], winIcon: 'users' },
    { id: 'id.restore_previous_versions', label: 'Restore previous versions', winIcon: 'history' },
    { id: 'id.set_as_desktop_background', label: 'Set as desktop background', winIcon: 'wallpaper' },
    { id: 'id.rotate_left', label: 'Rotate left', winIcon: 'rotateLeft' },
    { id: 'id.rotate_right', label: 'Rotate right', winIcon: 'rotateRight' },
    { id: 'id.print', label: 'Print', winIcon: 'print' },
    { id: 'id.copy_as_path', label: 'Copy as path', winIcon: 'copyPath' },
    {
      id: 'id.send_to',
      label: 'Send to',
      submenu: true,
      children: ['Desktop (create shortcut)', 'Compressed (zipped) folder', 'Mail recipient'],
      winIcon: 'send',
      sepBefore: true,
    },
    ...EDIT_CLIPBOARD_ITEMS,
    PROPERTIES_ITEM,
  ],

  dir: [
    { id: 'id.open', label: 'Open', keys: 'Enter', bold: true, winIcon: 'open' },
    { id: 'id.open_in_new_window', label: 'Open in new window', winIcon: 'openNewWindow' },
    { id: 'id.open_in_new_tab', label: 'Open in new tab', winIcon: 'openWith' },
    { id: 'id.pin_to_quick_access', label: 'Pin to Quick access', winIcon: 'pin' },
    { id: 'id.pin_to_start', label: 'Pin to Start', winIcon: 'pinStart' },
    { id: 'id.open_powershell_window_here', label: 'Open PowerShell window here', winIcon: 'powershell' },
    { id: 'id.share', label: 'Share', winIcon: 'share', sepBefore: true },
    { id: 'id.give_access_to', label: 'Give access to', submenu: true, children: ['Remove access', 'Specific people…'], winIcon: 'users' },
    { id: 'id.include_in_library', label: 'Include in library', submenu: true, children: ['Documents', 'Music', 'Pictures', 'Videos'], winIcon: 'library' },
    { id: 'id.restore_previous_versions', label: 'Restore previous versions', winIcon: 'history' },
    { id: 'id.copy_as_path', label: 'Copy as path', winIcon: 'copyPath' },
    {
      id: 'id.send_to',
      label: 'Send to',
      submenu: true,
      children: ['Desktop (create shortcut)', 'Compressed (zipped) folder', 'Mail recipient'],
      winIcon: 'send',
      sepBefore: true,
    },
    ...EDIT_CLIPBOARD_ITEMS,
    PROPERTIES_ITEM,
  ],

  desktop: [
    { id: 'id.open', label: 'Open', keys: 'Enter', bold: true, winIcon: 'open' },
    {
      id: 'id.open_with',
      label: 'Open with',
      submenu: true,
      children: ['Notepad', 'Visual Studio Code', 'Choose another app'],
      winIcon: 'openWith',
    },
    { id: 'id.run_as_administrator', label: 'Run as administrator', winIcon: 'admin' },
    { id: 'id.open_file_location', label: 'Open file location', winIcon: 'openNewWindow' },
    { id: 'id.pin_to_start', label: 'Pin to Start', winIcon: 'pinStart', sepBefore: true },
    { id: 'id.pin_to_taskbar', label: 'Pin to taskbar', winIcon: 'pin' },
    { id: 'id.share', label: 'Share', winIcon: 'share', sepBefore: true },
    { id: 'id.restore_previous_versions', label: 'Restore previous versions', winIcon: 'history' },
    { id: 'id.copy_as_path', label: 'Copy as path', winIcon: 'copyPath' },
    {
      id: 'id.send_to',
      label: 'Send to',
      submenu: true,
      children: ['Desktop (create shortcut)', 'Compressed (zipped) folder', 'Mail recipient'],
      winIcon: 'send',
      sepBefore: true,
    },
    ...EDIT_CLIPBOARD_ITEMS,
    PROPERTIES_ITEM,
  ],

  // Backgrounds
  'back.desktop': [
    VIEW_ITEM,
    SORT_BY_ITEM,
    GROUP_BY_ITEM,
    REFRESH_ITEM,
    ...PASTE_ITEMS,
    { id: 'id.undo', label: 'Undo Rename', keys: 'Ctrl+Z', winIcon: 'undo' },
    NEW_ITEM,
    { id: 'id.display_settings', label: 'Display settings', winIcon: 'monitor', sepBefore: true },
    { id: 'id.personalize', label: 'Personalize', winIcon: 'wallpaper' },
    PROPERTIES_ITEM,
  ],

  back: [
    VIEW_ITEM,
    SORT_BY_ITEM,
    GROUP_BY_ITEM,
    REFRESH_ITEM,
    ...PASTE_ITEMS,
    { id: 'id.undo', label: 'Undo Rename', keys: 'Ctrl+Z', winIcon: 'undo' },
    NEW_ITEM,
    { id: 'id.display_settings', label: 'Display settings', winIcon: 'monitor', sepBefore: true },
    { id: 'id.personalize', label: 'Personalize', winIcon: 'wallpaper' },
    PROPERTIES_ITEM,
  ],

  'back.dir': [
    VIEW_ITEM,
    SORT_BY_ITEM,
    GROUP_BY_ITEM,
    REFRESH_ITEM,
    { id: 'id.open_powershell_window_here', label: 'Open PowerShell window here', winIcon: 'powershell', sepBefore: true },
    { id: 'id.pin_current_folder_to_quick_access', label: 'Pin current folder to Quick access', winIcon: 'pin' },
    ...PASTE_ITEMS,
    { id: 'id.undo', label: 'Undo Move', keys: 'Ctrl+Z', winIcon: 'undo' },
    { id: 'id.give_access_to', label: 'Give access to', submenu: true, children: ['Remove access', 'Specific people…'], winIcon: 'users', sepBefore: true },
    { id: 'id.include_in_library', label: 'Include in library', submenu: true, children: ['Documents', 'Music', 'Pictures', 'Videos'], winIcon: 'library' },
    NEW_ITEM,
    { id: 'id.customize_this_folder', label: 'Customize this folder', winIcon: 'customize', sepBefore: true },
    PROPERTIES_ITEM,
  ],

  'back.namespace': [
    VIEW_ITEM,
    SORT_BY_ITEM,
    GROUP_BY_ITEM,
    REFRESH_ITEM,
    { id: 'id.add_a_network_location', label: 'Add a network location', winIcon: 'network', sepBefore: true },
    { id: 'id.map_network_drive', label: 'Map network drive', winIcon: 'mapDrive' },
    PROPERTIES_ITEM,
  ],

  'back.computer': [
    VIEW_ITEM,
    SORT_BY_ITEM,
    GROUP_BY_ITEM,
    REFRESH_ITEM,
    { id: 'id.add_a_network_location', label: 'Add a network location', winIcon: 'network', sepBefore: true },
    { id: 'id.map_network_drive', label: 'Map network drive', winIcon: 'mapDrive' },
    { id: 'id.disconnect_network_drive', label: 'Disconnect network drive', winIcon: 'disconnectDrive' },
    { id: 'id.settings', label: 'Open Settings', winIcon: 'settings', sepBefore: true },
    PROPERTIES_ITEM,
  ],

  'back.recyclebin': [
    VIEW_ITEM,
    SORT_BY_ITEM,
    GROUP_BY_ITEM,
    REFRESH_ITEM,
    { id: 'id.empty_recycle_bin', label: 'Empty Recycle Bin', winIcon: 'recycle', sepBefore: true },
    { id: 'id.paste', label: 'Paste', keys: 'Ctrl+V', winIcon: 'paste' },
    PROPERTIES_ITEM,
  ],

  'back.drive': makeDriveBackMenu({ shellHere: true, paste: true, newMenu: true, customize: true, format: true }),
  'back.fixed': makeDriveBackMenu({ shellHere: true, paste: true, newMenu: true, customize: true }),
  'back.usb': makeDriveBackMenu({ shellHere: true, paste: true, newMenu: true, customize: true, eject: true }),
  'back.vhd': makeDriveBackMenu({ shellHere: true, paste: true, newMenu: true, customize: true, eject: true }),
  'back.dvd': makeDriveBackMenu({ erase: true, eject: true }),
  'back.removable': makeDriveBackMenu({ shellHere: true, paste: true, newMenu: true, customize: true, eject: true }),
  'back.remote': makeDriveBackMenu({ shellHere: true, paste: true, newMenu: true, customize: true, remote: true }),

  // Drives
  drive: makeDriveObjectMenu({
    bitlocker: true,
    shellHere: true,
    libraryAndAccess: true,
    restoreVersions: true,
    format: true,
    eject: true,
  }),
  fixed: makeDriveObjectMenu({
    bitlocker: true,
    shellHere: true,
    libraryAndAccess: true,
    restoreVersions: true,
    format: true,
  }),
  vhd: makeDriveObjectMenu({
    bitlocker: true,
    shellHere: true,
    format: true,
    eject: true,
  }),
  usb: makeDriveObjectMenu({
    autoplay: true,
    bitlocker: true,
    shellHere: true,
    format: true,
    eject: true,
  }),
  dvd: makeDriveObjectMenu({
    autoplay: true,
    erase: true,
    eject: true,
    rename: false,
  }),
  removable: makeDriveObjectMenu({
    autoplay: true,
    shellHere: true,
    format: true,
    eject: true,
  }),
  remote: makeDriveObjectMenu({
    shellHere: true,
    remote: true,
    restoreVersions: true,
  }),

  // Namespaces
  namespace: [
    { id: 'id.open', label: 'Open', keys: 'Enter', bold: true, winIcon: 'open' },
    { id: 'id.open_in_new_window', label: 'Open in new window', winIcon: 'openNewWindow' },
    { id: 'id.pin_to_quick_access', label: 'Pin to Quick access', winIcon: 'pin' },
    { id: 'id.create_shortcut', label: 'Create shortcut', winIcon: 'shortcut', sepBefore: true },
    PROPERTIES_ITEM,
  ],

  computer: [
    { id: 'id.open', label: 'Open', keys: 'Enter', bold: true, winIcon: 'open' },
    { id: 'id.manage', label: 'Manage', winIcon: 'admin' },
    { id: 'id.pin_to_quick_access', label: 'Pin to Quick access', winIcon: 'pin' },
    { id: 'id.pin_to_start', label: 'Pin to Start', winIcon: 'pinStart' },
    { id: 'id.map_network_drive', label: 'Map network drive', winIcon: 'mapDrive', sepBefore: true },
    { id: 'id.disconnect_network_drive', label: 'Disconnect network drive', winIcon: 'disconnectDrive' },
    { id: 'id.create_shortcut', label: 'Create shortcut', winIcon: 'shortcut', sepBefore: true },
    { id: 'id.rename', label: 'Rename', keys: 'F2', winIcon: 'rename' },
    PROPERTIES_ITEM,
  ],

  recyclebin: [
    { id: 'id.open', label: 'Open', keys: 'Enter', bold: true, winIcon: 'open' },
    { id: 'id.empty_recycle_bin', label: 'Empty Recycle Bin', winIcon: 'recycle' },
    { id: 'id.pin_to_quick_access', label: 'Pin to Quick access', winIcon: 'pin' },
    { id: 'id.pin_to_start', label: 'Pin to Start', winIcon: 'pinStart' },
    { id: 'id.create_shortcut', label: 'Create shortcut', winIcon: 'shortcut', sepBefore: true },
    { id: 'id.rename', label: 'Rename', keys: 'F2', winIcon: 'rename' },
    PROPERTIES_ITEM,
  ],

  // Taskbar & Windows UI
  taskbar: [
    { id: 'id.search', label: 'Search', submenu: true, children: ['Hidden', 'Show search icon', 'Show search box'], winIcon: 'search' },
    { id: 'id.news_and_interests', label: 'News and interests', submenu: true, children: ['Show icon and text', 'Show icon only', 'Turn off'], winIcon: 'newspaper' },
    { id: 'id.cascade_windows', label: 'Cascade windows', winIcon: 'layout', sepBefore: true },
    { id: 'id.show_windows_stacked', label: 'Show windows stacked', winIcon: 'layout' },
    { id: 'id.show_windows_side_by_side', label: 'Show windows side by side', winIcon: 'layout' },
    { id: 'id.show_the_desktop', label: 'Show the desktop', winIcon: 'monitor' },
    { id: 'id.task_manager', label: 'Task Manager', winIcon: 'cpu', sepBefore: true },
    { id: 'id.lock_the_taskbar', label: 'Lock the taskbar', winIcon: 'lock', sepBefore: true },
    { id: 'id.taskbar_settings', label: 'Taskbar settings', winIcon: 'settings' },
  ],

  start: [
    { id: 'id.control_panel', label: 'Control Panel', winIcon: 'customize' },
    { id: 'id.device_manager', label: 'Device Manager', winIcon: 'cpu' },
    { id: 'id.power_options', label: 'Power Options', winIcon: 'power' },
    { id: 'id.settings', label: 'Settings', winIcon: 'settings', sepBefore: true },
    { id: 'id.file_explorer', label: 'File Explorer', winIcon: 'open' },
    { id: 'id.open_windows_powershell', label: 'Terminal (PowerShell)', winIcon: 'terminal' },
    { id: 'id.task_manager', label: 'Task Manager', winIcon: 'cpu' },
    { id: 'id.search', label: 'Search', winIcon: 'search', sepBefore: true },
    { id: 'id.run', label: 'Run', winIcon: 'openWith' },
    { id: 'id.desktop', label: 'Desktop', winIcon: 'monitor', sepBefore: true },
  ],

  titlebar: [
    { id: 'id.restore', label: 'Restore', winIcon: 'restore' },
    { id: 'sys.move', label: 'Move', winIcon: 'move' },
    { id: 'sys.size', label: 'Size', winIcon: 'layout' },
    { id: 'sys.minimize', label: 'Minimize', winIcon: 'minimize' },
    { id: 'sys.maximize', label: 'Maximize', winIcon: 'maximize' },
    { id: 'sys.close', label: 'Close', keys: 'Alt+F4', winIcon: 'close', sepBefore: true },
  ],

  edit: [
    { id: 'id.undo', label: 'Undo', keys: 'Ctrl+Z', winIcon: 'undo' },
    { id: 'id.redo', label: 'Redo', keys: 'Ctrl+Y', winIcon: 'redo' },
    { id: 'id.cut', label: 'Cut', keys: 'Ctrl+X', winIcon: 'cut', sepBefore: true },
    { id: 'id.copy', label: 'Copy', keys: 'Ctrl+C', winIcon: 'copy' },
    { id: 'id.paste', label: 'Paste', keys: 'Ctrl+V', winIcon: 'paste' },
    { id: 'id.delete', label: 'Delete', keys: 'Del', winIcon: 'delete' },
    { id: 'id.select_all', label: 'Select All', keys: 'Ctrl+A', winIcon: 'selectAll', sepBefore: true },
    { id: 'id.insert_unicode_control_character', label: 'Insert Unicode control character', submenu: true, children: ['LRM', 'RLM', 'ZWJ'], winIcon: 'type', sepBefore: true },
    { id: 'id.reconversion', label: 'Reconversion', winIcon: 'refresh' },
  ],
};

export interface Win11CompactMenuDef {
  toolbar: Array<{ id: string; label: string; icon: 'cut' | 'copy' | 'paste' | 'rename' | 'share' | 'delete' }>;
  items: Array<{ id: string; label: string; icon: WinIconKey; submenu?: boolean; sepBefore?: boolean }>;
  supportsShowMore: boolean;
}

const COMPACT_FILE_TOOLBAR: Win11CompactMenuDef['toolbar'] = [
  { id: 'cut', label: 'Cut', icon: 'cut' },
  { id: 'copy', label: 'Copy', icon: 'copy' },
  { id: 'rename', label: 'Rename', icon: 'rename' },
  { id: 'share', label: 'Share', icon: 'share' },
  { id: 'delete', label: 'Delete', icon: 'delete' },
];

const COMPACT_BG_TOOLBAR: Win11CompactMenuDef['toolbar'] = [
  { id: 'paste', label: 'Paste', icon: 'paste' },
];

/**
 * Windows 11 compact XAML menu simulation (shown before clicking "Show more options"
 * when Win11 Full Menu override is Off). Read-only except CLSID-blocked extensions.
 */
export function getWin11CompactMenu(contextType: string): Win11CompactMenuDef {
  const ctx = normalizeFsoType(contextType);
  if (ctx === 'back.desktop' || ctx === 'back') {
    return {
      toolbar: COMPACT_BG_TOOLBAR,
      supportsShowMore: true,
      items: [
        { id: 'id.view', label: 'View', icon: 'view', submenu: true },
        { id: 'id.sort_by', label: 'Sort by', icon: 'sort', submenu: true },
        { id: 'id.refresh', label: 'Refresh', icon: 'refresh' },
        { id: 'id.new', label: 'New', icon: 'newItem', submenu: true, sepBefore: true },
        { id: 'id.display_settings', label: 'Display settings', icon: 'monitor', sepBefore: true },
        { id: 'id.personalize', label: 'Personalize', icon: 'wallpaper' },
        { id: 'id.open_windows_powershell', label: 'Open in Terminal', icon: 'terminal', sepBefore: true },
      ],
    };
  }
  if (ctx === 'back.dir' || ctx.startsWith('back.')) {
    return {
      toolbar: COMPACT_BG_TOOLBAR,
      supportsShowMore: true,
      items: [
        { id: 'id.view', label: 'View', icon: 'view', submenu: true },
        { id: 'id.sort_by', label: 'Sort by', icon: 'sort', submenu: true },
        { id: 'id.group_by', label: 'Group by', icon: 'groupBy', submenu: true },
        { id: 'id.refresh', label: 'Refresh', icon: 'refresh' },
        { id: 'id.new', label: 'New', icon: 'newItem', submenu: true, sepBefore: true },
        { id: 'id.open_windows_powershell', label: 'Open in Terminal', icon: 'terminal', sepBefore: true },
        { id: 'id.properties', label: 'Properties', icon: 'properties', sepBefore: true },
      ],
    };
  }
  if (ctx === 'dir') {
    return {
      toolbar: COMPACT_FILE_TOOLBAR,
      supportsShowMore: true,
      items: [
        { id: 'id.open_in_new_tab', label: 'Open in new tab', icon: 'openNewWindow' },
        { id: 'id.pin_to_quick_access', label: 'Pin to Quick access', icon: 'pin' },
        { id: 'id.open_windows_powershell', label: 'Open in Terminal', icon: 'terminal', sepBefore: true },
        { id: 'id.copy_as_path', label: 'Copy as path', icon: 'copyPath', sepBefore: true },
        { id: 'id.properties', label: 'Properties', icon: 'properties', sepBefore: true },
      ],
    };
  }
  if (ctx === 'drive' || ctx === 'fixed' || ctx === 'usb' || ctx === 'vhd' || ctx === 'dvd' || ctx === 'removable' || ctx === 'remote') {
    return {
      toolbar: [{ id: 'copy', label: 'Copy', icon: 'copy' }],
      supportsShowMore: true,
      items: [
        { id: 'id.open', label: 'Open', icon: 'open' },
        { id: 'id.open_in_new_tab', label: 'Open in new tab', icon: 'openNewWindow' },
        { id: 'id.pin_to_quick_access', label: 'Pin to Quick access', icon: 'pin' },
        { id: 'id.open_windows_powershell', label: 'Open in Terminal', icon: 'terminal', sepBefore: true },
        { id: 'id.properties', label: 'Properties', icon: 'properties', sepBefore: true },
      ],
    };
  }
  if (ctx === 'taskbar' || ctx === 'start' || ctx === 'titlebar' || ctx === 'edit') {
    return {
      toolbar: [],
      supportsShowMore: false,
      items: [],
    };
  }
  return {
    toolbar: COMPACT_FILE_TOOLBAR,
    supportsShowMore: true,
    items: [
      { id: 'id.open', label: 'Open', icon: 'open' },
      { id: 'id.open_with', label: 'Open with', icon: 'openWith', submenu: true },
      { id: 'id.copy_as_path', label: 'Copy as path', icon: 'copyPath', sepBefore: true },
      { id: 'id.properties', label: 'Properties', icon: 'properties', sepBefore: true },
    ],
  };
}
