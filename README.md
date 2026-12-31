<p align="center">
  <img src="./gui/src-tauri/icons/128x128@2x.png" alt="Nilesoft Shell Logo" width="96" />
</p>

<h1 align="center">Nilesoft Shell GUI</h1>

<p align="center">
  A visual Windows app and installer for <a href="https://nilesoft.org">Nilesoft Shell</a>.<br>
  Customize your File Explorer right-click menu without editing <code>.nss</code> scripts.
</p>

<p align="center">
  <a href="https://github.com/alaa-alghazouli/nilesoft-shell-gui/actions/workflows/gui-build.yml"><img src="https://github.com/alaa-alghazouli/nilesoft-shell-gui/actions/workflows/gui-build.yml/badge.svg" alt="Build Status" /></a>
  <a href="../../releases"><img src="https://img.shields.io/github/v/release/alaa-alghazouli/nilesoft-shell-gui?include_prereleases&label=Release" alt="Latest Release" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/Windows-10%20%2F%2011%20(x64%20%26%20ARM64)-0078D6.svg" alt="Windows 10/11" />
</p>

> Unofficial community fork of [moudey/Shell](https://github.com/moudey/Shell). It is not affiliated with or endorsed by Nilesoft. See [NOTICE.md](./NOTICE.md) and [LICENSE](./LICENSE) for credits and MIT license details.

<table align="center">
  <tr>
    <td align="center"><img src="./screenshots/studio/home.png" alt="Nilesoft Shell GUI Home screen" width="440" /><br><sub>Home &amp; Quick Controls</sub></td>
    <td align="center"><img src="./screenshots/studio/appearance.png" alt="Nilesoft Shell GUI Appearance editor" width="440" /><br><sub>Appearance &amp; Live Preview</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="./screenshots/studio/menus.png" alt="Nilesoft Shell GUI Menu builder" width="440" /><br><sub>Menu Builder</sub></td>
    <td align="center"><img src="./screenshots/studio/cleanup.png" alt="Nilesoft Shell GUI Clean Up page" width="440" /><br><sub>Clean Up Windows Menu</sub></td>
  </tr>
</table>

## What it does

[Nilesoft Shell](https://nilesoft.org) is a great Windows context menu tool, though setting it up normally means writing `.nss` config files by hand. This app wraps it in a straightforward desktop UI and bundles everything in one installer.

- **Safe on first install:** Installing the app leaves your default Windows right-click menu alone. Nothing is added, hidden, renamed, or reordered until you turn Shell on and change it yourself.
- **Live menu preview:** Keep a preview panel open on the left across every tab and switch between all 29 Windows context menu spots (files, folders, desktop, drives, Recycle Bin, taskbar, Win+X, titlebar, and more).
- **Visual menu builder:** Drag and drop menus, items, separators, and loops. Pick from 11 action types (copy/move files, create files, open apps/folders/URLs, run Terminal or PowerShell, built-in commands, clipboard actions, multi-step commands, or raw expressions) and filter by all 29 Windows object types, file extensions, or Shift/Ctrl/Alt keys.
- **Menu cleanup:** Toggle 17 common Windows clutter rules on or off, or write your own rules to hide, remove, rename, move, or add icons to existing items.
- **Themes, icons, and languages:** Choose from 9 app themes (including glassy dark options like Midnight Glass, Emerald Glass, Nord Frost, and Aurora Glass) and 25 context menu presets (starting on System Default), tweak blur/acrylic/mica/tabbed backgrounds, colors, gradients, borders, shadows, and fonts, browse 100 recolorable SVGs and 666 `Shell.ttf` glyphs, extract `.exe`/`.dll` icons, and switch between 16 language packs.
- **Built-in updates:** Automatically checks GitHub Releases (Stable or Beta/Latest builds), verifies SHA-256 checksums, downloads with live progress, and updates and restarts in one click.
- **Backups and profiles:** Saves a timestamped backup in `.backups/` before every apply so you can restore anytime, and lets you switch between saved setups.
- **Developer Mode (optional):** Turn it on in Settings for raw `.nss` diff previews, a CodeMirror 6 editor for `imports/custom/` files, variables, loops, all 22 function namespaces, logs, screenshots, and registry diagnostics.

## Install

1. Download the `x64` or `arm64` `.exe` installer from [GitHub Releases](../../releases).
2. Run the installer. It installs Nilesoft Shell (`shell.dll`, `shell.exe`, `imports/`) and the GUI together in `C:\Program Files\Nilesoft Shell GUI`. Existing `shell.nss` configs are preserved on upgrades, and the installer shows Update wording when upgrading.
3. Open **Nilesoft Shell GUI** from the Start Menu (**Nilesoft Shell** folder).
4. Make the changes you want, turn Shell **On** from the **Home** page, and click **Save & Apply**.
5. Hold `Ctrl` and right-click in File Explorer to reload your menu right away.

**Requirements:** Windows 10 or 11 (`x64` or `ARM64`). WebView2 Runtime is installed automatically if your system doesn't already have it.

**Uninstall:** Remove **Nilesoft Shell GUI** from **Windows Settings → Apps → Installed apps**. The uninstaller runs `shell.exe -unregister -silent` first to restore the standard Windows menu.

## How configs are saved

Editing `.nss` scripts by hand and parsing them back into forms breaks easily, so the app writes one way:

```text
GUI settings -> .studio/config.json -> Rust NSS compiler -> shell.nss + imports/gui/*.nss
```

Files inside `imports/custom/` are never overwritten. Only `shell.nss`, `imports\gui`, `imports\custom`, `.studio`, and `.backups` grant Modify access to standard users, so **Save & Apply** works without admin prompts while `shell.dll` and `shell.exe` stay protected.

Catalog data in `gui/src/catalog/` is generated straight from `docs/`, `src/`, and `templates/` with [gui/scripts/generate_catalogs.py](./gui/scripts/generate_catalogs.py).

## Common questions

<details>
<summary>Do I need to install Nilesoft Shell separately?</summary>
No. The installer includes both Nilesoft Shell and the GUI. If you already have Nilesoft Shell in another folder, you can point to it in <strong>Settings → Custom Shell Install Directory</strong>.
</details>

<details>
<summary>I clicked Save &amp; Apply, why didn't my right-click menu change yet?</summary>
Hold <strong>Ctrl</strong> and right-click a file or folder in Explorer to force a reload. If you just turned Shell on or off, click <strong>Restart Explorer</strong> on the Home page.
</details>

<details>
<summary>Will this overwrite my existing <code>.nss</code> scripts?</summary>
No. Your original <code>shell.nss</code> and <code>imports/</code> are backed up before the first apply. Generated files stay in <code>imports/gui/</code>, and your own scripts stay untouched in <code>imports/custom/</code>.
</details>

<details>
<summary>How do I go back to the default Windows menu?</summary>
Click <strong>Turn Off Shell</strong> on the Home page, or restore the <code>original</code> snapshot under <strong>Backups</strong>.
</details>

<details>
<summary>Why does Windows SmartScreen warn about the installer?</summary>
Community CI builds aren't code-signed with an EV certificate yet. Make sure you download from this repo's GitHub Releases, or build it yourself below.
</details>

## Build from source

See [gui/README.md](./gui/README.md) for layout details.

```bash
# Frontend checks and build (Windows, macOS, or Linux)
cd gui
npm install
npm run catalogs     # regenerate JSON catalogs from ../docs, ../src, ../templates
npm run typecheck
npm test
npm run build

# Rust tests
cd src-tauri
cargo test --lib

# Full Windows installer (Windows with MSBuild, Rust, Node.js, and Python)
# Build src/Shell.sln in Release|x64 (or ARM64) first, then:
cd ..
npm run build:installer
```

CI builds run in [.github/workflows/gui-build.yml](./.github/workflows/gui-build.yml) (`x64` and `arm64`) and [appveyor.yml](./appveyor.yml) (`x64`).

<details>
<summary>Original Nilesoft Shell screenshots</summary>
<p align="center">
  <img src="./screenshots/folder-back.png" alt="Folder background menu" />
  <img src="./screenshots/file-manage.png" alt="File management menu" /><br>
  <img src="./screenshots/view.png" alt="View menu" />
  <img src="./screenshots/edit.png" alt="Edit menu" /><br>
  <img src="./screenshots/terminal.png" alt="Terminal menu" />
  <img src="./screenshots/taskbar.png" alt="Taskbar menu" /><br>
  <img src="./screenshots/goto2.png" alt="Go to menu" />
  <img src="./screenshots/gradient.png" alt="Gradient theme" /><br>
  <img src="./screenshots/acrylic.png" alt="Acrylic theme" />
</p>
</details>

## Links and credits

- Upstream Nilesoft Shell: [github.com/moudey/Shell](https://github.com/moudey/Shell) · [nilesoft.org/docs](https://nilesoft.org/docs)
- Project docs: [gui/README.md](./gui/README.md) · [CONTRIBUTING.md](./CONTRIBUTING.md) · [SECURITY.md](./SECURITY.md)
- License: [MIT](./LICENSE) (original `Copyright (c) Nilesoft` preserved; see [NOTICE.md](./NOTICE.md))

If you enjoy Nilesoft Shell, consider supporting its creator, **moudey**:

[![PayPal](https://img.shields.io/badge/Donate-PayPal-blue.svg)](https://www.paypal.me/nilesoft)
[![BuyMeACoffee](https://img.shields.io/badge/Donate-BuyMeACoffee-yellow.svg)](https://www.buymeacoffee.com/moudey)
