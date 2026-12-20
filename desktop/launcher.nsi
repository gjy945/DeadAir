Unicode true
RequestExecutionLevel user
SilentInstall silent
Name "Dead Air"
Icon "${ICON}"
VIProductVersion "${GAME_VERSION}.0"
VIAddVersionKey "ProductName" "Dead Air"
VIAddVersionKey "FileDescription" "失频 · Dead Air"
VIAddVersionKey "FileVersion" "${GAME_VERSION}"
VIAddVersionKey "ProductVersion" "${GAME_VERSION}"
VIAddVersionKey "LegalCopyright" "Dead Air"
OutFile "${OUTPUT}"
SetCompressor zlib
SetCompress auto
Section
  StrCpy $0 "$LOCALAPPDATA\DeadAir\${BUILD}"
  IfFileExists "$0\ready" launch
  SetOutPath "$0"
  ClearErrors
  File /r "${SOURCE}\*.*"
  IfErrors failed
  FileOpen $1 "$0\ready" w
  FileWrite $1 "${BUILD}"
  FileClose $1
launch:
  SetOutPath "$0"
  Exec '"$0\DeadAir.exe"'
  IfErrors failed
  Quit
failed:
  MessageBox MB_ICONSTOP "Dead Air could not start. Check free space and file access."
  SetErrorLevel 1
SectionEnd
