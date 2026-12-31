# Changelog

All notable changes to **Nilesoft Shell GUI** are documented in this file.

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
