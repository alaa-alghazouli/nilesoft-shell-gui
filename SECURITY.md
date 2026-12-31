# Security Policy

## Reporting a Vulnerability

If you discover a security issue in **Nilesoft Shell GUI** (`gui/`), the unified Windows installer (`hooks.nsh`), or this fork's build workflows:

- Please open a **private** security advisory via GitHub's **Security → Advisories → Report a vulnerability** page on this repository, rather than a public issue.
- For vulnerabilities in the upstream core **Nilesoft Shell** (`shell.dll` / `shell.exe`), please also notify the upstream maintainer at **[moudey/Shell](https://github.com/moudey/Shell)**.

## Scope & Transparency

- The unified installer requests Administrator privileges (UAC) solely to install into `C:\Program Files\Nilesoft Shell GUI`, scope Modify permissions on user-editable config directories (`shell.nss`, `imports\gui`, `imports\custom`, `.gui`, `.backups`), and register/unregister Nilesoft Shell COM extensions via `shell.exe`.
- Nilesoft Shell GUI does **not** perform DLL injection itself or collect telemetry.
- All release installers are built publicly with SHA256 checksums published in each release's notes.

## Code Signing Policy

Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

- **Signed artifacts:** Official Windows CI builds of `shell.dll`, `shell.exe`, `nilesoft-shell-gui.exe`, and the unified NSIS installer `.exe` (both `x64` and `arm64`).
- **Build provenance:** Signed binaries are produced exclusively on GitHub-hosted runners by [`.github/workflows/gui-build.yml`](.github/workflows/gui-build.yml). Developer-machine builds are never signed.
- **Team roles:**
  - **Committers & Reviewers:** `@alaa-alghazouli`
  - **Approvers:** `@alaa-alghazouli`
- **Verification:** Right-click any downloaded `.exe` → **Properties → Digital Signatures** (or run `Get-AuthenticodeSignature .\<file>.exe | Format-List Status, SignerCertificate` in PowerShell) to confirm a `Valid` signature issued to **SignPath Foundation**.
- See [`docs/signpath.md`](docs/signpath.md) for the CI integration and artifact configuration details.
