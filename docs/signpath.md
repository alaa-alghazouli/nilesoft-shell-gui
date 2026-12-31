# SignPath Foundation Code Signing Setup

[`.github/workflows/gui-build.yml`](../.github/workflows/gui-build.yml) is pre-wired for fully automated Windows Authenticode signing via **SignPath Foundation** (`SignPath/github-action-submit-signing-request@v3`, pinned to commit SHA `f6fab66967157cd0cb21458b70a4dcf0d0c273eb`).

Until the SignPath secrets and variables below are added to GitHub, CI safely builds unsigned installers with no errors.

## 1. One-Time Onboarding Checklist

1. Apply at [signpath.org](https://signpath.org/) for an Open Source project subscription pointing to `https://github.com/alaa-alghazouli/nilesoft-shell-gui` and referencing [`SECURITY.md`](../SECURITY.md#code-signing-policy).
2. In SignPath, create your project and connect it to the GitHub repository (Trusted Build System: **GitHub Actions**).
3. Create **two** Artifact Configurations in SignPath using the exact XML below:
   - Slug: `binaries`
   - Slug: `installer`
4. Configure Signing Policies:
   - `test-signing` (used automatically on `main` rolling builds — uses a SignPath test certificate)
   - `release-signing` (used automatically on `v*` tagged releases — uses the SignPath Foundation trusted certificate)
5. Create a SignPath CI submitter user/API token authorized for both policies.
6. In GitHub **Settings → Secrets and variables → Actions**, add:

| Kind | Name | Required | Default / Notes |
| --- | --- | --- | --- |
| Secret | `SIGNPATH_API_TOKEN` | Yes | API token for the SignPath CI submitter user |
| Variable | `SIGNPATH_ORGANIZATION_ID` | Yes | SignPath organization GUID |
| Variable | `SIGNPATH_PROJECT_SLUG` | Yes | Project slug in SignPath |
| Variable | `SIGNPATH_RELEASE_POLICY_SLUG` | No | Defaults to `release-signing` (used on `v*` tags) |
| Variable | `SIGNPATH_TEST_POLICY_SLUG` | No | Defaults to `test-signing` (used on `main`) |
| Variable | `SIGNPATH_BINARIES_CONFIG_SLUG` | No | Defaults to `binaries` |
| Variable | `SIGNPATH_INSTALLER_CONFIG_SLUG` | No | Defaults to `installer` |

> **Note:** SignPath Foundation verifies that release builds run on GitHub-hosted runners and may require manual approval for `release-signing` in the SignPath dashboard unless automated approval is configured for your trusted branch/ruleset.

## 2. Artifact Configuration XML

### `binaries` (`shell.dll`, `shell.exe`, `nilesoft-shell-gui.exe`)

```xml
<artifact-configuration xmlns="http://signpath.io/artifact-configuration/v1"
                        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
                        xsi:schemaLocation="http://signpath.io/artifact-configuration/v1 https://app.signpath.io/Web/artifact-configuration/v1.xsd">
  <zip-file>
    <pe-file path="shell.dll">
      <authenticode-sign/>
    </pe-file>
    <pe-file path="shell.exe">
      <authenticode-sign/>
    </pe-file>
    <pe-file path="nilesoft-shell-gui.exe">
      <authenticode-sign/>
    </pe-file>
  </zip-file>
</artifact-configuration>
```

### `installer` (Unified NSIS `.exe`)

```xml
<artifact-configuration xmlns="http://signpath.io/artifact-configuration/v1"
                        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
                        xsi:schemaLocation="http://signpath.io/artifact-configuration/v1 https://app.signpath.io/Web/artifact-configuration/v1.xsd">
  <zip-file>
    <pe-file path="*.exe" max-matches="1">
      <authenticode-sign/>
    </pe-file>
  </zip-file>
</artifact-configuration>
```

## 3. What the Workflow Does When Enabled

1. Builds `shell.dll` + `shell.exe` (MSBuild) and `nilesoft-shell-gui.exe` (`npx tauri build --no-bundle`).
2. Uploads those three files as a 1-day artifact (`unsigned-binaries-<arch>`) and submits them to SignPath (`binaries`).
3. Verifies every returned file with `Get-AuthenticodeSignature` and copies them back into place.
4. Runs `npx tauri bundle --bundles nsis` to package the signed binaries into the installer `.exe`.
5. Uploads the installer (`unsigned-installer-<arch>`), submits it to SignPath (`installer`), verifies its Authenticode signature, and publishes it with matching SHA256 checksums.
