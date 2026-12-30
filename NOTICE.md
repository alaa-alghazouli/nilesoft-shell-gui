# Attribution & Third-Party Notice

This repository is an **independent community fork** of **[Nilesoft Shell](https://github.com/moudey/Shell)** (`https://nilesoft.org`), originally created and maintained by **Nilesoft (moudey)**.

> **Unofficial Fork Disclaimer:** Nilesoft Shell Studio is **not** an official product of Nilesoft and is not affiliated with, sponsored by, or endorsed by Nilesoft. Official Nilesoft Shell releases, documentation, and support live at [nilesoft.org](https://nilesoft.org) and [github.com/moudey/Shell](https://github.com/moudey/Shell).

## License

Both the upstream **Nilesoft Shell** project and the **Nilesoft Shell Studio** companion GUI (`gui/`) are distributed under the **MIT License**.

The full original copyright and permission notice is preserved unchanged in [LICENSE](./LICENSE):

```text
MIT License
Copyright (c) Nilesoft
```

## Reused Upstream Assets

The companion GUI generates catalogs and reuses assets directly from this repository under the same MIT License:

- `src/shared/Resource/Shell.ttf` (copied to `gui/public/fonts/Shell.ttf`)
- `src/shared/Resource/main.ico` (copied to `gui/src-tauri/icons/icon.ico`)
- `src/bin/imports/images.nss`, `src/bin/imports/lang/*`, `src/shared/FileSystemObjects.h`, `templates/themes/*.shl`, `templates/glyphs.shl`, and `docs/` (extracted into `gui/src/catalog/*.json` via `gui/scripts/generate_catalogs.py`)

## Key Open-Source Dependencies in `gui/`

- **Tauri v2** (MIT / Apache-2.0) — native desktop shell and Windows WebView2 integration
- **React 19** (MIT) & **TypeScript** (Apache-2.0) — frontend UI
- **Tailwind CSS v4** (MIT) — styling
- **Lucide Icons** (ISC) — UI iconography
- **`@dnd-kit`** (MIT) — accessible drag-and-drop menu reordering
- **CodeMirror 6** (MIT) — lazy-loaded `.nss` editor (Developer Mode only)
- **Serde / Tokio / Chrono / Base64 / `windows-sys`** (MIT / Apache-2.0) — Rust backend

## Supporting Upstream

If you find Nilesoft Shell valuable, please consider supporting the original creator:

- PayPal: https://www.paypal.me/nilesoft
- Buy Me a Coffee: https://www.buymeacoffee.com/moudey
