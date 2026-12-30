; Nilesoft Shell Studio — Unified NSIS Installer Hooks
; Installs Nilesoft Shell (shell.dll, shell.exe, imports/) alongside Studio in $INSTDIR
; (per-machine under Program Files so users cannot accidentally move or delete them).

!macro NSIS_HOOK_PREINSTALL
  ; Preserve existing user shell.nss across upgrades
  IfFileExists "$INSTDIR\shell.nss" 0 nss_pre_done
    CopyFiles /SILENT "$INSTDIR\shell.nss" "$TEMP\nilesoft-shell-studio-shell.nss.bak"
  nss_pre_done:
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; Restore preserved shell.nss on upgrade
  IfFileExists "$TEMP\nilesoft-shell-studio-shell.nss.bak" 0 nss_restore_done
    CopyFiles /SILENT "$TEMP\nilesoft-shell-studio-shell.nss.bak" "$INSTDIR\shell.nss"
    Delete "$TEMP\nilesoft-shell-studio-shell.nss.bak"
  nss_restore_done:

  ; Ensure user-editable config directories exist
  CreateDirectory "$INSTDIR\imports\gui"
  CreateDirectory "$INSTDIR\imports\custom"
  CreateDirectory "$INSTDIR\.studio"
  CreateDirectory "$INSTDIR\.backups"

  ; Grant BUILTIN\Users (*S-1-5-32-545) Modify access ONLY on config files/folders
  ; so Save & Apply works without UAC while shell.dll and shell.exe stay protected.
  IfFileExists "$INSTDIR\shell.nss" 0 nss_acl_nss_done
    nsExec::ExecToLog 'icacls "$INSTDIR\shell.nss" /grant *S-1-5-32-545:M /C'
  nss_acl_nss_done:
  nsExec::ExecToLog 'icacls "$INSTDIR\imports\gui" /grant *S-1-5-32-545:(OI)(CI)M /T /C'
  nsExec::ExecToLog 'icacls "$INSTDIR\imports\custom" /grant *S-1-5-32-545:(OI)(CI)M /T /C'
  nsExec::ExecToLog 'icacls "$INSTDIR\.studio" /grant *S-1-5-32-545:(OI)(CI)M /T /C'
  nsExec::ExecToLog 'icacls "$INSTDIR\.backups" /grant *S-1-5-32-545:(OI)(CI)M /T /C'

  ; Register Nilesoft Shell COM extensions + Win11 classic context menu override
  IfFileExists "$INSTDIR\shell.exe" 0 nss_post_done
    DetailPrint "Registering Nilesoft Shell..."
    nsExec::ExecToLog '"$INSTDIR\shell.exe" -register -treat -silent'
    IfSilent nss_post_done 0
    MessageBox MB_YESNO|MB_ICONQUESTION "Nilesoft Shell has been installed and registered.$\r$\n$\r$\nRestart Windows Explorer now to activate your new right-click menu?" IDNO nss_post_done
      nsExec::ExecToLog '"$INSTDIR\shell.exe" -restart -silent'
  nss_post_done:
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ; Cleanly unregister COM handlers before removing files
  IfFileExists "$INSTDIR\shell.exe" 0 nss_uninst_done
    DetailPrint "Unregistering Nilesoft Shell..."
    nsExec::ExecToLog '"$INSTDIR\shell.exe" -unregister -silent'
  nss_uninst_done:
!macroend
