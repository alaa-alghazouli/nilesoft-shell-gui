# Nilesoft Shell Studio — Complete Windows GUI Plan

> **Goal:** A lightweight, modern Windows desktop GUI for **Nilesoft Shell** (`moudey/Shell`) designed primarily for **non-developers** (zero `.nss` code required), while still covering **100% of Shell's features and developer options** through structured visual builders, templates, diagnostics, and opt-in raw/advanced controls.

---

## 1. Core Architectural Principle: One-Way Compilation

Editing arbitrary hand-written `.nss` scripts back and forth in a GUI is fragile because `.nss` is a full scripting language (`Lexer.cpp`, `Parser.cpp`, `FuncExpression.cpp`). Instead, the app uses a clean **one-way compiler**:

```text
User GUI Interactions
        │
        ▼
  config.json (single source of truth, versioned schema)
        │  undo/redo · profiles · import/export · safe defaults
        ▼
  Rust NSS Compiler (`nss-compiler`)
        │  deterministic · guaranteed valid syntax · zero typos
        ▼
  shell.nss + imports/*.nss (generated atomically)
        │
        ▼
  Nilesoft Shell (`shell.dll` + `shell.exe`)
```

### Non-Developer First, Full Power Available
* **Default mode ("Standard"):** Users never see `.nss` syntax. Everything is toggles, sliders, color pickers, dropdowns, drag-and-drop trees, searchable icon grids, and friendly "When to show" pills.
* **Developer Mode toggle (Settings → Developer Mode):** Unlocks advanced options **without** cluttering the normal UI—visual expression/rule builder for all 22 function namespaces, variables (`$var`), loops (`for`), custom CLSID/window/process rules, screenshot capture, log viewer, raw `.nss` preview/diff, custom script modules, and `shell.exe` CLI/registry diagnostics.
* **Safe Import / Coexistence:** On first launch, the app backs up the existing `shell.nss` and `imports/` to a timestamped snapshot. Users with hand-written `.nss` files can keep them untouched as imported "External Module" cards (enabled/disabled/reordered without destructively rewriting them).

---

## 2. Recommended Tech Stack

| Layer | Technology | Why |
| :--- | :--- | :--- |
| **Shell / Host** | **Tauri v2** (Windows WebView2) | Tiny portable installer (~10 MB vs ~100 MB Electron), fast startup, matches Shell's lightweight philosophy |
| **Backend Core** | **Rust** (`windows-rs`, `serde`, `serde_json`, `tokio`) | Safe deterministic `.nss` compiler, UAC elevation, registry inspection, `.exe`/`.dll` icon extraction, file watching |
| **Frontend UI** | **React (or Svelte) + TypeScript + Tailwind CSS** | Fast iteration for Windows 11 Fluent-inspired UI, drag-and-drop trees (`@dnd-kit`), color pickers, sliders, live preview |
| **Optional Dev View** | **CodeMirror 6** (lazy-loaded only in Developer Mode) | Lightweight syntax-highlighted read-only diff/preview & custom module editing |
| **Packaging** | **NSIS / MSI + Portable `.exe`** | Matches Shell's portable + installer distribution |

### Proposed Repository Layout
```text
Shell/
├── src/                        # Existing C++ shell.dll, shell.exe, shared, setup
├── gui/                        # New companion GUI workspace (does not break src/ builds)
│   ├── src-tauri/
│   │   ├── Cargo.toml
│   │   └── src/
│   │       ├── main.rs
│   │       ├── commands/       # Tauri IPC commands (apply, backup, shell_cli, icons, logs)
│   │       ├── state/          # config.json schema, migrations, undo/redo, profiles
│   │       ├── compiler/       # One-way JSON -> .nss code generator
│   │       ├── parser/         # Optional lightweight lexer/validator for dev raw modules
│   │       ├── win/            # UAC, RegistryConfig mirror, shell.exe runner, icon/font APIs
│   │       └── watcher/        # shell.log tailing & screenshot folder watcher
│   ├── src/
│   │   ├── pages/              # Dashboard, Menus, Cleanup, Theme, Icons, Settings, Developer
│   │   ├── components/         # LiveMenuPreview, RuleBuilder, ExpressionBuilder, IconPicker
│   │   ├── catalog/            # Generated JSON catalogs from docs/ & src/bin/imports/
│   │   └── state/              # UI store synced with Rust backend
│   └── package.json
└── GUI_PLAN.md                 # This document
```

