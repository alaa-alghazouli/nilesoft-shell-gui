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

  ; Always clear any stale temp backup before saving
  Delete "$TEMP\nilesoft-shell-gui-shell.nss.bak"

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

  ; Ensure user-editable config directories exist
  CreateDirectory "$INSTDIR\imports\gui"
  CreateDirectory "$INSTDIR\imports\custom"
  CreateDirectory "$INSTDIR\.studio"
  CreateDirectory "$INSTDIR\.backups"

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
  nsExec::ExecToLog 'icacls "$INSTDIR\.studio" /grant *S-1-5-32-545:(OI)(CI)M /T /C /L'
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
  ; Cleanly unregister COM handlers before removing files
  IfFileExists "$INSTDIR\shell.exe" 0 nss_uninst_done
    DetailPrint "Unregistering Nilesoft Shell..."
    nsExec::ExecToLog '"$INSTDIR\shell.exe" -unregister -silent'
  nss_uninst_done:
!macroend
