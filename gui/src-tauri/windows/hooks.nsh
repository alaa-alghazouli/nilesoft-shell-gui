; Nilesoft Shell GUI — Unified NSIS Installer Hooks
; Installs Nilesoft Shell (shell.dll, shell.exe, imports/) alongside the GUI in $INSTDIR
; (per-machine under Program Files so users cannot accidentally move or delete them).

!include "LogicLib.nsh"
!include "WinMessages.nsh"

Var IsAppUpdate

!macro NSIS_HOOK_PREINSTALL
  ; Detect whether this is an upgrade over an existing installation
  StrCpy $IsAppUpdate "0"
  ReadRegStr $R0 SHCTX "${UNINSTKEY}" "UninstallString"
  ${If} $R0 != ""
    StrCpy $IsAppUpdate "1"
  ${ElseIf} ${FileExists} "$INSTDIR\${MAINBINARYNAME}.exe"
    StrCpy $IsAppUpdate "1"
  ${EndIf}

  ; When updating an existing installation, show "Update" wording instead of "Install"
  ${If} $IsAppUpdate == "1"
    IfSilent nss_update_ui_pre_done 0
      SendMessage $HWNDPARENT ${WM_SETTEXT} 0 "STR:${PRODUCTNAME} Update"
      GetDlgItem $R1 $HWNDPARENT 1
      ${If} $R1 != 0
        SendMessage $R1 ${WM_SETTEXT} 0 "STR:Update"
      ${EndIf}
      GetDlgItem $R1 $HWNDPARENT 1037
      ${If} $R1 != 0
        SendMessage $R1 ${WM_SETTEXT} 0 "STR:Updating ${PRODUCTNAME}"
      ${EndIf}
      GetDlgItem $R1 $HWNDPARENT 1038
      ${If} $R1 != 0
        SendMessage $R1 ${WM_SETTEXT} 0 "STR:Please wait while ${PRODUCTNAME} is being updated."
      ${EndIf}
    nss_update_ui_pre_done:
    DetailPrint "Updating existing ${PRODUCTNAME} installation..."
  ${EndIf}

  ; Always clear any stale temp backups before saving
  Delete "$TEMP\nilesoft-shell-gui-shell.nss.bak"
  Delete "$TEMP\nilesoft-shell-studio-shell.nss.bak"

  ; Preserve existing user shell.nss across upgrades
  ${If} $IsAppUpdate == "1"
    IfFileExists "$INSTDIR\shell.nss" 0 nss_pre_done
      ClearErrors
      CopyFiles /SILENT "$INSTDIR\shell.nss" "$TEMP\nilesoft-shell-gui-shell.nss.bak"
    nss_pre_done:
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; Restore preserved shell.nss on upgrade only
  ${If} $IsAppUpdate == "1"
    IfFileExists "$TEMP\nilesoft-shell-gui-shell.nss.bak" 0 nss_restore_done
      ClearErrors
      CopyFiles /SILENT "$TEMP\nilesoft-shell-gui-shell.nss.bak" "$INSTDIR\shell.nss"
      IfErrors nss_restore_cleanup 0
        DetailPrint "Restored existing shell.nss."
      nss_restore_cleanup:
      Delete "$TEMP\nilesoft-shell-gui-shell.nss.bak"
    nss_restore_done:
  ${EndIf}

  ; Always clean up temp backup files (even on fresh install or failed copy)
  Delete "$TEMP\nilesoft-shell-gui-shell.nss.bak"
  Delete "$TEMP\nilesoft-shell-studio-shell.nss.bak"

  ; Ensure user-editable config directories exist
  CreateDirectory "$INSTDIR\imports\gui"
  CreateDirectory "$INSTDIR\imports\custom"
  CreateDirectory "$INSTDIR\.gui"
  CreateDirectory "$INSTDIR\.backups"

  ; Migrate legacy .studio config folder into .gui on upgrade, then delete .studio
  IfFileExists "$INSTDIR\.studio\*.*" 0 nss_legacy_dir_done
    IfFileExists "$INSTDIR\.gui\config.json" nss_legacy_remove 0
      IfFileExists "$INSTDIR\.studio\config.json" 0 nss_legacy_profiles
        CopyFiles /SILENT "$INSTDIR\.studio\config.json" "$INSTDIR\.gui\config.json"
      nss_legacy_profiles:
      IfFileExists "$INSTDIR\.studio\profiles\*.*" 0 nss_legacy_remove
        CreateDirectory "$INSTDIR\.gui\profiles"
        CopyFiles /SILENT "$INSTDIR\.studio\profiles\*.*" "$INSTDIR\.gui\profiles"
    nss_legacy_remove:
    RMDir /r "$INSTDIR\.studio"
  nss_legacy_dir_done:

  ; Remove legacy pre-rename executable and shortcuts if left behind from an older install
  Delete "$INSTDIR\Nilesoft Shell Studio.exe"
  Delete "$SMPROGRAMS\Nilesoft Shell\Nilesoft Shell Studio.lnk"
  Delete "$DESKTOP\Nilesoft Shell Studio.lnk"

  ; Remove orphaned temp/backup files left behind by interrupted updates or writes
  Delete "$INSTDIR\*.tmp"
  Delete "$INSTDIR\shell.nss.bak"
  Delete "$INSTDIR\imports\gui\*.tmp"
  Delete "$INSTDIR\.gui\*.tmp"
  Delete "$INSTDIR\.backups\*.tmp"
  RMDir /r "$TEMP\nilesoft-shell-studio-update"
  System::Call 'kernel32::SetEnvironmentVariableW(w "NSS_INSTDIR", w "$INSTDIR")'
  System::Call 'kernel32::SetEnvironmentVariableW(w "NSS_SELF_EXE", w "$EXEPATH")'
  nsExec::ExecToLog `powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -Command "$self = if ($env:NSS_SELF_EXE) { Split-Path -Parent $env:NSS_SELF_EXE } else { '' }; Get-ChildItem -LiteralPath $env:TEMP -Filter 'nilesoft-shell-gui-update-*' -Directory -ErrorAction SilentlyContinue | Where-Object { $_.FullName -ne $self } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue; if ($env:NSS_INSTDIR) { $imp = Join-Path $env:NSS_INSTDIR 'imports'; if (Test-Path -LiteralPath $imp) { Get-ChildItem -LiteralPath $imp -Filter '.restore-*.tmp' -Directory -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue } }"`

  ; Grant BUILTIN\Users (*S-1-5-32-545) Modify access ONLY on config files/folders
  ; so Save & Apply works without UAC while shell.dll and shell.exe stay protected.
  ; /L prevents icacls from following symlinks or junctions.
  IfFileExists "$INSTDIR\shell.nss" 0 nss_acl_nss_done
    nsExec::ExecToLog 'icacls "$INSTDIR\shell.nss" /grant *S-1-5-32-545:M /C /L'
  nss_acl_nss_done:
  IfFileExists "$INSTDIR\shell.log" 0 nss_acl_log_done
    nsExec::ExecToLog 'icacls "$INSTDIR\shell.log" /grant *S-1-5-32-545:M /C /L'
  nss_acl_log_done:
  nsExec::ExecToLog 'icacls "$INSTDIR\imports\gui" /grant *S-1-5-32-545:(OI)(CI)M /T /C /L'
  nsExec::ExecToLog 'icacls "$INSTDIR\imports\custom" /grant *S-1-5-32-545:(OI)(CI)M /T /C /L'
  nsExec::ExecToLog 'icacls "$INSTDIR\.gui" /grant *S-1-5-32-545:(OI)(CI)M /T /C /L'
  nsExec::ExecToLog 'icacls "$INSTDIR\.backups" /grant *S-1-5-32-545:(OI)(CI)M /T /C /L'

  ; Reflect completed update wording when upgrading an existing install
  ${If} $IsAppUpdate == "1"
    IfSilent nss_update_ui_post_done 0
      GetDlgItem $R1 $HWNDPARENT 1037
      ${If} $R1 != 0
        SendMessage $R1 ${WM_SETTEXT} 0 "STR:Update Complete"
      ${EndIf}
      GetDlgItem $R1 $HWNDPARENT 1038
      ${If} $R1 != 0
        SendMessage $R1 ${WM_SETTEXT} 0 "STR:${PRODUCTNAME} has been updated successfully."
      ${EndIf}
    nss_update_ui_post_done:
  ${EndIf}

  ; Leave Windows Explorer and default context menus untouched on install.
  ; Users can enable and customize Nilesoft Shell from Nilesoft Shell GUI when ready.
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ; Cleanly unregister COM handlers and Win11 TreatAs override before removing files
  IfFileExists "$INSTDIR\shell.exe" 0 nss_uninst_done
    DetailPrint "Unregistering Nilesoft Shell..."
    nsExec::ExecToLog '"$INSTDIR\shell.exe" -unregister -treat-off -silent'
  nss_uninst_done:

  ; Always remove leftover temp update artifacts and orphaned staging files
  Delete "$TEMP\nilesoft-shell-gui-shell.nss.bak"
  Delete "$TEMP\nilesoft-shell-studio-shell.nss.bak"
  Delete "$INSTDIR\*.tmp"
  Delete "$INSTDIR\shell.nss.bak"
  Delete "$INSTDIR\imports\gui\*.tmp"
  Delete "$INSTDIR\.gui\*.tmp"
  Delete "$INSTDIR\.backups\*.tmp"
  RMDir /r "$TEMP\nilesoft-shell-studio-update"
  System::Call 'kernel32::SetEnvironmentVariableW(w "NSS_INSTDIR", w "$INSTDIR")'
  System::Call 'kernel32::SetEnvironmentVariableW(w "NSS_SELF_EXE", w "$EXEPATH")'
  System::Call 'kernel32::SetEnvironmentVariableW(w "NSS_DOCS_DIR", w "$DOCUMENTS")'
  nsExec::ExecToLog `powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -Command "$self = if ($env:NSS_SELF_EXE) { Split-Path -Parent $env:NSS_SELF_EXE } else { '' }; Get-ChildItem -LiteralPath $env:TEMP -Filter 'nilesoft-shell-gui-update-*' -Directory -ErrorAction SilentlyContinue | Where-Object { $_.FullName -ne $self } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue; if ($env:NSS_INSTDIR) { $imp = Join-Path $env:NSS_INSTDIR 'imports'; if (Test-Path -LiteralPath $imp) { Get-ChildItem -LiteralPath $imp -Filter '.restore-*.tmp' -Directory -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue } }"`

  ; Skip interactive data-wipe prompt during silent uninstalls (used by in-place upgrades)
  IfSilent nss_uninst_data_done 0
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON1 "Do you want to keep a backup of your custom menus and settings in Documents\Nilesoft Shell Backups before uninstalling?$\r$\n$\r$\nYes — Save backup and remove all other app data$\r$\nNo — Remove everything with nothing left behind" IDYES nss_uninst_backup IDNO nss_uninst_wipe

    nss_uninst_backup:
      DetailPrint "Saving user custom data backup to Documents\Nilesoft Shell Backups..."
      nsExec::ExecToLog `powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -Command "$ts = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'; $dst = Join-Path (Join-Path $env:NSS_DOCS_DIR 'Nilesoft Shell Backups') $ts; $src = $env:NSS_INSTDIR; $items = @('shell.nss', '.gui', 'imports\custom', '.backups'); $copied = $false; foreach ($rel in $items) { $p = Join-Path $src $rel; if (Test-Path -LiteralPath $p) { $target = Join-Path $dst $rel; $parent = Split-Path -Parent $target; New-Item -ItemType Directory -Force -Path $parent | Out-Null; Copy-Item -LiteralPath $p -Destination $target -Recurse -Force -ErrorAction SilentlyContinue; $copied = $true } }; if ($copied) { Write-Output ('Saved backup to: ' + $dst) }"`

    nss_uninst_wipe:
      DetailPrint "Removing all application data, caches, and legacy files..."
      ; Remove user/config data inside $INSTDIR
      Delete "$INSTDIR\shell.nss"
      Delete "$INSTDIR\shell.log"
      Delete "$INSTDIR\Nilesoft Shell Studio.exe"
      RMDir /r "$INSTDIR\.gui"
      RMDir /r "$INSTDIR\.studio"
      RMDir /r "$INSTDIR\.backups"
      RMDir /r "$INSTDIR\imports\gui"
      RMDir /r "$INSTDIR\imports\custom"

      ; Remove WebView2 / AppData caches (current and legacy pre-rename identifiers)
      RMDir /r "$LOCALAPPDATA\org.nilesoft.shell-gui"
      RMDir /r "$APPDATA\org.nilesoft.shell-gui"
      RMDir /r "$LOCALAPPDATA\org.nilesoft.shell-studio"
      RMDir /r "$APPDATA\org.nilesoft.shell-studio"

      ; Remove legacy shortcuts
      Delete "$SMPROGRAMS\Nilesoft Shell\Nilesoft Shell Studio.lnk"
      Delete "$DESKTOP\Nilesoft Shell Studio.lnk"
  nss_uninst_data_done:
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ; Remove remaining empty folders after Tauri finishes removing installed binaries
  RMDir "$INSTDIR\imports"
  RMDir "$INSTDIR"
  RMDir "$SMPROGRAMS\Nilesoft Shell"
!macroend