> **Note:** Build the JSON catalogs (function namespaces, built-in `id.*` identifiers, `command.*` actions, `images.nss` SVG names, `lang/*.nss` keys, theme presets from `templates/`) via a small build script reading directly from `docs/`, `templates/`, and `src/bin/imports/` so the GUI stays aligned with upstream `moudey/Shell`.

---

## 3. Complete Feature Coverage Matrix

Every option below is mapped directly from `src/dll/src/Parser/Parser.cpp`, `src/dll/src/Parser/Properties.cpp`, `src/shared/FileSystemObjects.h`, `src/shared/RegistryConfig.h`, `src/exe/src/Main.cpp`, and `docs/`.

---

### 3.1 Dashboard & System Integration (Home)
Controls wrapping `shell.exe` (`src/exe/src/Main.cpp`) and `RegistryConfig` (`src/shared/RegistryConfig.h`):

* **Status cards:**
  * Registered status for all 3 COM handlers:
    * Context Menu (`CLS_ContextMenu`: `{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF1}`)
    * Icon Overlay (`CLS_IconOverlay`: `{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF2}`)
    * Folder Extensions (`CLS_FolderExtensions`: `{BAE3934B-8A6A-4BFB-81BD-3FC599A1BAF3}`)
  * Windows 11 modern context menu override status (`HKCR\CLSID\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\TreatAs`)
  * Installed `shell.dll` path, version, architecture (`x64` / `x86` / `ARM64`), and config directory
* **One-click actions (with UAC prompt helper):**
  * Register / Enable Shell (`-register` / `-enable`)
  * Unregister / Disable Shell (`-unregister` / `-disable`)
  * Toggle Classic Menu / Disable Win11 "Show more options" (`-treat`)
  * Force Folder Extensions (`-force`)
  * Restart Windows Explorer (`-restart`)
  * Run silent mode option (`-silent`)
  * Open Shell folder / Open config backup folder
* **Profiles & Safety:**
  * Switch named profiles (e.g., *Default*, *Minimal*, *Developer*, *Work*)
  * Automatic backup before every Apply + one-click **Restore Original** / **Rollback**
  * Export / Import `.nss-profile.json` (or bundle with custom `.ico`/`.png`/`.svg` assets)
* **First-Run Onboarding Wizard:**
  * Detects Shell install → backs up existing config → lets user pick starter look (Modern Dark / Light / Acrylic / Minimal) + starter menu packs (Terminal, File Manage, Go To, Taskbar, Develop) → Register & Restart Explorer.

---

### 3.2 Global Settings (`settings { ... }`)
Maps 1-to-1 to `Parser::parse_settings()`:

| Category | Setting | UI Control |
| :--- | :--- | :--- |
| **General** | `priority` | Segmented control (Normal / High) |
| | `showdelay` | Slider `0–4000 ms` with preset chips |
| **Exclusion** | `exclude.window` | Window class/name list + "Pick active window" helper (Dev) |
| | `exclude.process` | Process picker list (e.g., non-Explorer apps) |
| | `exclude.where` | Friendly preset toggle (*"Explorer only"*: `!process.is_explorer`) + expression builder (Dev) |
| **Modify Rules** | `modify.enabled` | Master toggle |
| | `modify.image` | Radio (`0` Disable / `1` Enable / `2` Auto re-image) |
| | `modify.title` | Toggle |
| | `modify.visibility` | Toggle |
| | `modify.parent` | Toggle |
| | `modify.position` | Toggle |
| | `modify.separator` | Toggle |
| | `modify.auto` | Toggle (auto set image & group) |
| | `modify.remove.duplicate` | Toggle |
| | `modify.remove.disabled` | Toggle |
| | `modify.remove.separator` | Toggle |
| **New Items** | `new.enabled` | Master toggle |
| | `new.image` | Toggle |
| **Tooltips** | `tip.enabled` | Master toggle |
| | `tip.width` | Slider `200–2000 px` |
| | `tip.opacity` | Slider `0–100%` |
| | `tip.radius` | Slider `0–3` |
| | `tip.time` | Number input (seconds) |
| | `tip.border` | Toggle / color picker |
| | `tip.padding` | 4-side box editor (`left`, `top`, `right`, `bottom`) |
| | `tip.default`, `primary`, `info`, `success`, `warning`, `danger` | Paired `[background, text]` color pickers with live tooltip preview |
| **Localization** | `import lang` | Language selector loading all 16 bundled `imports/lang/*.nss` files (`ar`, `de-DE`, `en`, `es-ES`, `it`, `ja`, `ko`, `no`, `pt-BR`, `ro`, `ru`, `sl`, `tr`, `ua`, `zh-CN`, `zh-TW`) + Auto-detect (`sys.lang`) + GUI string override table |
| **Screenshots (Dev)** | `screenshot.enabled` | Toggle |
| | `screenshot.directory` | Folder picker |

