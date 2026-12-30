# Security Policy

## Reporting a Vulnerability

If you discover a security issue in **Nilesoft Shell Studio** (`gui/`), the unified Windows installer (`hooks.nsh`), or this fork's build workflows:

- Please open a **private** security advisory via GitHub's **Security → Advisories → Report a vulnerability** page on this repository, rather than a public issue.
- For vulnerabilities in the upstream core **Nilesoft Shell** (`shell.dll` / `shell.exe`), please also notify the upstream maintainer at **[moudey/Shell](https://github.com/moudey/Shell)**.

## Scope & Transparency

- The unified installer requests Administrator privileges (UAC) solely to install into `C:\Program Files\Nilesoft Shell Studio`, scope Modify permissions on user-editable config directories (`shell.nss`, `imports\gui`, `imports\custom`, `.studio`, `.backups`), and register/unregister Nilesoft Shell COM extensions via `shell.exe`.
- Studio does **not** perform DLL injection itself or collect telemetry.
- All release installers are built publicly in GitHub Actions with `SHA256SUMS.txt` checksums published alongside every tagged release.
