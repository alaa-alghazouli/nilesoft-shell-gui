<p align="center">
  <img src="https://www.nilesoft.org/images/logo-256.png" alt="Nilesoft Shell Logo" width="112" />
</p>

<h1 align="center">Nilesoft Shell Studio</h1>

<p align="center">
  <strong>A modern, no-code Windows GUI and unified installer for <a href="https://nilesoft.org">Nilesoft Shell</a>.</strong><br>
  Customize every corner of your Windows File Explorer right-click menu visually — no <code>.nss</code> scripting required.
</p>

<p align="center">
  <a href="https://github.com/alaa-alghazouli/nilesoft-shell-gui/actions/workflows/gui-build.yml"><img src="https://github.com/alaa-alghazouli/nilesoft-shell-gui/actions/workflows/gui-build.yml/badge.svg" alt="Unified Installer Build" /></a>
  <a href="https://github.com/alaa-alghazouli/nilesoft-shell-gui/actions/workflows/build.yml"><img src="https://github.com/alaa-alghazouli/nilesoft-shell-gui/actions/workflows/build.yml/badge.svg" alt="Upstream Shell Build" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/Platform-Windows%2010%20%2F%2011%20(x64%20%26%20ARM64)-0078D6.svg" alt="Windows 10/11" />
  <img src="https://img.shields.io/badge/Built%20with-Tauri%20v2%20%C2%B7%20Rust%20%C2%B7%20React%2019-24C8DB.svg" alt="Tauri v2, Rust, React 19" />
  <a href="https://github.com/moudey/Shell"><img src="https://img.shields.io/badge/Fork%20of-moudey%2FShell-181717.svg" alt="Fork of moudey/Shell" /></a>
</p>

