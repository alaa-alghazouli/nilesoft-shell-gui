# Changelog

All notable changes to **Nilesoft Shell GUI** are documented in this file.

## [0.2.10] - 2027-01-02

### Fixed
- **Menu top/right white line & border artifacts (`shell.dll`):**
  - Forwarded the stripped `wParam` in `MN_SIZEWINDOW` via `::DefSubclassProc` so `MNSW_DRAWFRAME` is actually removed instead of re-sent (`ContextMenu.cpp`).
  - Disabled native DWM non-client rendering/borders on `#32768` popup menus and the backdrop window (`DWMNCRP_DISABLED`, `DWMWA_ALLOW_NCPAINT = FALSE`, `DWMWA_WINDOW_CORNER_PREFERENCE = None`, `DWMWA_BORDER_COLOR = DWMWA_COLOR_NONE`), and tied `DWMWA_NONCLIENT_RTL_LAYOUT` to `is_layoutRTL` (`ContextMenu.cpp`).
  - Replaced opaque `#F9F9F9` light-mode transparent border fallback with subtle hairlines (`0x17000000` light / `0x14FFFFFF` dark) in `Theme.h` and mirrored them in `previewHelpers.ts`.
- **White submenu flashes that disappear on hover (`shell.dll`):**
  - Cleared non-client strips in `WM_NCPAINT` and client surfaces in `WM_ERASEBKGND` to transparent black (`BLACK_BRUSH`) when backed by `wnd->layer`.
  - Cleared the offscreen DC with `BLACK_BRUSH` and called `fill_item_bg` before blitting unmapped/native items in `OnDrawItem`.
- **Glass theme rendered solid and smaller in Windows (`shell.dll`):**
  - Stopped `draw_layer` from double-compositing `background.color` on top of an active Blur/Acrylic backdrop window (which turned 82%/90% glass into ~97%/99% solid).
  - Removed the `+1` backdrop overshoot, matched `WND::Regoin` corner radius to `draw_layer`, removed `WS_EX_COMPOSITED` from the backdrop window, and fell back to `background.color` RGB when `tintcolor` alpha is `0`.
  - Fixed DPI/font/icon scaling in `init_cfg()`: initialized `cbData` before `RegGetValueW`, scaled `font.size` by real monitor DPI instead of dividing down `dpi.val`, evaluated `th->image.size` from config, and stopped overwriting `image.size` with `text.size`.

### Added
- **Live Preview & app item parity:**
  - Updated `filterDiscoveredForContext` to use `matchesFsoContext` so inherited contexts (`back`, `drive`, `desktop`) appear in matching preview contexts.
  - Updated `discover_shell_menu_items_win` (`gui/src-tauri/src/win/mod.rs`) to include cascading `SubCommands` and `ExtendedSubCommandsKey` shell verbs.
  - Added shared preview context/Shift state (`store.tsx`), a **Preview** button on discovered app items in **Clean Up**, and inline hints/toggles in **Live Preview** for Shift-only and other-context app items.
  - Styled the preview submenu flyout with the exact active menu theme metrics (border, shadow, radius, padding, margin, and font).

### Tests
- Added border hairline and inherited FSO context matching tests in `gui/tests/previewParity.test.ts`.

## [0.2.9] - 2027-01-01

