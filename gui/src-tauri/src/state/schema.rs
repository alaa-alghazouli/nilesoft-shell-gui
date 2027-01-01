use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub const CURRENT_SCHEMA_VERSION: u32 = 1;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct UpdateSettings {
    pub auto_check: bool,
    /// "stable" | "beta"
    pub channel: String,
    #[serde(default)]
    pub last_checked_at: Option<String>,
    #[serde(default)]
    pub skipped_version: Option<String>,
}

impl Default for UpdateSettings {
    fn default() -> Self {
        Self {
            auto_check: true,
            channel: "stable".to_string(),
            last_checked_at: None,
            skipped_version: None,
        }
    }
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct GuiConfig {
    pub schema_version: u32,
    pub active_profile: String,
    pub developer_mode: bool,
    pub onboarding_completed: bool,
    #[serde(default = "default_true")]
    pub auto_restart_explorer: bool,
    #[serde(default)]
    pub shell_install_dir: Option<String>,
    #[serde(default)]
    pub updates: UpdateSettings,
    pub language: LanguageConfig,
    pub settings: GlobalSettings,
    pub theme: ThemeConfig,
    #[serde(default)]
    pub variables: Vec<VariableDef>,
    #[serde(default)]
    pub assets: Vec<AssetDef>,
    #[serde(default)]
    pub cleanup_rules: Vec<CleanupRule>,
    #[serde(default)]
    pub menus: Vec<MenuTreeNode>,
    #[serde(default)]
    pub external_modules: Vec<ExternalModule>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LanguageConfig {
    /// "auto" or specific lang code (e.g. "en", "ar", "de-DE", "es-ES")
    pub mode: String,
    #[serde(default)]
    pub overrides: BTreeMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct GlobalSettings {
    /// 0 = normal, 1 = high
    pub priority: u8,
    /// 0..=4000 ms
    pub show_delay: u32,
    pub exclude: ExcludeSettings,
    pub modify: ModifySettings,
    pub new_items: NewItemsSettings,
    pub tip: TipSettings,
    pub screenshot: ScreenshotSettings,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ExcludeSettings {
    pub explorer_only: bool,
    #[serde(default)]
    pub windows: Vec<String>,
    #[serde(default)]
    pub processes: Vec<String>,
    #[serde(default)]
    pub custom_where: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ModifySettings {
    pub enabled: bool,
    /// 0 = disable, 1 = enable, 2 = auto re-image
    pub image: u8,
    pub title: bool,
    pub visibility: bool,
    pub parent: bool,
    pub position: bool,
    pub separator: bool,
    pub auto: bool,
    pub remove: ModifyRemoveSettings,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ModifyRemoveSettings {
    pub duplicate: bool,
    pub disabled: bool,
    pub separator: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct NewItemsSettings {
    pub enabled: bool,
    pub image: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TipColors {
    #[serde(default)]
    pub default: Option<[String; 2]>,
    #[serde(default)]
    pub primary: Option<[String; 2]>,
    #[serde(default)]
    pub info: Option<[String; 2]>,
    #[serde(default)]
    pub success: Option<[String; 2]>,
    #[serde(default)]
    pub warning: Option<[String; 2]>,
    #[serde(default)]
    pub danger: Option<[String; 2]>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TipSettings {
    pub enabled: bool,
    pub width: u32,
    pub opacity: u8,
    pub radius: u8,
    pub time: f32,
    /// [left, top, right, bottom]
    pub padding: [i32; 4],
    #[serde(default)]
    pub border: Option<String>,
    pub colors: TipColors,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ScreenshotSettings {
    pub enabled: bool,
    pub directory: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(untagged)]
pub enum AutoOrBool {
    Auto(String), // "auto"
    Bool(bool),
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(untagged)]
pub enum AutoOrU32 {
    Auto(String), // "auto"
    Num(u32),
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct GradientStop {
    pub offset: f32,
    pub color: String,
    pub opacity: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct GradientConfig {
    pub enabled: bool,
    /// "linear" | "radial"
    pub mode: String,
    /// Linear: [x1, x2, y1, y2]
    pub linear: [f32; 4],
    /// Radial: [cx, cy, r, fx, fy]
    pub radial: [f32; 5],
    #[serde(default)]
    pub stops: Vec<GradientStop>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BackgroundConfig {
    pub color: String,
    pub opacity: AutoOrU32,
    pub effect: AutoOrU32,
    #[serde(default)]
    pub tint_color: Option<String>,
    #[serde(default)]
    pub image: Option<String>,
    #[serde(default)]
    pub gradient: Option<GradientConfig>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct StateColorMatrix {
    #[serde(default)]
    pub normal: Option<String>,
    #[serde(default)]
    pub normal_disabled: Option<String>,
    #[serde(default)]
    pub select: Option<String>,
    #[serde(default)]
    pub select_disabled: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct ItemTextMatrix {
    #[serde(default)]
    pub normal: Option<String>,
    #[serde(default)]
    pub normal_disabled: Option<String>,
    #[serde(default)]
    pub select: Option<String>,
    #[serde(default)]
    pub select_disabled: Option<String>,
    #[serde(default)]
    pub align: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ItemThemeConfig {
    #[serde(default)]
    pub opacity: Option<u8>,
    #[serde(default)]
    pub radius: Option<u8>,
    /// "auto" | "0" | "1" | "2"
    #[serde(default)]
    pub prefix: Option<String>,
    #[serde(default)]
    pub text: ItemTextMatrix,
    #[serde(default)]
    pub back: StateColorMatrix,
    #[serde(default)]
    pub border: StateColorMatrix,
    #[serde(default)]
    pub padding: Option<[i32; 4]>,
    #[serde(default)]
    pub margin: Option<[i32; 4]>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BorderThemeConfig {
    pub enabled: bool,
    pub size: u32,
    #[serde(default)]
    pub color: Option<String>,
    #[serde(default)]
    pub opacity: Option<u8>,
    #[serde(default)]
    pub radius: Option<u8>,
    #[serde(default)]
    pub padding: Option<[i32; 4]>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ShadowThemeConfig {
    pub enabled: bool,
    pub size: u32,
    #[serde(default)]
    pub color: Option<String>,
    #[serde(default)]
    pub opacity: Option<u8>,
    #[serde(default)]
    pub offset: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct FontThemeConfig {
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub size: Option<u32>,
    #[serde(default)]
    pub weight: Option<u8>,
    #[serde(default)]
    pub italic: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SeparatorThemeConfig {
    #[serde(default)]
    pub size: Option<u32>,
    #[serde(default)]
    pub color: Option<String>,
    #[serde(default)]
    pub opacity: Option<u8>,
    #[serde(default)]
    pub margin: Option<[i32; 4]>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct SymbolThemeConfig {
    #[serde(default)]
    pub normal: Option<String>,
    #[serde(default)]
    pub normal_disabled: Option<String>,
    #[serde(default)]
    pub select: Option<String>,
    #[serde(default)]
    pub select_disabled: Option<String>,
    #[serde(default)]
    pub chevron: Option<StateColorMatrix>,
    #[serde(default)]
    pub checkmark: Option<StateColorMatrix>,
    #[serde(default)]
    pub bullet: Option<StateColorMatrix>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ImageThemeConfig {
    pub enabled: bool,
    #[serde(default)]
    pub colors: Vec<String>,
    #[serde(default)]
    pub gap: Option<i32>,
    #[serde(default)]
    pub size: Option<u32>,
    #[serde(default)]
    pub glyph: Option<String>,
    pub scale: bool,
    /// 0 = check only, 1 = image only, 2 = both
    pub align: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LayoutThemeConfig {
    #[serde(default)]
    pub width: Option<u32>,
    pub rtl: bool,
    pub popup_align: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ThemeConfig {
    pub preset_id: String,
    pub name: String,
    pub dark: AutoOrBool,
    pub view: String,
    pub background: BackgroundConfig,
    pub item: ItemThemeConfig,
    pub border: BorderThemeConfig,
    pub shadow: ShadowThemeConfig,
    pub font: FontThemeConfig,
    pub separator: SeparatorThemeConfig,
    pub symbol: SymbolThemeConfig,
    pub image: ImageThemeConfig,
    pub layout: LayoutThemeConfig,
    #[serde(default)]
    pub tip_override: Option<TipSettings>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct VariableDef {
    pub id: String,
    pub name: String,
    pub expression: String,
    #[serde(default)]
    pub comment: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AssetDef {
    pub id: String,
    pub alias: String,
    /// "svg" | "glyph" | "file" | "res" | "expr"
    pub kind: String,
    pub value: String,
    #[serde(default)]
    pub color: Option<String>,
    #[serde(default)]
    pub index: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct IconRef {
    /// "none" | "inherit" | "cmd" | "builtin" | "glyph" | "file" | "res" | "alias" | "expr"
    pub kind: String,
    pub value: String,
    #[serde(default)]
    pub color: Option<String>,
    #[serde(default)]
    pub index: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum FindMatchMode {
    Contains,
    WholeWord,
    StartsWith,
    EndsWith,
    NotContains,
    NotContainsWord,
    NotEndsWith,
    NotStartsWith,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CleanupRule {
    pub id: String,
    pub enabled: bool,
    pub label: String,
    #[serde(default)]
    pub curated: bool,
    /// Target matching
    #[serde(default)]
    pub target_ids: Vec<String>,
    #[serde(default)]
    pub find_text: Option<String>,
    #[serde(default)]
    pub find_mode: Option<FindMatchMode>,
    #[serde(default)]
    pub in_menu: Option<String>,
    #[serde(default)]
    pub clsid: Option<String>,
    #[serde(default)]
    pub types: Vec<String>,
    #[serde(default)]
    pub exclude_types: Vec<String>,
    #[serde(default)]
    pub mode: Option<String>,
    #[serde(default)]
    pub custom_where: Option<String>,
    /// Actions
    /// "keep" | "remove" | "hidden" | "disable" | "normal" | "static" | "label"
    pub visibility: String,
    #[serde(default)]
    pub rename: Option<String>,
    #[serde(default)]
    pub move_to: Option<String>,
    #[serde(default)]
    pub position: Option<String>,
    /// "none" | "top" | "bottom" | "both"
    #[serde(default)]
    pub separator: Option<String>,
    #[serde(default)]
    pub image: Option<IconRef>,
    #[serde(default)]
    pub image_select: Option<IconRef>,
    #[serde(default)]
    pub expanded: Option<bool>,
    #[serde(default)]
    pub keys: Option<String>,
    #[serde(default)]
    pub tip: Option<String>,
    #[serde(default)]
    pub col: Option<u32>,
    #[serde(default)]
    pub checked: Option<u8>,
    #[serde(default)]
    pub invoke: Option<u8>,
    #[serde(default)]
    pub is_default: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct TipValue {
    pub text: String,
    /// "default" | "primary" | "info" | "success" | "warning" | "danger"
    #[serde(default)]
    pub style: Option<String>,
    #[serde(default)]
    pub time: Option<f32>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct ConditionConfig {
    /// "none" | "single" | "multi_unique" | "multi_single" | "multiple"
    #[serde(default)]
    pub mode: Option<String>,
    #[serde(default)]
    pub types: Vec<String>,
    #[serde(default)]
    pub exclude_types: Vec<String>,
    #[serde(default)]
    pub extensions: Vec<String>,
    #[serde(default)]
    pub exclude_extensions: Vec<String>,
    #[serde(default)]
    pub hold_shift: bool,
    #[serde(default)]
    pub hold_ctrl: bool,
    #[serde(default)]
    pub hold_alt: bool,
    #[serde(default)]
    pub desktop_only: bool,
    #[serde(default)]
    pub explorer_only: bool,
    #[serde(default)]
    pub path_exists: Option<String>,
    #[serde(default)]
    pub package_exists: Option<String>,
    #[serde(default)]
    pub custom_where: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MultiCommandStep {
    pub cmd_type: String,
    pub cmd: String,
    #[serde(default)]
    pub args: Option<String>,
    #[serde(default)]
    pub dir: Option<String>,
    #[serde(default)]
    pub admin: bool,
    #[serde(default)]
    pub wait: bool,
    #[serde(default)]
    pub window: Option<String>,
    #[serde(default)]
    pub verb: Option<String>,
    #[serde(default)]
    pub invoke: Option<u8>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum MenuTreeNode {
    Menu(MenuNodeData),
    Item(ItemNodeData),
    Separator(SeparatorNodeData),
    Loop(LoopNodeData),
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MenuNodeData {
    pub id: String,
    pub enabled: bool,
    pub title: String,
    #[serde(default)]
    pub title_expr: Option<String>,
    #[serde(default)]
    pub image: Option<IconRef>,
    #[serde(default)]
    pub image_select: Option<IconRef>,
    #[serde(default)]
    pub keys: Option<String>,
    #[serde(default)]
    pub tip: Option<TipValue>,
    #[serde(default)]
    pub vis: Option<String>,
    #[serde(default)]
    pub sep: Option<String>,
    #[serde(default)]
    pub pos: Option<String>,
    #[serde(default)]
    pub parent: Option<String>,
    #[serde(default)]
    pub col: Option<u32>,
    #[serde(default)]
    pub expanded: bool,
    #[serde(default)]
    pub checked: Option<u8>,
    #[serde(default)]
    pub is_default: bool,
    #[serde(default)]
    pub conditions: ConditionConfig,
    #[serde(default)]
    pub starter_pack: Option<String>,
    #[serde(default)]
    pub children: Vec<MenuTreeNode>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ItemNodeData {
    pub id: String,
    pub enabled: bool,
    pub title: String,
    #[serde(default)]
    pub title_expr: Option<String>,
    #[serde(default)]
    pub image: Option<IconRef>,
    #[serde(default)]
    pub image_select: Option<IconRef>,
    #[serde(default)]
    pub keys: Option<String>,
    #[serde(default)]
    pub tip: Option<TipValue>,
    #[serde(default)]
    pub vis: Option<String>,
    #[serde(default)]
    pub sep: Option<String>,
    #[serde(default)]
    pub pos: Option<String>,
    #[serde(default)]
    pub parent: Option<String>,
    #[serde(default)]
    pub col: Option<u32>,
    #[serde(default)]
    pub row: Option<u32>,
    #[serde(default)]
    pub checked: Option<u8>,
    #[serde(default)]
    pub checked_expr: Option<String>,
    #[serde(default)]
    pub is_default: bool,
    #[serde(default)]
    pub conditions: ConditionConfig,
    /// Action configuration
    /// "cmd" | "cmd-line" | "cmd-prompt" | "cmd-explorer" | "cmd-shell" | "cmd-open" | "cmd-ps" | "cmd-pwsh" | "run" | "expr" | "multi"
    pub cmd_type: String,
    pub cmd: String,
    #[serde(default)]
    pub args: Option<String>,
    #[serde(default)]
    pub dir: Option<String>,
    #[serde(default)]
    pub invoke: Option<u8>,
    #[serde(default)]
    pub window: Option<String>,
    #[serde(default)]
    pub admin: bool,
    #[serde(default)]
    pub admin_expr: Option<String>,
    #[serde(default)]
    pub verb: Option<String>,
    #[serde(default)]
    pub wait: bool,
    #[serde(default)]
    pub multi_commands: Vec<MultiCommandStep>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SeparatorNodeData {
    pub id: String,
    pub enabled: bool,
    #[serde(default)]
    pub conditions: ConditionConfig,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LoopNodeData {
    pub id: String,
    pub enabled: bool,
    /// "for" | "foreach"
    pub loop_kind: String,
    pub header: String,
    #[serde(default)]
    pub comment: Option<String>,
    #[serde(default)]
    pub children: Vec<MenuTreeNode>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ExternalModule {
    pub id: String,
    pub name: String,
    /// Relative path inside Shell dir, e.g. "imports/custom/my-tools.nss"
    pub path: String,
    pub enabled: bool,
    /// "before_menus" | "after_menus" | "after_theme" | "settings"
    pub slot: String,
    #[serde(default)]
    pub condition: Option<String>,
    #[serde(default)]
    pub is_lang: bool,
    #[serde(default)]
    pub content: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CompiledOutput {
    pub files: BTreeMap<String, String>,
    pub warnings: Vec<String>,
}

impl Default for GuiConfig {
    fn default() -> Self {
        Self {
            schema_version: CURRENT_SCHEMA_VERSION,
            active_profile: "default".to_string(),
            developer_mode: false,
            onboarding_completed: false,
            auto_restart_explorer: true,
            shell_install_dir: None,
            updates: UpdateSettings::default(),
            language: LanguageConfig {
                mode: "auto".to_string(),
                overrides: BTreeMap::new(),
            },
            settings: GlobalSettings {
                priority: 0,
                show_delay: 200,
                exclude: ExcludeSettings {
                    explorer_only: true,
                    windows: vec![],
                    processes: vec![],
                    custom_where: None,
                },
                modify: ModifySettings {
                    enabled: false,
                    image: 0,
                    title: true,
                    visibility: true,
                    parent: true,
                    position: true,
                    separator: true,
                    auto: false,
                    remove: ModifyRemoveSettings {
                        duplicate: false,
                        disabled: false,
                        separator: false,
                    },
                },
                new_items: NewItemsSettings {
                    enabled: true,
                    image: true,
                },
                tip: TipSettings {
                    enabled: true,
                    width: 400,
                    opacity: 100,
                    radius: 1,
                    time: 1.5,
                    padding: [8, 4, 8, 4],
                    border: None,
                    colors: TipColors {
                        default: None,
                        primary: None,
                        info: None,
                        success: None,
                        warning: None,
                        danger: None,
                    },
                },
                screenshot: ScreenshotSettings {
                    enabled: false,
                    directory: String::new(),
                },
            },
            theme: ThemeConfig {
                preset_id: "win11-glass".to_string(),
                name: "modern".to_string(),
                dark: AutoOrBool::Auto("auto".to_string()),
                view: "auto".to_string(),
                background: BackgroundConfig {
                    color: "auto".to_string(),
                    opacity: AutoOrU32::Auto("auto".to_string()),
                    effect: AutoOrU32::Num(3),
                    tint_color: None,
                    image: None,
                    gradient: None,
                },
                item: ItemThemeConfig {
                    opacity: None,
                    radius: Some(1),
                    prefix: None,
                    text: ItemTextMatrix::default(),
                    back: StateColorMatrix::default(),
                    border: StateColorMatrix::default(),
                    padding: Some([10, 4, 10, 4]),
                    margin: Some([4, 0, 4, 0]),
                },
                border: BorderThemeConfig {
                    enabled: true,
                    size: 1,
                    color: None,
                    opacity: None,
                    radius: Some(2),
                    padding: Some([0, 4, 0, 4]),
                },
                shadow: ShadowThemeConfig {
                    enabled: true,
                    size: 4,
                    color: None,
                    opacity: None,
                    offset: Some(4),
                },
                font: FontThemeConfig {
                    name: Some("Segoe UI Variable Text".to_string()),
                    size: Some(13),
                    weight: None,
                    italic: Some(false),
                },
                separator: SeparatorThemeConfig {
                    size: Some(1),
                    color: None,
                    opacity: None,
                    margin: Some([8, 4, 8, 4]),
                },
                symbol: SymbolThemeConfig::default(),
                image: ImageThemeConfig {
                    enabled: true,
                    colors: vec![],
                    gap: Some(10),
                    size: Some(16),
                    glyph: None,
                    scale: true,
                    align: 2,
                },
                layout: LayoutThemeConfig {
                    width: None,
                    rtl: false,
                    popup_align: 0,
                },
                tip_override: None,
            },
            variables: vec![],
            assets: vec![],
            cleanup_rules: default_curated_cleanup_rules(),
            menus: vec![],
            external_modules: vec![],
        }
    }
}

fn curated_rule(
    id: &str,
    label: &str,
    target_ids: &[&str],
    types: &[&str],
    mode: Option<&str>,
    visibility: &str,
) -> CleanupRule {
    CleanupRule {
        id: id.to_string(),
        enabled: false,
        label: label.to_string(),
        curated: true,
        target_ids: target_ids.iter().map(|s| (*s).to_string()).collect(),
        find_text: None,
        find_mode: None,
        in_menu: None,
        clsid: None,
        types: types.iter().map(|s| (*s).to_string()).collect(),
        exclude_types: vec![],
        mode: mode.map(str::to_string),
        custom_where: None,
        visibility: visibility.to_string(),
        rename: None,
        move_to: None,
        position: None,
        separator: None,
        image: None,
        image_select: None,
        expanded: None,
        keys: None,
        tip: None,
        col: None,
        checked: None,
        invoke: None,
        is_default: None,
    }
}

/// Default curated Windows cleanup rules (all disabled by default so fresh installs stay untouched).
pub fn default_curated_cleanup_rules() -> Vec<CleanupRule> {
    let mut rules = Vec::with_capacity(17);

    rules.push(curated_rule("curated-restore-prev", "Restore previous versions", &["id.restore_previous_versions"], &[], Some("multiple"), "remove"));
    rules.push(curated_rule("curated-cast", "Cast to Device", &["id.cast_to_device"], &[], Some("multiple"), "remove"));

    let mut send_to = curated_rule("curated-send-to", "Send to", &["id.send_to"], &[], Some("multiple"), "keep");
    send_to.move_to = Some("More options".into());
    send_to.position = Some("1".into());
    rules.push(send_to);

    for (id, label, ids) in [
        ("curated-share", "Share", &["id.share"][..]),
        ("curated-create-shortcut", "Create shortcut", &["id.create_shortcut"][..]),
        ("curated-desktop-bg", "Set as desktop background", &["id.set_as_desktop_background"][..]),
        ("curated-rotate", "Rotate left / right", &["id.rotate_left", "id.rotate_right"][..]),
        ("curated-network-drive", "Map / Disconnect network drive", &["id.map_network_drive", "id.disconnect_network_drive"][..]),
        ("curated-format-eject", "Format / Eject", &["id.format", "id.eject"][..]),
        ("curated-give-access", "Give access to", &["id.give_access_to"][..]),
        ("curated-include-library", "Include in library", &["id.include_in_library"][..]),
        ("curated-print", "Print", &["id.print"][..]),
    ] {
        let mut r = curated_rule(id, label, ids, &[], Some("multiple"), "keep");
        r.move_to = Some("More options".into());
        rules.push(r);
    }

    let mut copy_path = curated_rule("curated-copy-as-path", "Copy as path", &["id.copy_as_path"], &[], None, "keep");
    copy_path.move_to = Some("File manage".into());
    rules.push(copy_path);

    let mut customize = curated_rule("curated-customize-folder", "Customize this folder", &["id.customize_this_folder"], &["back.dir", "back.drive"], None, "keep");
    customize.move_to = Some("File manage".into());
    customize.separator = Some("top".into());
    rules.push(customize);

    let mut ps_here = curated_rule("curated-powershell-here", "Open PowerShell window here", &["id.open_powershell_window_here"], &[], None, "keep");
    ps_here.move_to = Some("Terminal".into());
    ps_here.position = Some("bottom".into());
    rules.push(ps_here);

    let mut recycle = curated_rule("curated-empty-recycle", "Empty Recycle Bin", &["id.empty_recycle_bin"], &["recyclebin"], None, "keep");
    recycle.custom_where = Some("window.is_desktop".into());
    recycle.position = Some("1".into());
    recycle.separator = Some("both".into());
    rules.push(recycle);

    let mut pin = curated_rule("curated-pin", "Pin / Unpin items", &[], &[], None, "keep");
    pin.find_text = Some("pin".into());
    pin.find_mode = Some(FindMatchMode::StartsWith);
    pin.move_to = Some("Pin/Unpin".into());
    pin.position = Some("top".into());
    rules.push(pin);

    rules
}
