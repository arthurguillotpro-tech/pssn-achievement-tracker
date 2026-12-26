; Installateur Windows de PSSN Achievement Tracker (compilé avec NSIS, voir construire.js).
; Installation par utilisateur, sans droits administrateur, dans %LOCALAPPDATA%\Programs.
; Les mises à jour automatiques relancent cet installateur en silencieux : /S --updated --force-run.
Unicode true
SetCompressor /SOLID lzma
RequestExecutionLevel user
!include "MUI2.nsh"
!include "FileFunc.nsh"

!define NOM "PSSN Achievement Tracker"
!define EXE "PSSN Achievement Tracker.exe"
!define CLE_DESINSTALLER "Software\Microsoft\Windows\CurrentVersion\Uninstall\fr.passione.pssn-achievement-tracker"
!define ID_DEMARRAGE "Passione.PSSNAchievementTracker" ; nom de l'entrée « Lancer avec Windows » créée par l'app

Name "${NOM}"
OutFile "${SORTIE}"
InstallDir "$LOCALAPPDATA\Programs\${NOM}"
BrandingText "PSSN Achievement Tracker"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1036 "ProductName" "${NOM}"
VIAddVersionKey /LANG=1036 "FileDescription" "Installation de ${NOM}"
VIAddVersionKey /LANG=1036 "CompanyName" "Passione"
VIAddVersionKey /LANG=1036 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1036 "LegalCopyright" "Passione"

!define MUI_ICON "${ICONE}"
!define MUI_UNICON "${ICONE}"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Installer ${NOM}"
!define MUI_WELCOMEPAGE_TEXT "Tes succès Steam en direct pendant que tu joues, tes trophées, tes points et le classement entre amis.$\r$\n$\r$\nL'installation prend quelques secondes et ne demande pas de droits administrateur."
!define MUI_FINISHPAGE_TEXT "C'est installé. Au premier lancement, l'app t'aide à relier ton compte Steam."
!define MUI_ABORTWARNING_TEXT "Tu veux vraiment arrêter l'installation ?"
!define MUI_UNCONFIRMPAGE_TEXT_TOP "L'app va être retirée de ce PC. Tes données (clé, objectifs, amis) sont gardées : si tu la réinstalles, tu retrouves tout."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Lancer ${NOM}"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "French"

; L'app tourne peut-être (mise à jour, réinstallation) : on la ferme avant de remplacer ses fichiers.
!macro FERMER_APP
  nsExec::Exec 'taskkill /F /T /IM "${EXE}"'
  Sleep 800
!macroend

Section "Installation"
  !insertmacro FERMER_APP
  SetOutPath "$INSTDIR"
  RMDir /r "$INSTDIR\resources" ; pas de fichiers d'une ancienne version qui traîneraient
  File /r "${SOURCE}\*.*"
  WriteUninstaller "$INSTDIR\Desinstaller.exe"
  CreateShortCut "$DESKTOP\${NOM}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  CreateShortCut "$SMPROGRAMS\${NOM}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  ; « Programmes et fonctionnalités » de Windows
  WriteRegStr HKCU "${CLE_DESINSTALLER}" "DisplayName" "${NOM}"
  WriteRegStr HKCU "${CLE_DESINSTALLER}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${CLE_DESINSTALLER}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${CLE_DESINSTALLER}" "Publisher" "Passione"
  WriteRegStr HKCU "${CLE_DESINSTALLER}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${CLE_DESINSTALLER}" "UninstallString" '"$INSTDIR\Desinstaller.exe"'
  WriteRegStr HKCU "${CLE_DESINSTALLER}" "QuietUninstallString" '"$INSTDIR\Desinstaller.exe" /S'
  WriteRegDWORD HKCU "${CLE_DESINSTALLER}" "NoModify" 1
  WriteRegDWORD HKCU "${CLE_DESINSTALLER}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${CLE_DESINSTALLER}" "EstimatedSize" $0
  ; mise à jour silencieuse : on relance l'app tout de suite
  ${GetParameters} $R0
  ${GetOptions} $R0 "--force-run" $R1
  ${IfNot} ${Errors}
    Exec '"$INSTDIR\${EXE}"'
  ${EndIf}
SectionEnd

Section "Uninstall"
  !insertmacro FERMER_APP
  Delete "$DESKTOP\${NOM}.lnk"
  Delete "$SMPROGRAMS\${NOM}.lnk"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${ID_DEMARRAGE}"
  DeleteRegKey HKCU "${CLE_DESINSTALLER}"
  RMDir /r "$INSTDIR"
  ; tes données (%APPDATA%\${NOM}) sont gardées : une réinstallation retrouve ta config, tes épingles et tes amis
SectionEnd