### Added
- **Horizontal Icon Row (`row=<n>`):** Group multiple `item()` entries side-by-side on one horizontal icon bar (like Windows 11's Cut / Copy / Rename / Share / Delete bar):
  - **C++ engine (`shell.dll`):** Added `MENU_ROW` hash (`IdentHash.h`), `NativeMenu::row` (`Menu.h`), parser/verification support (`Properties.cpp`, `Verification.cpp`), `row`/`row_items`/`row_hover` (`MenuItem.h`), group collapsing in `OnInitMenuPopup()`, bar sizing in `OnMeasureItem()`, rounded icon rendering with RTL and glyph/bitmap/fallback support in `OnDrawItem()`, and per-button `WM_MOUSEMOVE` hover/tooltip + `MN_BUTTONUP` click dispatch in `menu_Subclass` (`ContextMenu.cpp`).
  - **Schema & compilers:** Added optional `row` field to `ItemNodeData` in both TypeScript and Rust, emitting `row=<n>` when `row > 0`.
  - **Menus & Live Preview:** Added an **Icon Row (`row`)** selector and **Row N** tree badge in **Menus**, plus interactive horizontal icon bars in **Live Preview** (hover tooltips, click selection, double-click edit, and right-click **Add to Icon Row 1** / **Move out of Icon Row N**).
- **Always-on Windows 11 Full Menu (no UAC prompt):** Added `ensure_win11_full_menu()` in Rust (`gui/src-tauri/src/win/mod.rs`) to write per-user `HKCU\Software\Classes\CLSID\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\InprocServer32 = ""` automatically on startup. **Turn On Shell** now passes `-register -treat-on`; **Restore Windows Default** continues to revert cleanly with `-unregister -treat-off -silent`.

### Changed
- **Windows 11 Compact Glass default theme:** Updated `createDefaultTheme()` (`defaults.ts`), `ThemeConfig::default()` (`schema.rs`), `win11-glass` preset (`themes.json`), and **Keep Windows Layout** (`ThemePage.tsx`) to match the Windows 11 frosted glass compact menu (`name = "modern"`, Acrylic `effect = 3`, `opacity = auto`, `border.radius = 2`, `border.padding = [0, 4]`, `item.radius = 1`, `item.padding = [10, 4]`, `item.margin = [4, 0]`, `shadow.size = 4`, `'Segoe UI Variable Text'` `size = 13`) while keeping automatic reordering/re-iconing off (`modify.enabled = false`).
- **All Windows & third-party app items visible in Live Preview by default:** Enabled both static `shell\` verbs and COM `shellex\ContextMenuHandlers\` extensions by default (toggleable via **App Items (N)**), and broadened `discover_shell_menu_items_win()` so third-party verbs using `CommandStateHandler` or non-system `@dll,-id` `MUIVerb` strings are no longer dropped.
- **Simplified UI:** Removed the manual **Win11 Full Menu** toggle tile/pill from **Home** and removed the now-unused `Win11CompactMenuPreview` switcher and `getWin11CompactMenu()` helper so the preview always opens directly to the full interactive menu.

### Tests
- Added `row=1` compiler parity tests in both `gui/tests/compiler.test.ts` and `gui/src-tauri/src/compiler/mod.rs`.
- Updated default theme and app-item discovery tests in `gui/tests/previewParity.test.ts`, `gui/tests/compiler.test.ts`, and `gui/tests/windowsMenus.test.ts`.

## [0.2.8] - 2027-01-01

### Added
- **Windows 11 Compact Glass Menu preview:** Added `Win11CompactMenuPreview` (`gui/src/components/Win11CompactMenuPreview.tsx`) and `getWin11CompactMenu()` (`gui/src/lib/windowsMenus.ts`).
  - When **Win11 Full Menu** is **Off**, the Live Preview automatically shows the frosted Windows 11 compact glass menu (top Cut/Copy/Rename/Share/Delete or Paste icon bar, context-accurate items, **Locked by Win11** badge, and active CLSID block count).
  - Clicking **Show more options** / **Edit Full Menu** reveals the interactive full menu preview; clicking **Turn On Win11 Full Menu** runs `shell.exe -treat-on -silent` and prompts Explorer restart right from the preview.
  - Added a **Win11 Compact / Full Menu** toolbar pill to switch views anytime when the override is Off.
  - When **Win11 Full Menu** is **On**, the Live Preview goes straight to the interactive full menu.

### Tests
- Added unit test verifying `getWin11CompactMenu()` definitions for `file`, `back.desktop`, and `taskbar` (`gui/tests/windowsMenus.test.ts`).

## [0.2.7] - 2027-01-01

### Fixed
- **Modern theme forcing item reordering/re-iconing:** Removed the hardcoded `_settings.modify_items.position = 2` and `_settings.modify_items.image = 2` overrides inside `ThemeType::Modern` (`src/dll/src/ContextMenu.cpp`). Choosing the `modern` theme no longer silently rearranges or re-icons built-in Windows items; auto image/grouping remains opt-in via `settings.modify.auto = true` or explicit `image`/`position` settings.

### Added
- **Keep Windows Layout button:** Added a one-click **Keep Windows Layout** toggle on the **Appearance** page (`gui/src/pages/ThemePage.tsx`) that switches to the native solid `system` theme (`effect: 0`, `opacity: 100`, `dark: 'auto'`) and turns off automatic `settings.modify` overrides (`enabled: false`, `image: 0`, `auto: false`, `position: false`) while keeping custom menu items and saved cleanup rules intact.

## [0.2.6] - 2027-01-01

### Fixed
- **Built-in SVG icons not displaying:** Fixed `getRecoloredSvgDataUrl()` (`gui/src/lib/svgUtils.ts`) and its callers (`IconGlyph.tsx`, `IconPickerDialog.tsx`, `IconsPage.tsx`) passing `'dark'` / `'light'` as the color argument, which overwrote SVG fills/strokes with invalid CSS color values. Pre-recolored multi-color SVGs are now cached with their full palette intact.
- **Phantom app items appearing in the Windows Menu Preview:** Tightened Windows Registry discovery (`gui/src-tauri/src/win/mod.rs`) to skip suppressed/internal verbs (`SuppressionPolicy`, `CommandStateHandler`, `HideBasedOnVelocityId`, unresolved `@dll,-id` strings, verbs without a command/`DelegateExecute`, `UpdateEncryptionSettings*`, `WindowsDefender`, etc.) and built-in System32/SysWOW64/WinSxS COM handlers (`EPP`, `ModernSharing`, `FileSyncEx`, etc.). Opaque COM shell extensions are now hidden by default in the live preview behind an **Extensions (N)** toggle so it matches the actual Windows menu.

### Added
- **Automatic Explorer restart on Save & Apply:** Added `autoRestartExplorer` (enabled by default, configurable in **Settings**). Saving & applying while Shell is active automatically runs `shell.exe -restart -silent` (retrying elevated if needed) and falls back to the retry banner if it fails.
- **Interactive live preview:**
  - Drag & drop sorting for custom menu items directly inside the preview via `@dnd-kit/core` + `@dnd-kit/sortable` (with Undo/Redo support and live screen-reader announcements).
  - Right-click context menu on every preview row: edit, move up/down, pin to top/bottom, hide (Shift-only)/show, duplicate, or delete custom items; open in Clean Up, move to "More options", hide, pin to top/bottom, reset to default, or remove Windows/app items.
  - One-click quick-action bar below the preview and double-click navigation that jumps straight to the item in **Menus** or **Clean Up**, auto-selects it, scrolls it into view, and highlights it.
  - Live preview support for `CleanupRule.position` overrides (`top`, `bottom`, numeric) via `applyRowPositionOverrides()`.
- **Easier selection & filtering:** Added instant search and filter pills (`All`, `Active`, `Apps`, `Built-in`, `Custom`) on **Clean Up**, submenu & position preset `<datalist>` dropdowns in **Menus** and **Clean Up**, and auto-focus/auto-select on the Title field when adding, duplicating, or jumping to a menu item.

### Changed
- Simplified the preview rail readout into a compact single-line summary bar, moved **Open Folder** into the **Home** header for a balanced 2×3 action grid, wired status pill tooltips (`card.hint`), reused store helpers for duplicate/delete in **Menus**, and removed unused `.gui-nav-item` CSS.

### Tests
- Added unit tests for `getRecoloredSvgDataUrl()` (`gui/tests/utils.test.ts`), `applyRowPositionOverrides()` and `includeHandlers` filtering (`gui/tests/previewParity.test.ts`), and tightened Rust discovery filters (`gui/src-tauri/src/win/mod.rs`).

## [0.2.5] - 2027-01-01

### Fixed
- **Blank white square covering menus (direct or via "Show more options"):**
  - Fixed `WND::show_layers()` (`src/dll/src/Include/ContextMenu.h`) Z-order race by inserting strictly bottom-to-top into `HWND_TOPMOST` (`blurry` → `layer` → `handle` last) and skipping `SWP_SHOWWINDOW` when `handle` is already visible.
  - Updated `ContextMenu::OnMenuShow()` (`src/dll/src/ContextMenu.cpp`) to call `wnd->show_layers(true)` so Z-order is re-enforced when Explorer shows the menu window.
  - Fixed `ContextMenu::OnDrawItem()` (`src/dll/src/ContextMenu.cpp`) to resolve the menu `HWND` from `map_menu_wnd.find(hMenu)` before falling back to `current.hWnd` when hovering back from submenus.
- **Windows 11 "Show more options" still appearing after enabling Win11 Full Menu:**
  - Switched `disable_modern(true)` (`src/exe/src/Main.cpp`) from `TreatAs` to the official per-user Windows 11 override `HKCU\Software\Classes\CLSID\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\InprocServer32` = `""`, clearing conflicting `TreatAs` keys on enable and removing both on disable.
  - Updated Rust COM status & diagnostics (`gui/src-tauri/src/win/mod.rs`) and preview mock data (`gui/src/lib/backend.ts`) to detect both `InprocServer32` and legacy `TreatAs`.
- **COM & Registry Diagnostics clarity:** Marked optional toggles (**Folder Extensions COM Handler**, **Drive Folder Extensions**, **Win11 Classic Menu Override**) with an **Optional** pill, neutral `off (optional)` badge, and inline guidance pointing to **Home → Drive Support** / **Win11 Full Menu**.
- **CI release concurrency & deduplication:** Isolated `v*` tag release builds from `main` pushes and skipped duplicate `main` Windows builds when a `v*` tag points to the same commit (`.github/workflows/gui-build.yml`).

## [0.2.4] - 2026-12-31

### Fixed
- **Added items not appearing in the Windows menu:**
  - Fixed `FileSystemObjects::set(BOOL)` (`src/shared/FileSystemObjects.h`) using `::memset` byte fill (`0x01010101`) and leaving `any_types` / `defined` as `false`, which caused `Selections::verify_types()` to hide items without explicit `type="..."` on Desktop and empty backgrounds.
  - Fixed copy-paste bug in `Selections::verify_types()` (`src/dll/src/Selections.cpp`) where `_fso.file` checked `Types[FSO_DIRECTORY]` instead of `Types[FSO_FILE]`.
  - Omitted invalid `keys=` on `menu()` blocks (rejected by `Verification.cpp`) and skipped unsupported `for()`/`foreach()` loop blocks (rejected by `Parser.cpp`) in both Rust and TypeScript compilers with warnings, preventing a single error from aborting all of `menus.nss`.
  - Emitted explicit `type="*"` on top-level `menu()`/`item()` nodes with no explicit `type` filter so they appear across all Windows contexts even on older `shell.dll` builds.
  - Defaulted newly added items and submenus in **Menus** to `mode: 'multiple'` (instead of `null`, which C++ treats as `single`-only) and hid the Shortcut Label field for submenus.
  - Surfaced the first compiler warning directly inside the **Save & Apply** toast.
- **Empty item on top and bottom of the Windows menu:**
  - Filtered blank non-separator, non-popup, non-image padding rows in `OnInitMenuPopup` before leading/trailing separator trimming (`src/dll/src/ContextMenu.cpp`).
  - Fixed `has_scroll` triggering prematurely (`wp->cy + 100 > monitorHeight`) and painting solid black scroll bars (`0x000000`) at the top and bottom of tall menus; scroll strips now use the active theme background color.
  - Added a `pos > 0` guard in `MENU::insert()` (`src/dll/src/Include/MenuItem.h`) before inserting a leading separator.
  - Fixed `remove.duplicate` overwriting `menu->items[0]` when replacing a disabled duplicate (`indexof++` was outside the loop).
- **Live preview & theme parity with Windows menu:**
  - Fixed `CreateLayer()` (`src/dll/src/ContextMenu.cpp`) ignoring `background.opacity` when a preset sets a 6-digit hex `tintcolor` (default alpha `0xFF`), which previously rendered Blur/Acrylic menus as flat opaque blocks in Windows.
  - Aligned the `classic` built-in theme in `previewHelpers.ts` with C++ `ContextMenu.cpp` (`Theme::Light(false)` / `Theme::Dark(false)`).
  - Updated **LiveMenuPreview** to filter by selection mode (added a **Multi** toggle beside **Shift**), `holdCtrl`/`holdAlt`, and `excludeTypes`; respect `parent` on custom items; support numeric `pos`; normalize leading/trailing/duplicate separators; hide unsupported loop blocks; and use `box-shadow: inset` instead of `border: 1px` so row heights match Windows.

### Tests
- Added Rust compiler regression test `test_new_item_emits_wildcard_type_and_guards_menu_keys_and_loops` (`gui/src-tauri/src/compiler/mod.rs`).
- Added mirrored TypeScript compiler regression test (`gui/tests/compiler.test.ts`).
- Updated `classic` theme parity test and added tests for numeric `pos`, `normalizeSeparators()`, and `matchesSelectionMode()` (`gui/tests/previewParity.test.ts`).

## [0.2.3] - 2026-12-31

### Added
- **Real Windows app menu discovery (`shell\` verbs & `shellex\ContextMenuHandlers`):** Read-only `HKCR` Registry scanner (`discover_shell_menu_items`) shows installed third-party app items (e.g. VS Code, 7-Zip, Git Bash, Defender) directly inside the **Windows Menu Preview** and **Clean Up** tab, with **Rescan**, Shift-only (`Extended`) filtering, CLSID matching, and one-click **Remove**, **Hide**, and **Move** actions.
- **Desktop wallpaper preview:** Added a realistic Windows-style Bloom wallpaper, desktop icon silhouettes, and translucent taskbar strip behind the **Windows Menu Preview** so opacity, blur, acrylic, and margins can be judged accurately.
- **Preview ↔ C++ parity test suite:** Added `gui/tests/previewParity.test.ts` plus Rust unit tests covering theme defaults, `VIEWMODE`, `Theme::radius()`, BGR→RGB tooltip fallbacks, item positioning, cleanup rule backfilling, and registry discovery helpers.

### Fixed
- **Clean Up tab empty on desktop installs:** Populated `GuiConfig::default().cleanup_rules` in Rust with all 17 curated Windows rules (disabled by default) and backfilled missing curated rules on load in both Rust and the frontend.
- **Added items missing from Windows menu:** Expanded `Initializer::config_has_changed()` to hash write timestamps across all six generated `imports\gui\*.nss` files (not only `shell.nss` and `theme.nss`), and changed **Add Item** defaults from `types: ['file']` to all contexts (`emptyConditions()`).
- **Modern (Auto) theme losing background behind windows:** Fixed light-mode acrylic `tintcolor` using zero alpha (`0xFFFFFF` → `0xCFFFFFFF`), respected system transparency settings, gave `opacity = auto` a translucent backing (`82%` dark / `90%` light), and added Acrylic → BlurBehind → solid fill fallbacks in `CreateLayer()`.
- **Big top/bottom margin on default Windows theme:** Tightened native defaults in `Theme.h` (`border.padding = { 0, 2, 0, 2 }` / `{ 2, 2, 2, 2 }`, `back.padding = { 8, 2, 8, 2 }`, `back.margin = { 2, 0, 2, 0 }`).
- **Win11 Full Menu failing with exit code 1:** Reset `GetLastError()` before `AdjustTokenPrivileges`, targeted `HKLM` directly with ownership fallback, fell back to per-user `HKCU\Software\Classes\CLSID\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\TreatAs` when `HKLM` remains protected by TrustedInstaller, checked key existence before deleting on disable, and added `KEY_WOW64_64KEY` to Rust registry checks.
- **Exact live preview parity with C++ renderer:** Unified preview metrics in `resolveEffectiveThemeMetrics()` and positioning in `placeCustomItems()` to match `Theme.h` and `ContextMenu.cpp` (fixed `VIEWMODE` padding, `Theme::radius()` curve, `item.padding` overriding `view.*`, BGR→RGB tooltip fallbacks, `effect = 0` opacity lock, and `pos` placement).
- **Parser & symbol fixes:** Added missing `break;` after `MENU_COLUMN`/`MENU_COL` in `Properties.cpp` and fixed `symbol.bullet` / `symbol.checkmark` writing into `chevron` in `ContextMenu.cpp`.

## [0.2.2] - 2026-12-31

### Fixed
- **UAC elevation & first-attempt reset reliability:** Switched elevated `shell.exe` calls from fire-and-forget `ShellExecuteW` to `ShellExecuteExW` (`SEE_MASK_NOCLOSEPROCESS`) attached to the app's real `HWND`, waiting for exit and reporting real exit codes / cancellation status. Eliminates hidden UAC prompts and the race condition where Restore Default or Win11 toggles reported errors on the first attempt.
- **Reliable Windows Explorer restart:** Fixed `Windows::Explorer::Restart()` (WOW64 branch no longer always returns `false`, waits for exit, polls for taskbar respawn, and relaunches `%WINDIR%\explorer.exe` if needed), and retried elevated if unelevated restart fails.
- **Context menu transparency, layering & top spacing (`shell.dll`):** Fixed `WM_WINDOWPOSCHANGING` skipping `CreateLayer` when size and move arrive together, passed explicit `ptDst` in `UpdateLayeredWindow`, enforced strict Z-order (`menu` → `layer` → `blurry`), stopped deleting owned `HRGN` after `SetWindowRgn`, added opaque fallback fill when no layer handle exists, and sampled UxTheme on an offscreen sentinel-filled DIB so unpainted regions stay native light/dark instead of black.
- **Native Windows default theme on start/reset:** Aligned `Theme::Light`/`Theme::Dark` on Windows 11 (neutral `#E5E5E5`/`#414141` hover, `{ 4, 4, 4, 4 }` border padding, `{ 10, 3, 10, 3 }` item padding, `{ 4, 1, 4, 1 }` margin, `shadow.size = 3`) and synced `defaults.ts`, `schema.rs`, `stage_shell.py`, and the `system-auto` preset.
- **Automatic live theme reload:** Updated `Initializer::config_has_changed()` to use 64-bit timestamps with full share flags, track both `shell.nss` and `imports\gui\theme.nss`, and reload automatically on the next right-click.
- **Complete uninstall/reset cleanup:** Added `-treat-off` to `hooks.nsh` `NSIS_HOOK_PREUNINSTALL`, cleared `HKCU`/`HKLM` CLSID keys in `RegistryConfig::Unregister()`, and added bounded retries in `atomic_write_bytes`.

### CI
- Added pre-wired **SignPath Foundation** Authenticode signing workflow (`.github/workflows/gui-build.yml`), Code Signing Policy (`SECURITY.md`), and setup guide (`docs/signpath.md`). Runs unsigned safely until SignPath credentials are added.

## [0.2.1] - 2026-12-31

### Added
- **Restore Windows Default Context Menu:** Added a dedicated **Restore Windows Default** button on both `Home` and `Settings` with a confirmation dialog that saves a backup snapshot, unregisters all COM handlers (context menu, icon overlay, drive extensions), removes `.nss` file association, clears Windows 11 `TreatAs` overrides in both `HKCR` and `HKCU`, and optionally resets app config to clean defaults.
- **Explorer Restart Prompt & Banner:** Added a global **Restart Windows Explorer** dialog and sticky warning banner (`ExplorerRestartModal.tsx`) triggered after enabling/disabling Shell, restoring Windows defaults, toggling Win11 Full Menu / Drive Support, or running modifying `shell.exe` CLI commands in `Developer`. Also highlights the **Restart Explorer** action tile whenever a restart is pending.
- **Explicit `shell.exe` toggle flags:** Added `-treat-on`, `-treat-off`, `-force-on`, and `-force-off` flags (plus standalone `-treat` and `-force` toggling) and allowlisted them in the Rust backend.

### Fixed
- **Neutral, solid defaults on fresh installs:** Updated `stage_shell.py` (`CLEAN_SHELL_NSS`), Rust `GuiConfig::default()`, and TypeScript `createDefaultConfig()` to default to `modify.enabled = false`, `modify.image = 0`, `background.opacity = 100`, `background.effect = 0`, and `border.padding = 0`, keeping menus solid with no unwanted changes or padding gaps when Shell is enabled.
- **Context menu transparency and empty top/bottom spacing (`shell.dll`):**
  - Fixed `WM_NCCALCSIZE` in `src/dll/src/ContextMenu.cpp` to subtract `border.size + border.padding` from `right`/`bottom` instead of adding it outward.
  - Stripped leading separators and top `sep` flags in `OnInitMenuPopup` symmetrically with trailing separators.
  - Raised default Acrylic tint alpha from `0x40` (25%) to `0xCC` (~80%) in `src/dll/src/Include/Theme.h` so transparent themes stay readable over other windows.
- **Stuck Windows 11 "Show more options" & Drive Support toggles (`shell.exe`):**
  - Stopped **Turn On Shell** from silently passing `-treat` and overriding Windows 11's modern menu.
  - Fixed `shell.exe` exit codes (`0` on success, `1` on failure) so Rust `status.success()` reports accurately.
  - Fixed `disable_modern(false)` to delete `TreatAs` from `HKCU`, `HKLM`, and `HKCR` (with permission fallback) even when Shell is already unregistered.
  - Re-enabled removal of `HKLM\SOFTWARE\Classes\Drive\shellex\FolderExtensions\{BAE3934B-...}` during `RegistryConfig::Unregister()` and checked `HKCU`/`HKLM` in Rust status/diagnostics.
  - Verified actual registry state after every toggle action and surfaced clear error messages if UAC was declined or a key did not change.

### Dependencies
- Includes Dependabot upgrades for frontend packages (`typescript 7.1.2`, `vite 8.4.6`, `vitest 5.1.2`) and Rust crates.

## [0.2.0] - 2026-12-31

### Highlights
- **Safe default install:** Installing Nilesoft Shell GUI leaves your default Windows right-click menu untouched until you turn Shell on and customize it yourself.
- **Built-in OTA Updater:** Automatic GitHub Releases update checking (Stable & Beta/Latest channels), SHA-256 checksum verification, live download progress, release notes dialog, version skipping, and one-click update & restart.
- **Desktop Background preview & editing:** Preview and customize the right-click menu for empty space on the Desktop (`back.desktop` matching `Selections.cpp` semantics: `FSO_DESKTOP` + `FSO_BACK`, `window.is_desktop = true`), with one-click shortcuts in both `Menus` and `Clean Up`.
- **Full modern dark & glassy themes:** Added 9 app themes (including Midnight Glass, Emerald Glass, Nord Frost, Aurora Glass, Carbon Rose, and Amber Graphite) and 25 context menu presets starting on System Default.
- **Renamed to Nilesoft Shell GUI:** Unified branding, Crate/bundle identifiers (`nilesoft-shell-gui`, `org.nilesoft.shell-gui`), `.gui` config directory, CSS tokens, and refreshed UI screenshots in `screenshots/gui/`.

### Added
- **Upstream Shell parser parity controls:**
  - `image.select` (`Selected Icon`) pickers on `Menus` items/submenus and `Clean Up` rules.
  - 3-state `type` / `~type` (`excludeTypes`) toggles and `invoke` (`single` / `multiple`) on `Clean Up` rules.
  - Per-step `verb` and `invoke` dropdowns in `ActionBuilder` multi-command steps.
  - Linear (`x1`, `y1`, `x2`, `y2`) and radial (`cx`, `cy`, `r`, `fx`, `fy`) gradient coordinate inputs in `Appearance`.
  - Complete `theme.tip.*` override controls (`enabled`, `width`, `time`, `opacity`, `radius`, `border`, `padding`, and all 6 tip color pairs).
- **UI/UX & accessibility:**
  - Collapsible live preview rail toggle button (`Hide/Show live preview panel`) and `Preview` mode badge.
  - Combined `Shell Status & Controls` panel on `Home` (eliminating duplicate status cards), missing-`shell.dll` warning banner, per-action busy labels, install path copy button, and profile delete confirmation.
  - Root React `ErrorBoundary`, WAI-ARIA `Arrow`/`Home`/`End` roving keyboard tab navigation across all tablists, CSS-variable-driven dark/light CodeMirror 6 syntax theme with `aria-label`, and LCS line diff viewer in `Developer`.
  - Real `load_profile`, `delete_profile`, and `write_asset_file` Tauri IPC commands for desktop profile switching and asset uploads.
- **CI & maintenance:**
  - Dependabot config (`.github/dependabot.yml`) for `github-actions`, `npm`, and `cargo`.
  - New unit tests for LCS diff, `menuTree`, `matchesFind` (Unicode word boundaries), `themeUtils`, `uiThemes` ↔ `index.css` sync, and compiler/validator parity edge cases (46 frontend tests + 15 Rust tests).

### Fixed
- **Compiler & parser accuracy (Rust + TS parity):**
  - Stopped emitting unsupported `col=` and `expanded=true` inside `modify(...)` (rejected by `Properties.cpp::parse_modify_properties`).
  - Stopped emitting `checked=` on `menu(...)` (restricted to `item` / `modify` per `Verification.cpp:253`).
  - Stopped emitting unparsed `default=true` on `menu` / `item` (kept bold preview emphasis only) and removed ghost keyword `while` from validators and editor highlighting.
  - Aligned `quote_smart` newline checks, `\u` glyph alias normalization, `font.italic`, `lang` codepoint sort order, `rule.label` / `pos` trimming, `customWhere` parenthesization, `multiCommands` shorthand `args=` warnings, and `atStatementStart` resets on `\n` and `;`.
- **Frontend bugs & state:**
  - Fixed `StrictMode`-safe pure undo/redo updaters, split `ToastContext` / `UpdateContext` / `StudioContext` (`GuiContext`), serialized config saves (fixing update-channel save race), prevented global `Ctrl+Z` from hijacking CodeMirror, and added `beforeunload` unsaved-changes guard.
  - Fixed desktop profile switching overwrite, `IconsPage` asset upload discarding bytes, `CleanupPage` nested `<input>` inside `<label>` and multi-ID truncation, `ThemePage` preset property leaks and `Light & Classic` filter, `ReleaseNotesDialog` double frame, `ActionBuilder` initial `moveFolder` parsing and undo/redo sync, `IconPickerDialog` duplicate `<h1>` and `document.getElementById`, and `LiveMenuPreview` `auto` dark mode / `id.open` anchor / original-label matching.

### Security
- **Store path safety:** Replaced `contains("..")` checks with `resolve_safe_child()` (blocks absolute paths, prefixes, `..`, and symlink escapes), sanitized `restore_backup` IDs strictly, staged `imports/gui` restores before swapping, used unique temp files with `sync_all()`, skipped symlinks during recursive copy, and capped backups at 30 while preserving `original`.
- **Updater hardening:** Scoped `github.com` downloads to `/{repo}/releases/download/`, fixed `validate_release_url` prefix collisions, re-fetched authoritative release metadata inside Rust on install, matched exact filenames for SHA-256 verification, downloaded to unique temp directories, removed the entire temp directory on every error path, re-hashed immediately before elevated execution, cleaned up installers afterward, and added beta build-number comparison.
- **Zero-leftover update & upgrade cleanup:** Both in-app OTA updates and offline NSIS installer upgrades (plus uninstall and background app startup) now sweep stale `nilesoft-shell-*-update*` temp folders, temp `.nss.bak` backups, orphaned `*.tmp` files, interrupted `imports/.restore-*.tmp` staging folders, and legacy pre-rename `.studio` folders/binaries/shortcuts (safely migrating `.studio/config.json` and `profiles/` into `.gui/` first).
- **IPC & installer hardening:** Validated `open_folder` / `extract_icons` paths (rejecting UNC paths and non-directories), allowlisted `shell.exe` CLI flags with proper Windows `CommandLineToArgvW` quoting, added null checks + `catch_unwind` in `list_fonts_win`, fixed monochrome icon height, bounded `shell.log` tail reads and screenshot inline payloads, and updated NSIS `hooks.nsh` to guard backup/restore on updates and pass `/L` to `icacls`.
- **Supply chain:** Pinned all GitHub Actions to verified commit SHAs, added workflow `concurrency:` guards, ran `cargo test --lib` on both `x64` and `arm64`, and changed artifact upload `if-no-files-found` to `error`.

### Performance
- Lazy-loaded all 7 pages and configured Vite manual chunk splitting, reducing the main JS entry chunk from **903 kB → 119 kB (35 kB gzip, -87%)** with zero chunk warnings.
- Cached recolored SVG data URLs, memoized `IconGlyph`, paginated `IconsPage` glyphs (120/page), moved blocking Rust IPC commands to `spawn_blocking`, and removed redundant `backdrop-filter` blur from dense inner cards.

### Refactored
- Split Rust `compiler/mod.rs` (1,224 → 350 lines) into `settings.rs`, `theme.rs`, and `menus.rs`.
- Extracted frontend `menuTree.ts` and `previewHelpers.ts` helpers.
