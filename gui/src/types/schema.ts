export const CURRENT_SCHEMA_VERSION = 1;

export type AutoOrBool = 'auto' | boolean;
export type AutoOrNumber = 'auto' | number;

export interface GradientStop {
  offset: number;
  color: string;
  opacity: number;
}

export interface GradientConfig {
  enabled: boolean;
  mode: 'linear' | 'radial';
  linear: [number, number, number, number];
  radial: [number, number, number, number, number];
  stops: GradientStop[];
}

export interface BackgroundConfig {
  color: string;
  opacity: AutoOrNumber;
  effect: AutoOrNumber;
  tintColor: string | null;
  image: string | null;
  gradient: GradientConfig | null;
}

export interface StateColorMatrix {
  normal?: string | null;
  normalDisabled?: string | null;
  select?: string | null;
  selectDisabled?: string | null;
}

export interface ItemTextMatrix extends StateColorMatrix {
  align?: string | null;
}

export interface ItemThemeConfig {
  opacity?: number | null;
  radius?: number | null;
  prefix?: string | null;
  text: ItemTextMatrix;
  back: StateColorMatrix;
  border: StateColorMatrix;
  padding?: [number, number, number, number] | null;
  margin?: [number, number, number, number] | null;
}

export interface BorderThemeConfig {
  enabled: boolean;
  size: number;
  color?: string | null;
  opacity?: number | null;
  radius?: number | null;
  padding?: [number, number, number, number] | null;
}

export interface ShadowThemeConfig {
  enabled: boolean;
  size: number;
  color?: string | null;
  opacity?: number | null;
  offset?: number | null;
}

export interface FontThemeConfig {
  name?: string | null;
  size?: number | null;
  weight?: number | null;
  italic?: boolean | null;
}

export interface SeparatorThemeConfig {
  size?: number | null;
  color?: string | null;
  opacity?: number | null;
  margin?: [number, number, number, number] | null;
}

export interface SymbolThemeConfig {
  normal?: string | null;
  normalDisabled?: string | null;
  select?: string | null;
  selectDisabled?: string | null;
  chevron?: StateColorMatrix | null;
  checkmark?: StateColorMatrix | null;
  bullet?: StateColorMatrix | null;
}

export interface ImageThemeConfig {
  enabled: boolean;
  colors: string[];
  gap?: number | null;
  size?: number | null;
  glyph?: string | null;
  scale: boolean;
  align: number; // 0 = check only, 1 = image only, 2 = both
}

export interface LayoutThemeConfig {
  width?: number | null;
  rtl: boolean;
  popupAlign: number;
}

export interface TipColors {
  default?: [string, string] | null;
  primary?: [string, string] | null;
  info?: [string, string] | null;
  success?: [string, string] | null;
  warning?: [string, string] | null;
  danger?: [string, string] | null;
}

export interface TipSettings {
  enabled: boolean;
  width: number;
  opacity: number;
  radius: number;
  time: number;
  padding: [number, number, number, number];
  border?: string | null;
  colors: TipColors;
}

export interface ThemeConfig {
  presetId: string;
  name: string;
  dark: AutoOrBool;
  view: string;
  background: BackgroundConfig;
  item: ItemThemeConfig;
  border: BorderThemeConfig;
  shadow: ShadowThemeConfig;
  font: FontThemeConfig;
  separator: SeparatorThemeConfig;
  symbol: SymbolThemeConfig;
  image: ImageThemeConfig;
  layout: LayoutThemeConfig;
  tipOverride: TipSettings | null;
}

export interface ExcludeSettings {
  explorerOnly: boolean;
  windows: string[];
  processes: string[];
  customWhere: string | null;
}

export interface ModifyRemoveSettings {
  duplicate: boolean;
  disabled: boolean;
  separator: boolean;
}

export interface ModifySettings {
  enabled: boolean;
  image: number; // 0 | 1 | 2
  title: boolean;
  visibility: boolean;
  parent: boolean;
  position: boolean;
  separator: boolean;
  auto: boolean;
  remove: ModifyRemoveSettings;
}

export interface NewItemsSettings {
  enabled: boolean;
  image: boolean;
}

export interface ScreenshotSettings {
  enabled: boolean;
  directory: string;
}

