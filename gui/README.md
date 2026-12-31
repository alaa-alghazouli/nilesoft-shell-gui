# Nilesoft Shell GUI (`gui/`)

Companion desktop GUI for **[Nilesoft Shell](https://github.com/moudey/Shell)** (`moudey/Shell`), built with **Tauri v2**, **Rust**, **React 19**, **TypeScript**, and **Tailwind CSS v4**.

> **License & Attribution:** Distributed under the **MIT License** — see [../LICENSE](../LICENSE) and [../NOTICE.md](../NOTICE.md). This is an independent community fork, not an official Nilesoft release.

## Architecture
- **One-way compilation:** GUI controls update `.studio/config.json`, which compiles deterministically to `shell.nss` and `imports/gui/*.nss`.
- **Safe coexistence:** Automatic timestamped backups are saved to `.backups/` before every Save & Apply. Hand-written scripts in `imports/custom/` are never overwritten.
- **Unified Windows installer:** Packages `shell.dll`, `shell.exe`, `shell.nss`, `imports/`, `LICENSE`, and `readme.txt` alongside `Nilesoft Shell GUI.exe` into `C:\Program Files\Nilesoft Shell GUI` (per-machine so users cannot accidentally move or delete registered binaries).
  - [src-tauri/windows/hooks.nsh](./src-tauri/windows/hooks.nsh) preserves `shell.nss` on upgrade, grants `BUILTIN\Users` Modify access **only** on `shell.nss`, `imports\gui`, `imports\custom`, `.studio`, and `.backups`, leaves Windows Explorer and default context menus untouched on install until the user enables/customizes Shell in Nilesoft Shell GUI, and runs `shell.exe -unregister -silent` on uninstall.
  - Automated Windows `x64` and `arm64` builds run in [../.github/workflows/gui-build.yml](../.github/workflows/gui-build.yml).

## Directory Layout
```text
gui/
├── scripts/
│   ├── generate_catalogs.py   # Extracts JSON catalogs from ../docs, ../src, ../templates
│   └── stage_shell.py         # Stages compiled ../src/bin/shell.{dll,exe} & imports/
├── src/
│   ├── catalog/               # Generated JSON catalogs (29 FSO, 100 SVGs, 666 glyphs, 16 langs, 22 NS)
│   ├── components/            # ActionBuilder, LiveMenuPreview, InfoHint, IconPickerDialog, ConditionPicker, ExpressionBuilder, NssCodeEditor
│   ├── lib/                   # Dual-mode backend adapter, actionHelpers, windowsMenus (29 FSO cases), TS compiler/validator mirrors, defaults
│   ├── pages/                 # Dashboard (Home), Menus, Cleanup, Theme, Icons, Settings, Developer
│   └── state/                 # StudioContext store (undo/redo, profiles, backups, toasts)
├── src-tauri/
│   ├── src/
│   │   ├── commands/          # Tauri IPC handlers
│   │   ├── compiler/          # Deterministic JSON -> .nss compiler & Lexer-accurate escaping
│   │   ├── parser/            # Lightweight .nss lexer & syntax validator
│   │   ├── state/             # Versioned config schema, atomic writes, backups, profiles
│   │   ├── updater/           # GitHub Releases OTA updater (SHA-256 verified, progress events)
│   │   ├── watcher/           # shell.log reader & screenshot gallery
│   │   └── win/               # Win32 COM/Registry status, UAC, fonts, active window, icon extractor
│   ├── windows/hooks.nsh      # NSIS pre/post-install and pre-uninstall hooks
│   ├── tauri.conf.json        # Core Tauri v2 config (perMachine NSIS + hooks)
│   └── tauri.bundle.conf.json # Overlay bundling staged resources/shell/ into $INSTDIR
└── tests/                     # Vitest tests for catalogs, compiler, validator, actionHelpers, and 29-case Windows menu preview
```

## Scripts
```bash
npm run catalogs         # Re-extract JSON catalogs from ../docs, ../src, ../templates
npm run dev              # Run frontend dev server on http://localhost:1420
npm run typecheck        # TypeScript strict check
npm test                 # Vitest unit tests (compiler, validator, catalogs)
npm run build            # Production Vite build
npm run stage:shell      # Stage compiled ../src/bin/shell.{dll,exe} & imports/ for bundling
npm run build:installer  # Build unified NSIS installer (requires staged shell binaries)
```