---

### 3.3 Theme & Appearance Studio (`theme { ... }`)
Maps 1-to-1 to `Parser::parse_theme()` with a **live interactive context menu preview** (showing normal, hovered, disabled, checked, bullet, submenu, separator, shortcut key, and tooltip states):

* **Preset Gallery:** Built-in presets from `templates/themes/` (`blue`, `gray`, `green`, `yellow`), `modern`, `classic`, `white`, `black`, `auto`, plus community-style presets (Acrylic Glass, High Contrast, Minimal).
* **Base:** `name`, `dark` (`true` / `false` / `auto`), `view` (`auto`, `compact`, `small`, `medium`, `large`, `wide`).
* **Background:**
  * `color`, `opacity` (`0–100`), `effect` (`0` disable / `1` transparent / `2` blur / `3` acrylic), `tintcolor`
  * `background.image` (file picker for background texture)
  * `gradient`: `enabled`, mode (`linear [x1, x2, y1, y2]` / `radial [cx, cy, r, fx, fy]`), visual multi-stop color editor (`stop = [[offset, color, opacity], ...]`)
* **Items (`theme.item`):**
  * `opacity`, `radius` (`0–3`), `prefix` (`auto` / `0` hide / `1` show / `2` ignore)
  * `text.align`
  * State color matrix (`normal`, `normal.disabled`, `select`, `select.disabled`) for **`text`**, **`back`**, and **`border`**
  * 4-side box editors for `padding` and `margin`
* **Outer Frame (`theme.border`):** `enabled`, `size` (`0–10`), `color`, `opacity`, `radius`, 4-side `padding`
* **Shadow (`theme.shadow`):** `enabled`, `size` (`0–30`), `color`, `opacity` (`0–100`), `offset` (`0–30`)
* **Typography (`theme.font`):** System font picker (`name`), `size` (`≥ 6`), `weight` (`1–9`), `italic`
* **Separator (`theme.separator`):** `size` (`0–40`), `color`, `opacity`, 4-side `margin`
* **Symbols (`theme.symbol`):** State color matrix for global `symbol`, plus overrides for **`chevron`**, **`checkmark`**, and **`bullet`**
* **Images (`theme.image`):** `enabled`, 3-color SVG palette (`color = [c1, c2, c3]`), `gap`, `size`, `glyph` font picker, `scale`, `align` / `display` (`0` check only / `1` image only / `2` both)
* **Layout (`theme.layout`):** `width`, `rtl` toggle (great for Arabic/Hebrew), `popup.align` (`-20` to `20`)
* **Theme Tip Overrides (`theme.tip.*`):** Optional override mirroring tooltip controls above.
* **Theme Export/Share:** Save/import standalone `.nss-theme.json` packs.

---

### 3.4 Menu & Item Builder (`new-items`: `menu`, `item`, `separator`)
Drag-and-drop visual tree for creating and organizing nested menus—completely replacing manual `.nss` editing.

* **Starter Module Toggles (mirrors `src/bin/imports/`):**
  * One-click enable/customize for `terminal.nss`, `file-manage.nss`, `goto.nss`, `taskbar.nss`, `develop.nss`.