export interface GlobalSettings {
  priority: number; // 0 | 1
  showDelay: number; // 0..4000
  exclude: ExcludeSettings;
  modify: ModifySettings;
  newItems: NewItemsSettings;
  tip: TipSettings;
  screenshot: ScreenshotSettings;
}

export interface LanguageConfig {
  mode: string; // "auto" or lang code
  overrides: Record<string, string>;
}

export interface VariableDef {
  id: string;
  name: string;
  expression: string;
  comment?: string | null;
}

export interface AssetDef {
  id: string;
  alias: string;
  kind: 'svg' | 'glyph' | 'file' | 'res' | 'expr';
  value: string;
  color?: string | null;
  index?: number | null;
}

export interface IconRef {
  kind: 'none' | 'inherit' | 'cmd' | 'builtin' | 'glyph' | 'file' | 'res' | 'alias' | 'expr';
  value: string;
  color?: string | null;
  index?: number | null;
}

export type FindMatchMode =
  | 'contains'
  | 'wholeWord'
  | 'startsWith'
  | 'endsWith'
  | 'notContains'
  | 'notContainsWord'
  | 'notEndsWith'
  | 'notStartsWith';

export interface CleanupRule {
  id: string;
  enabled: boolean;
  label: string;
  curated?: boolean;
  targetIds: string[];
  findText?: string | null;
  findMode?: FindMatchMode | null;
  inMenu?: string | null;
  clsid?: string | null;
  types: string[];
  excludeTypes?: string[];
  mode?: string | null;
  customWhere?: string | null;
  visibility: 'keep' | 'remove' | 'hidden' | 'disable' | 'normal' | 'static' | 'label';
  rename?: string | null;
  moveTo?: string | null;
  position?: string | null;
  separator?: string | null;
  image?: IconRef | null;
  imageSelect?: IconRef | null;
  expanded?: boolean | null;
  keys?: string | null;
  tip?: string | null;
  col?: number | null;
  checked?: number | null;
  invoke?: number | null;
  isDefault?: boolean | null;
}

export interface TipValue {
  text: string;
  style?: 'default' | 'primary' | 'info' | 'success' | 'warning' | 'danger' | null;
  time?: number | null;
}

export interface ConditionConfig {
  mode?: string | null;
  types: string[];
  excludeTypes: string[];
  extensions: string[];
  excludeExtensions: string[];
  holdShift: boolean;
  holdCtrl: boolean;
  holdAlt: boolean;
  desktopOnly: boolean;
  explorerOnly: boolean;
  pathExists?: string | null;
  packageExists?: string | null;
  customWhere?: string | null;
}

export interface MultiCommandStep {
  cmdType: string;
  cmd: string;
  args?: string | null;
  dir?: string | null;
  admin: boolean;
  wait: boolean;
  window?: string | null;
  verb?: string | null;
  invoke?: number | null;
}

export interface MenuNodeData {
  kind: 'menu';
  id: string;
  enabled: boolean;
  title: string;
  titleExpr?: string | null;
  image?: IconRef | null;
  imageSelect?: IconRef | null;
  keys?: string | null;
  tip?: TipValue | null;
  vis?: string | null;
  sep?: string | null;
  pos?: string | null;
  parent?: string | null;
  col?: number | null;
  expanded: boolean;
  checked?: number | null;
  isDefault: boolean;
  conditions: ConditionConfig;
  starterPack?: string | null;
  children: MenuTreeNode[];
}

export interface ItemNodeData {
  kind: 'item';
  id: string;
  enabled: boolean;
  title: string;
  titleExpr?: string | null;
  image?: IconRef | null;
  imageSelect?: IconRef | null;
  keys?: string | null;
  tip?: TipValue | null;
  vis?: string | null;
  sep?: string | null;
  pos?: string | null;
  parent?: string | null;
  col?: number | null;
  row?: number | null;
  checked?: number | null;
  checkedExpr?: string | null;
  isDefault: boolean;
  conditions: ConditionConfig;
  cmdType: string;
  cmd: string;
  args?: string | null;
  dir?: string | null;
  invoke?: number | null;
  window?: string | null;
  admin: boolean;
  adminExpr?: string | null;
  verb?: string | null;
  wait: boolean;
  multiCommands: MultiCommandStep[];
}

export interface SeparatorNodeData {
  kind: 'separator';
  id: string;
  enabled: boolean;
  conditions: ConditionConfig;
}