> **Independent Community Fork:** This repository extends the MIT-licensed **[moudey/Shell](https://github.com/moudey/Shell)** with **Nilesoft Shell Studio** (`gui/`) and a unified Windows installer. It is **not** an official Nilesoft release and is not affiliated with or endorsed by Nilesoft. See [NOTICE.md](./NOTICE.md) and [LICENSE](./LICENSE) for full attribution.

---

## Why Nilesoft Shell Studio?

**[Nilesoft Shell](https://nilesoft.org)** is the fastest, most flexible Windows File Explorer context menu manager ever built — but configuring it traditionally meant hand-editing `.nss` scripts.

**Nilesoft Shell Studio** keeps 100% of Shell's speed and power while making it effortless for everyone:

- **Zero code by default (Simple Mode):** Friendly toggles, sliders, color pickers, drag-and-drop trees, searchable icons, and plain-English labels.
- **One unified installer:** Installs both **Nilesoft Shell** (`shell.dll`, `shell.exe`, `imports/`) and **Nilesoft Shell Studio** together into `C:\Program Files\Nilesoft Shell Studio` so nothing can be accidentally moved or deleted while registered.
- **Safe by design:** Automatic timestamped backups (`.backups/`) before every save, one-click restore, upgrade-safe `shell.nss` preservation, and untouched `imports/custom/` scripts.
- **100% developer power when you want it:** Flip on **Developer Mode** in Settings to unlock all 22 function namespaces, variables, loops, CodeMirror 6 `.nss` editing, live diffing, logs, screenshots, and COM/registry diagnostics.

---

## Features at a Glance

### For Everyone (Simple Mode)
- **Home & Quick Controls:** Live status cards for Right-Click Menu, File Badge Icons, Drive Menu Support, and Windows 11 Full Menu bypass (`-treat`) with inline `?` hints explaining every control. One-click Turn On / Off, Restart Explorer, Saved Setups (profiles), Backup & Rollback, and Setup Import/Export (`.nss-profile.json`).
- **Always-Visible Windows Menu Preview (All 29 Cases):** Fixed left-side frosted-glass preview visible across every tab. Switch between all **29 real Windows context menu cases** (`File Menu`, `Folder Menu`, `Folder Background`, `USB Drive`, `Network Drive`, `Recycle Bin`, `Taskbar`, `Start Button (Win+X)`, `Titlebar`, `Text Edit Box`, and more) with live Cleanup rule simulation, grouped submenu flyouts, **Custom Only** toggle, **Hold Shift** preview, and interactive tooltip style swatches.
- **Drag-and-Drop Menu Builder & No-Code Action Builder:** Reorder nested menus, items, separators, and `for`/`foreach` loops with mouse or keyboard (`Up`/`Down` buttons and accessible drag handles). Pick from **11 visual action modes** — **Copy to Folder**, **Move to Folder** (PowerShell auto-create or native `io.copy()`/`io.move()`), **Create File**, **Open App / File**, **Open Folder** (all 19 `user.*` special folders or custom path), **Open Website / URI**, **Shell / Terminal** (CMD, PowerShell, `pwsh`, `cmd-shell`, `cmd-explorer` with keep-open & `@sel.dir`), **Built-in Command** (all 27 `command.*` entries), **Copy to Clipboard**, **Multi-Step**, and **Custom / Raw** — plus `parent`, `invoke`, `verb`, `window`, dynamic expressions (`titleExpr`/`checkedExpr`/`adminExpr`), starter packs (`Terminal`, `File Manage`, `Go To`, `Taskbar`, `Develop`), tooltips, shortcut hints, and all **29 Windows object types** (`FSO`) with extension filters and Shift/Ctrl/Alt modifiers.
- **Clean Up Windows Menu:** 17 curated one-click clutter toggles (Cast to Device, Restore Previous Versions, Send To, Share, Rotate, Print, Pin/Unpin, etc.) plus a custom rule builder with all 8 visual match modes (*Contains*, *Whole word*, *Starts with*, *Ends with*, and negated variants) and full `modify()` options (`in`, `pos`, `sep`, `keys`, `tip`, `col`, `checked`, `mode`, `expanded`, all 29 `type` chips, `clsid`, custom `where`, and icons).
- **Appearance Studio with Live Preview:** **12 presets** (Modern Auto/Dark/Light, Acrylic Glass, Classic, High Contrast, Minimal White, Obsidian Black, plus all 4 upstream `templates/themes/*.shl` themes), background effects (`solid`, `transparent`, `blur`, `acrylic`, `mica`, `tabbed`), multi-stop linear & radial gradients, per-state item matrices, border/shadow/font/separator/symbol editors, RTL layout support, tooltip styling, and `.nss-theme.json` import/export.
- **Icons & Symbols:** **100 built-in SVGs** dynamically recolored to your theme palette, **666 bundled `Shell.ttf` glyphs**, custom `.ico`/`.png`/`.bmp`/`.svg` assets, and native Windows `.exe`/`.dll` icon extraction (`ExtractIconExW` + 32-bit BGRA BMP encoding).
- **Localization:** Selector for all **16 bundled language packs** (including `ar` RTL and extensionless `es-ES`) plus custom string overrides.

### Optional Power Tools (Developer Mode)
Hidden by default in **Settings → Developer Mode**:
- **Generated `.nss` & Diff Viewer:** Inspect every compiled file side-by-side against what's currently applied before saving.
- **Expression Builder (all 22 namespaces):** Searchable block/snippet builder backed directly by upstream `docs/functions/*.html` (`app`, `appx`, `clipboard`, `color`, `command`, `id`, `image`, `ini`, `input`, `io`, `key`, `msg`, `path`, `process`, `reg`, `regex`, `sel`, `str`, `sys`, `this`, `user`, `window`).
- **Variables & Loops:** Global `$var` manager, `for`/`foreach` loop menu nodes, and quick dev item templates (VS Code, Git, .NET, Node, Python, Cargo).
- **Custom Raw `.nss` Modules:** Lazy-loaded **CodeMirror 6** editor with syntax highlighting, autocomplete, conditional imports, and live lexer validation—kept in `imports/custom/` and never overwritten by the visual compiler.
- **Diagnostics, Logs & CLI:** Real-time `shell.log` viewer with level filters, screenshot debugger gallery, active window class/process inspector, COM & registry health table, and direct `shell.exe` CLI runner.

---

## How It Works: Safe One-Way Compilation

Because `.nss` is a full scripting language, round-tripping arbitrary scripts back into GUI forms is fragile. Instead, Studio uses a deterministic **one-way compiler**:

```text
  Visual GUI Controls (Simple or Developer Mode)
                       │
                       ▼
     .studio/config.json  (single source of truth)
       undo/redo · profiles · import/export · backups
                       │
                       ▼
       Deterministic Rust NSS Compiler
         guaranteed valid syntax · zero typos
                       │
                       ▼
   shell.nss + imports/gui/*.nss  (saved safely)
   imports/custom/*.nss           (never overwritten)
                       │
                       ▼
       Nilesoft Shell (shell.dll + shell.exe)
```

- All catalog data (`fso.json`, `images.json`, `glyphs.json`, `languages.json`, `ids.json`, `commands.json`, `colors.json`, `functions.json`, `themes.json`) is **generated directly** from this repo's `docs/`, `src/`, and `templates/` via [gui/scripts/generate_catalogs.py](./gui/scripts/generate_catalogs.py) so the GUI stays aligned with upstream `moudey/Shell`.

---

## Installation & Getting Started

### Option 1 — Unified Windows Installer *(Recommended)*
The unified installer bundles **both** Nilesoft Shell and Nilesoft Shell Studio into `C:\Program Files\Nilesoft Shell Studio`:

1. Download the latest `nilesoft-shell-studio-installer-x64` (or `arm64`) `-setup.exe` from the **[GitHub Releases](../../releases)** page (or [GitHub Actions artifacts](../../actions/workflows/gui-build.yml)).
2. Run the installer (requests Admin once):
   - Installs `shell.dll`, `shell.exe`, `imports/`, `LICENSE`, and `Nilesoft Shell Studio.exe` together.
   - Preserves any existing `shell.nss` across upgrades.
   - Grants standard users Modify access **only** on `shell.nss`, `imports\gui`, `imports\custom`, `.studio`, and `.backups` — so **Save & Apply** works without UAC prompts while `shell.dll` and `shell.exe` stay protected.
   - Automatically registers Nilesoft Shell (including the Windows 11 classic menu override) and offers to restart Windows Explorer.
3. Open **Nilesoft Shell Studio** from the Start Menu (**Nilesoft Shell** folder), customize your menu, and click **Save & Apply**.
4. Hold **`Ctrl` + Right-click** on any file or folder in File Explorer to reload immediately.

### Option 2 — Standalone Portable GUI
If you already have Nilesoft Shell installed (or extracted portably):
- Place `Nilesoft-Shell-Studio-Portable-x64.exe` next to `shell.dll` and `shell.exe` (or point to your Shell folder in **Settings → Custom Shell Install Directory**).
- While Shell is turned **On**, keep its folder in place. To move or delete a portable Shell folder, click **Turn Off Shell** first.

### Clean Uninstall
Uninstall **Nilesoft Shell Studio** from Windows **Settings → Apps → Installed apps**. The NSIS uninstaller automatically runs `shell.exe -unregister -silent` before removing files so Explorer's right-click menu is restored cleanly.

### Requirements
- **Windows 10 or Windows 11** (`x64` or `ARM64`)
- **Microsoft Edge WebView2 Runtime** (pre-installed on Windows 11 and modern Windows 10; bootstrapped automatically by the installer if missing)
- *(Classic Nilesoft Shell `shell.dll` itself still supports Windows 7/8/10/11.)*

---

## FAQ & Troubleshooting

<details>
<summary><strong>Do I need to install Nilesoft Shell separately?</strong></summary>
Not with the <strong>unified installer</strong> — it installs both Shell and Studio together. Only the standalone portable GUI <code>.exe</code> requires an existing <code>shell.dll</code> + <code>shell.exe</code> folder.
</details>

<details>
<summary><strong>I clicked Save &amp; Apply, why didn't the menu change?</strong></summary>
Hold <strong>Ctrl + Right-click</strong> on a file or folder in File Explorer to force Nilesoft Shell to reload immediately. If you just turned Shell On/Off for the first time, click <strong>Restart Explorer</strong> on the Home page.
</details>

<details>
<summary><strong>Windows SmartScreen shows a warning when running an unsigned build.</strong></summary>
Community CI builds are not yet EV code-signed. Verify you downloaded directly from this repository's GitHub Releases/Actions (all source code and build workflows are public), or build it yourself from source below.
</details>

<details>
<summary><strong>How do I go back to my original menu?</strong></summary>
Open <strong>Home → Backups &amp; Rollback</strong> and click <strong>Restore</strong> on the <code>original</code> snapshot — or click <strong>Turn Off Shell</strong> to disable it completely.
</details>

<details>
<summary><strong>I already have custom <code>.nss</code> scripts. Will Studio overwrite them?</strong></summary>
No. Studio backs up your existing <code>shell.nss</code> and <code>imports/</code> on first apply, keeps generated files strictly inside <code>imports/gui/</code>, and lets you keep hand-written files untouched inside <code>imports/custom/</code> as external modules.
</details>

---

## Building from Source

See [gui/README.md](./gui/README.md) for full details.

```bash
# 1. Frontend dev / checks (works on Windows, macOS, and Linux)
cd gui
npm install
npm run catalogs     # Re-extract JSON catalogs from ../docs, ../src, ../templates
npm run typecheck    # TypeScript strict check
npm test             # Vitest unit tests (compiler, validator, catalogs)
npm run build        # Production Vite bundle

# 2. Rust backend tests
cd src-tauri
cargo test --lib

# 3. Unified Windows Installer (on Windows with MSBuild + Rust + Node)
# First compile src/Shell.sln in Release|x64 (or ARM64), then:
cd ..
npm run build:installer
```

Automated Windows builds are configured in [.github/workflows/gui-build.yml](./.github/workflows/gui-build.yml) (`x64` & `arm64`) and [appveyor.yml](./appveyor.yml) (`x64`).

---

## Studio Screenshots

<table>
  <tr>
    <td align="center"><strong>Home &amp; Quick Controls</strong><br><img src="./screenshots/studio/home.png" alt="Nilesoft Shell Studio Home dashboard" width="460" /></td>
    <td align="center"><strong>Appearance &amp; Live Preview (Acrylic Glass)</strong><br><img src="./screenshots/studio/appearance.png" alt="Nilesoft Shell Studio Appearance editor with Acrylic Glass live preview" width="460" /></td>
  </tr>
  <tr>
    <td align="center"><strong>Drag-and-Drop Menu Builder</strong><br><img src="./screenshots/studio/menus.png" alt="Nilesoft Shell Studio Menus builder" width="460" /></td>
    <td align="center"><strong>Clean Up Windows Menu</strong><br><img src="./screenshots/studio/cleanup.png" alt="Nilesoft Shell Studio Clean Up Windows Menu page" width="460" /></td>
  </tr>
</table>

---

## Original Nilesoft Shell Screenshots

<p align="center">
  <img src="/screenshots/folder-back.png" alt="Folder background menu" />
  <img src="/screenshots/file-manage.png" alt="File management menu" /><br>
  <img src="/screenshots/view.png" alt="View menu" />
  <img src="/screenshots/edit.png" alt="Edit menu" /><br>
  <img src="/screenshots/terminal.png" alt="Terminal menu" />
  <img src="/screenshots/taskbar.png" alt="Taskbar menu" /><br>
  <img src="/screenshots/goto2.png" alt="Go to menu" />
  <img src="/screenshots/gradient.png" alt="Gradient theme" /><br>
  <img src="/screenshots/acrylic.png" alt="Acrylic theme" />
</p>

---

## Documentation, License & Upstream Credits

- **Official Nilesoft Shell Documentation:** https://nilesoft.org/docs
- **Upstream Repository:** https://github.com/moudey/Shell
- **Studio Guide:** [gui/README.md](./gui/README.md)
- **Contributing & Security:** [CONTRIBUTING.md](./CONTRIBUTING.md) · [SECURITY.md](./SECURITY.md)
- **License:** **MIT License** — see [LICENSE](./LICENSE) and [NOTICE.md](./NOTICE.md). The original `Copyright (c) Nilesoft` license is preserved intact.

### Support the Original Creator of Nilesoft Shell
If you love Shell, please support **moudey / Nilesoft**:

[![PayPal](https://img.shields.io/badge/Donate-PayPal-blue.svg)](https://www.paypal.me/nilesoft)
[![BuyMeACoffee](https://img.shields.io/badge/Donate-BuyMeACoffee-yellow.svg)](https://www.buymeacoffee.com/moudey)