* **Tree Operations:** Add/edit/duplicate/delete/drag-reorder `item`, `menu` (nested arbitrarily deep), and `separator`.
* **Friendly Action Templates (no scripting needed):**
  * Open App / Executable (file picker + friendly argument chips like *Selected file*, *Selected folder*, *All selected files*)
  * Open Folder / File / Special Folder (`user.*` paths)
  * Open Website / URI (`https://`, `ms-settings:`)
  * Open Terminal Here (`cmd-prompt`, `cmd-ps`, `cmd-pwsh`, Windows Terminal with auto `package.exists` check)
  * Copy to Clipboard (`@sel.path`, `@sel.name`, `@sel.dir`, quoted/multiline)
  * Built-in System Commands (`command.*`: restart explorer, toggle desktop, cascade/stack windows, minimize/restore all, etc.)
  * File Operations (show/hide extensions, attributes, take ownership, register/unregister server)
  * Multi-step Command List (Developer Mode: `commands` / `actions` array)
* **All Item/Menu Properties Covered:**
  * Display: `title`, `image`/`icon` (from Icon Picker), `keys` (shortcut hint label), `tip` (text + style: default/info/success/warning/danger + duration), `checked` (`0` none / `1` checkmark / `2` radio bullet), `default` (bold), `vis` (`normal`, `hidden`, `disable`, `static`, `label`), `sep` (`none`, `top`/`before`, `bottom`/`after`, `both`), `pos` (`auto`, `top`, `middle`, `bottom`, or exact integer), `parent`/`menu`
  * Layout: `column`/`col` (multi-column menus), `expanded` (flatten submenu into parent)
  * Execution: `cmd` (+ shorthands `cmd-line`, `cmd-prompt`, `cmd-explorer`, `cmd-shell`, `cmd-open`, `cmd-ps`, `cmd-pwsh`, `run`), `args`, `dir`, `invoke` (`0` single / `1` multiple), `window` (`show`, `hidden`, `visible`, `minimized`, `maximized`), `admin` (UAC shield), `verb` (`null`, `open`, `openas`, `runas`, `edit`, `explore`, `properties`, `print`, `find`), `wait`
* **Friendly "Where & When to Show" Picker:**
  * **Selection Mode (`mode`):** `none`, `single`, `multi_unique`, `multi_single`, `multiple`
  * **Object Types (`type`) — all 29 `FSO` values from `src/shared/FileSystemObjects.h`:**
    * Objects: `file`, `dir`/`directory`, `drive` (`fixed`, `usb`, `dvd`, `vhd`, `removable`, `remote`), `desktop`, `namespace`, `computer`, `recyclebin`, `taskbar`, `titlebar`, `edit`, `start`
    * Backgrounds: `back`, `back.directory`, `back.drive` (and all drive subtypes), `back.namespace`, `back.computer`, `back.recyclebin`
    * Include/exclude chips (`!` prefix)
  * **File Extension Filter (`find`):** Tag chips (e.g., `.png`, `.jpg`, `!.tmp`)
  * **Quick Modifiers:** *"Only when holding Shift / Ctrl / Alt"*, *"Only on Desktop"*, *"Only when Explorer"*, *"Only if app is installed (`path.exists` / `package.exists`)"*

---