export interface LoopNodeData {
  kind: 'loop';
  id: string;
  enabled: boolean;
  loopKind: 'for' | 'foreach';
  header: string;
  comment?: string | null;
  children: MenuTreeNode[];
}

export type MenuTreeNode = MenuNodeData | ItemNodeData | SeparatorNodeData | LoopNodeData;

export interface ExternalModule {
  id: string;
  name: string;
  path: string;
  enabled: boolean;
  slot: 'settings' | 'after_theme' | 'before_menus' | 'after_menus';
  condition?: string | null;
  isLang?: boolean;
  content?: string | null;
}

export interface UpdateSettings {
  autoCheck: boolean;
  channel: 'stable' | 'beta';
  lastCheckedAt?: string | null;
  skippedVersion?: string | null;
  installedBuild?: string | null;
}

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string;
  releaseName: string;
  tagName: string;
  isPrerelease: boolean;
  updateAvailable: boolean;
  publishedAt?: string | null;
  releaseNotes: string;
  releaseUrl: string;
  assetName?: string | null;
  assetUrl?: string | null;
  assetSize?: number | null;
  expectedSha256?: string | null;
  channel: 'stable' | 'beta';
  checkedAt: string;
}

export interface UpdateProgressEvent {
  stage: 'downloading' | 'verifying' | 'installing' | 'error';
  downloadedBytes: number;
  totalBytes?: number | null;
  percent?: number | null;
  speedBps: number;
  message: string;
}

export interface GuiConfig {
  schemaVersion: number;
  activeProfile: string;
  developerMode: boolean;
  onboardingCompleted: boolean;
  autoRestartExplorer?: boolean;
  shellInstallDir?: string | null;
  updates?: UpdateSettings;
  language: LanguageConfig;
  settings: GlobalSettings;
  theme: ThemeConfig;
  variables: VariableDef[];
  assets: AssetDef[];
  cleanupRules: CleanupRule[];
  menus: MenuTreeNode[];
  externalModules: ExternalModule[];
}

export interface CompiledOutput {
  files: Record<string, string>;
  warnings: string[];
}

export interface Diagnostic {
  severity: 'error' | 'warning';
  line: number;
  column: number;
  code: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  diagnostics: Diagnostic[];
}

export interface ComStatus {
  contextMenu: boolean;
  iconOverlay: boolean;
  folderExtensions: boolean;
  win11ClassicOverride: boolean;
  nssAssociation: boolean;
}

export interface SystemStatus {
  platform: string;
  isWindows: boolean;
  isElevated: boolean;
  shellDir: string | null;
  shellDllPath: string | null;
  shellExePath: string | null;
  shellDllExists: boolean;
  shellVersion: string | null;
  arch: string;
  com: ComStatus;
  previewMode?: boolean;
}

export interface BackupEntry {
  id: string;
  timestamp: string;
  label: string;
  fileCount: number;
  path: string;
}

export interface ProfileEntry {
  id: string;
  name: string;
  active: boolean;
  updatedAt: string;
}

export interface ApplyResult {
  backupId: string;
  writtenFiles: string[];
  warnings: string[];
}

export interface RegistryDiagItem {
  hive: string;
  keyPath: string;
  valueName?: string | null;
  label: string;
  status: 'ok' | 'optional' | 'missing' | 'unavailable';
  detail: string;
  optional?: boolean;
}

export interface CliResult {
  commandLine: string;
  exitCode: number | null;
  success: boolean;
  stdout: string;
  stderr: string;
}

export interface LogEntry {
  lineNumber: number;
  level: 'info' | 'warning' | 'error' | 'debug';
  raw: string;
}

export interface ScreenshotEntry {
  name: string;
  path: string;
  sizeBytes: number;
  dataUrl?: string | null;
}

export interface ExtractedIcon {
  index: number;
  dataUrl: string;
}

export interface ActiveWindowInfo {
  title: string;
  className: string;
  processName: string;
  pid: number;
}

export interface DiscoveredMenuItem {
  id: string;
  label: string;
  source: 'verb' | 'handler';
  contexts: string[];
  clsid?: string | null;
  command?: string | null;
  scope: string;
  extended: boolean;
  appName?: string | null;
}

export type PageId = 'dashboard' | 'menus' | 'cleanup' | 'theme' | 'icons' | 'settings' | 'developer';
