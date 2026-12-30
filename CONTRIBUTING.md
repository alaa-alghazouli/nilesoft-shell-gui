# Contributing to Nilesoft Shell Studio

Thank you for contributing to this community fork of **[Nilesoft Shell](https://github.com/moudey/Shell)**!

## Before You Start

- Keep changes focused and small.
- Respect the original **MIT License** ([LICENSE](./LICENSE) and [NOTICE.md](./NOTICE.md)) — never remove upstream copyright notices.
- Keep **Simple Mode** friendly for non-developers (plain-English copy, zero `.nss` jargon). Place advanced/scripting controls behind **Developer Mode**.
- Do not hand-edit generated files in `gui/src/catalog/`. Run `npm run catalogs` inside `gui/` after updating upstream `docs/`, `src/`, or `templates/`.

## Local Development

```bash
cd gui
npm install
npm run catalogs   # regenerate catalogs from ../docs, ../src, ../templates
npm run dev        # run frontend dev server at http://localhost:1420
npm run typecheck  # TypeScript strict check
npm test           # Vitest unit tests
npm run build      # production Vite build

cd src-tauri
cargo test --lib   # Rust compiler, validator, and schema tests
```

## Building the Unified Windows Installer

On Windows with Visual Studio Build Tools (MSBuild), Rust, Node.js, and Python:

1. Restore & compile `src/Shell.sln` in `Release|x64` (or `ARM64`).
2. Run `cd gui && npm run build:installer`.

Or push to a branch / run the **Unified Windows Installer** GitHub Actions workflow manually.

## Commit Style

Please follow Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `build:`, `chore:`) with clear scopes such as `feat(gui):`, `fix(tauri):`, or `build(installer):`.