### 3.5 Cleanup & Modify Existing Items (`modify { ... }`)
* **Curated Common Clutter Board:** One-click toggles (Keep / Hide / Move to submenu / Rename / Re-icon) for common Windows items using built-in `id.*` constants (`restore_previous_versions`, `cast_to_device`, `send_to`, `share`, `create_shortcut`, `set_as_desktop_background`, `rotate_left`, `rotate_right`, `map_network_drive`, `disconnect_network_drive`, `format`, `eject`, `give_access_to`, `include_in_library`, `print`, `copy_as_path`, `customize_this_folder`, `empty_recycle_bin`, `open_powershell_window_here`, pin/unpin, etc.).
* **Custom Modify Rule Builder:**
  * Target matching:
    * `find` with **visual match mode dropdown**: *Contains*, *Whole word*, *Starts with*, *Ends with*, *Does not contain*, *Does not contain word*, *Does not end with*, *Does not start with* (compiles to Shell's wildcard/quote/`!` syntax automatically)
    * `in` (target submenu name, e.g., `"New"`, `"Sort By"`)
    * `clsid` (Developer Mode)
    * `where` / `id` / `this.name` / `type` / `mode`
  * Actions:
    * Visibility (`vis.remove` / `vis.hidden` / `vis.disable` / `vis.normal` / `vis.static` / `vis.label`)
    * Rename (`title`)
    * Move into custom/existing submenu (`menu` / `parent`)
    * Reposition (`pos`) + add separator (`sep`)
    * Change or remove icon (`image`)
    * Expand submenu (`expanded`)
    * Override shortcut/tip/column/checked/default

---

### 3.6 Visual Icon, Glyph & SVG Asset Manager
* **4 unified tabs in the Icon Picker:**
  1. **Built-in SVGs** (`src/bin/imports/images.nss` — parsed into searchable thumbnails, dynamically recolored using `theme.image.color` `[c1, c2, c3]`)
  2. **Glyph Browser** (`src/shared/Resource/Shell.ttf`, Segoe MDL2 / Fluent Icons, with Unicode hex search & color picker → compiles to `image.glyph(...)`)
  3. **Custom Assets** (import `.ico`, `.png`, `.bmp`, `.svg` into managed `assets/` folder with live scaling preview)
  4. **Extract from App / DLL** (browse `.exe`/`.dll`, preview embedded icon indices, compiles to `icon` path + index or `image=cmd`)
* **Custom Named Icon Library (`@alias`):** Manage reusable `@name = ...` aliases and custom SVG templates (Developer Mode).

---

### 3.7 Developer Options (Hidden Behind "Developer Mode" Toggle)
Designed so **non-developers never see them**, while power users & developers get **complete parity with every feature in `moudey/Shell`**:

1. **Visual Expression & Condition Builder**
   * Block/pill builder supporting **all 22 function namespaces** from `docs/functions/`:
     * `app`, `appx` (`package`), `clipboard`, `color`, `command`, `id`, `image`, `ini`, `input`, `io`, `key`, `msg`, `path`, `process`, `reg`, `regex`, `sel`, `str`, `sys`, `this`, `user`, `window` (`wnd`)
   * Supports operators, string interpolation (`"@sel.path"`), arrays, `if/else` conditionals, and `@(...)` evaluated expressions.
   * Built-in parameter hints & live documentation pulled from `docs/functions/*.html`.
2. **Variables & Loops Manager**
   * Global & scoped variables (`$var = expr`) editor.
   * Visual `for` / `foreach` loop block builder (with `break`/`continue` and item template) for dynamically generating repeated menu entries.
3. **Custom Raw `.nss` Modules & Read-Only Generated Diff**
   * View the **exact generated `shell.nss` and `imports/*.nss`** side-by-side with diff before applying.
   * Create/attach unmanaged **Custom `.nss` Modules** (`import 'imports/custom/*.nss'`) using a lazy-loaded CodeMirror 6 editor with syntax highlighting & autocomplete—never overwritten by the visual compiler.
   * Toggle conditional imports (`import lang if(path.exists(...))`, ignore-on-fail imports).
4. **Live Diagnostics, Logs & Debugging**
   * Real-time viewer/tailer for **`shell.log`** (path computed via `Logger::GetPath()` next to `shell.dll`/`shell.exe`), with level filtering, search, clear, and export.
   * **Built-in Screenshot Debugger:** Toggle `settings.screenshot.enabled`, pick `screenshot.directory`, and browse captured menu renders inside the app.
   * **Context Menu Inspector / Item Discovery Helper:** Helper tool to list right-click items / CLSIDs / registry handlers (`HKCR\*\shellex\ContextMenuHandlers`, `HKCR\Directory\...`) and inspect active window class/process names to copy straight into `exclude.window`, `exclude.process`, `find`, or `clsid` rules.
   * **Shell Registry & COM Diagnostics:** Read-only view of all relevant keys (`CLS_ContextMenu`, `CLS_IconOverlay`, `CLS_FolderExtensions`, `HKLM_APPROVED`, `HKLM_DRIVE_FolderExtensions`, `HKLM_ICONOVERLAY`, `TreatAs`, `.nss` association) with health check & one-click repair.
   * **Syntax Validator (Phase 3):** Lightweight Rust lexer/parser mirroring `src/dll/src/Parser/Lexer.cpp` + `Parser.cpp` + `Verification.cpp` to validate custom raw modules and expressions before Apply (catching errors before right-clicking).
5. **Quick Developer Templates (from `src/bin/imports/develop.nss`)**
   * One-click presets for VS Code, .NET CLI (`run`/`watch`/`clean`/`build`/`publish`), Git, PE tools (`reshack`, `peview`), Node/Python/Rust toolchains, and Shift-gated tools.
6. **CLI Runner & Automation**
   * Copy/run exact `shell.exe` command lines (`-register`, `-unregister`, `-treat`, `-force`, `-silent`, `-restart`, `-cmd`), plus portable export and silent deployment config generator.
   * **Optional `shell.dll` IPC enhancement (stretch/fork track):** Add an optional `--validate` mode or named-pipe reload/diagnostic hook to `shell.dll` / `shell.exe` (note `src/exe/src/Main.cpp` already has a stubbed `-check` flag!).

---

## 4. `config.json` Schema Sketch

```jsonc
{
  "schemaVersion": 1,
  "activeProfile": "default",
  "developerMode": false,
  "language": {
    "mode": "auto",            // "auto" | specific lang code (e.g. "en", "ar", "de-DE")
    "overrides": {}            // key -> string overrides
  },
  "settings": {
    "priority": 1,
    "showDelay": 200,
    "exclude": { "explorerOnly": true, "windows": [], "processes": [], "customWhere": null },
    "modify": {
      "enabled": true, "image": 1, "title": true, "visibility": true,
      "parent": true, "position": true, "separator": true, "auto": true,
      "remove": { "duplicate": true, "disabled": false, "separator": false }
    },
    "newItems": { "enabled": true, "image": true },
    "tip": {
      "enabled": true, "width": 400, "opacity": 100, "radius": 1, "time": 1.5,
      "padding": [8, 4, 8, 4], "border": null,
      "colors": { "default": [], "primary": [], "info": [], "success": [], "warning": [], "danger": [] }
    },
    "screenshot": { "enabled": false, "directory": "" }
  },
  "theme": {
    "presetId": "modern-auto",
    "name": "modern", "dark": "auto", "view": "auto",
    "background": { "color": "auto", "opacity": "auto", "effect": "auto", "tintColor": null, "image": null, "gradient": null },
    "item": { /* opacity, radius, prefix, text/back/border state matrices, padding, margin */ },
    "border": { /* enabled, size, color, opacity, radius, padding */ },
    "shadow": { /* enabled, size, color, opacity, offset */ },
    "font": { /* name, size, weight, italic */ },
    "separator": { /* size, color, opacity, margin */ },
    "symbol": { /* normal/select/disabled + chevron, checkmark, bullet */ },
    "image": { "enabled": true, "colors": [], "gap": null, "size": null, "glyph": null, "scale": true, "align": 2 },
    "layout": { "width": null, "rtl": false, "popupAlign": 0 },
    "tipOverride": null
  },
  "variables": [],             // Developer Mode: [{ name, expression }]
  "assets": [],                // Managed custom icons/SVGs + @aliases
  "cleanupRules": [],          // Modify rules (curated toggles + custom rules)
  "menus": [],                 // Recursive tree of MenuNode | ItemNode | SeparatorNode | LoopNode
  "externalModules": []        // Untouched/custom .nss files imported at specified slot
}
```

### Generated Output Structure (inside Shell's directory)
```text
<Shell Install Dir>/
├── shell.nss                  # Generated entry point (original backed up to .backups/)
├── imports/
│   ├── gui/
│   │   ├── settings.nss       # Generated from settings
│   │   ├── theme.nss          # Generated from theme
│   │   ├── variables.nss      # Generated from variables (if any)
│   │   ├── assets.nss         # Generated custom @icon aliases (if any)
│   │   ├── modify.nss         # Generated from cleanupRules
│   │   └── menus.nss          # Generated from menus
│   ├── custom/                # User's raw developer .nss modules (never overwritten)
│   ├── images.nss             # Reused upstream SVG definitions
│   └── lang/*.nss             # Reused upstream localizations
└── .backups/                  # Timestamped automatic backups for one-click restore
```

---

## 5. Phased Implementation Roadmap

### Phase 0 — Foundation & Catalog Extraction (3–5 days)
- Scaffold `gui/` (Tauri v2 + Rust + React/TS + Tailwind).
- Build a generator script extracting catalogs from `docs/functions/*.html`, `docs/configuration/properties.html`, `src/bin/imports/images.nss`, `src/bin/imports/lang/*.nss`, `src/shared/FileSystemObjects.h`, and `templates/themes/`.
- Define versioned `config.json` schema in Rust (`serde`) and TypeScript.
- Write unit tests for deterministic `.nss` escaping (single/double quotes, backticks, `@` interpolation, colors, padding shorthand, `FSO` pipes).

### Phase 1 — Core Non-Developer MVP (2–3 weeks)
- **Windows backend:** `shell.exe` CLI wrapper (`-register`, `-unregister`, `-treat`, `-force`, `-silent`, `-restart`), UAC elevation helper, Registry status reader, automatic backup & restore.
- **Compiler v1:** Emit `shell.nss`, `imports/gui/settings.nss`, `imports/gui/theme.nss`, `imports/gui/modify.nss`, and `imports/gui/menus.nss`.
- **UI Pages:**
  - Home / Dashboard + First-run wizard
  - Settings (all `settings { ... }` options + language selector)
  - Theme Studio (presets + all `theme { ... }` controls + **live visual preview**)
  - Cleanup & Modify (curated Windows clutter toggles + custom match-mode rule builder)
  - Simple Menu Builder (add/edit/delete/reorder `menu`, `item`, `separator` with friendly action templates & all 29 `FSO` types)
  - Basic Icon Picker (built-in SVGs, `Shell.ttf` glyphs, local `.ico`/`.png`/`.svg`)

### Phase 2 — Polished No-Code Experience (2–3 weeks)
- Full drag-and-drop nested menu tree with multi-column (`col`) & `expanded` preview.
- Friendly **"When to show"** condition pills (`mode`, extensions, Shift/Ctrl/Alt, app installed).
- `.exe`/`.dll` embedded icon extractor via `windows-rs`.
- Live theme gradient editor, tooltip style preview, and RTL preview mode.
- Named Profiles + Import/Export shareable Theme & Menu Packs (with bundled assets).
- Starter module importers (`terminal`, `file-manage`, `goto`, `taskbar`, `develop` converted to editable GUI nodes).

### Phase 3 — Complete Developer Mode & Validation (2–4 weeks)
- Hidden-by-default **Developer Mode** toggle.
- Visual Expression Builder covering all **22 function namespaces** with inline doc tooltips.
- Variables (`$var`) and `for`/`foreach` loop node builder.
- Generated `.nss` live preview & before/after diff viewer before applying.
- Unmanaged **Custom `.nss` Modules** editor (lazy-loaded CodeMirror 6 + syntax highlighting + autocomplete).
- `shell.log` real-time viewer, `settings.screenshot` toggle & capture gallery, COM/Registry diagnostics & repair, Context Menu/Window/Process inspector helper, CLI command builder/runner.
- Optional lightweight Rust `.nss` lexer/parser (`gui/src-tauri/src/parser/`) mirroring `Lexer.cpp` + `Parser.cpp` for pre-apply syntax validation.

### Phase 4 — Optional Upstream/Fork Enhancements & Release (1–2 weeks)
- Optional fork enhancement: wire up `shell.exe -check` (currently stubbed in `src/exe/src/Main.cpp`) to validate a config path and return structured line/column errors as JSON.
- Automated build (GitHub Actions for Windows `x64` / `ARM64`), code signing notes, portable + installer builds, QA across Windows 10 & Windows 11 (Light/Dark, high DPI, RTL).

---

## 6. Key Risks & Mitigations

| Risk | Mitigation |
| :--- | :--- |
| **Breaking a user's existing `shell.nss`** | Always create a timestamped backup before first write; keep GUI output in `imports/gui/` and offer one-click Restore |
| **UAC / permission failures during register or `-treat`** | Detect elevation cleanly, elevate only the helper operation (`ShellExecuteW` `"runas"`), show human-readable errors |
| **Windows Defender / SmartScreen warnings** | Build via clean CI, avoid DLL injection from the GUI (reuse official `shell.dll` / `shell.exe`), document/sign releases |
| **Preview mismatch vs. actual Win32 menu** | Keep preview honest ("Approximate preview"), offer one-click **Apply + Reload hint (`Ctrl + Right-click`)**, and include the Screenshot Debugger in Developer Mode |
| **Catalog drift from upstream `moudey/Shell`** | Generate catalogs programmatically from `docs/`, `src/shared/FileSystemObjects.h`, and `src/bin/imports/` |
