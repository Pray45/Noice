!macro NOICE_OFFER EXT
  WriteRegNone HKCU "Software\Classes\.${EXT}\OpenWithProgids" "Noice.Audio"
  WriteRegStr HKCU "Software\Classes\Applications\Noice.exe\SupportedTypes" ".${EXT}" ""
!macroend

!macro NOICE_WITHDRAW EXT
  DeleteRegValue HKCU "Software\Classes\.${EXT}\OpenWithProgids" "Noice.Audio"
!macroend

!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr HKCU "Software\Classes\Noice.Audio" "" "Audio file"
  WriteRegStr HKCU "Software\Classes\Noice.Audio\DefaultIcon" "" "$INSTDIR\Noice.exe,0"
  WriteRegStr HKCU "Software\Classes\Noice.Audio\shell\open" "" "Play with Noice"
  WriteRegStr HKCU "Software\Classes\Noice.Audio\shell\open\command" "" '"$INSTDIR\Noice.exe" "%1"'
  !insertmacro NOICE_OFFER "mp3"
  !insertmacro NOICE_OFFER "m4a"
  !insertmacro NOICE_OFFER "aac"
  !insertmacro NOICE_OFFER "flac"
  !insertmacro NOICE_OFFER "ogg"
  !insertmacro NOICE_OFFER "oga"
  !insertmacro NOICE_OFFER "opus"
  !insertmacro NOICE_OFFER "wav"
  !insertmacro NOICE_OFFER "webm"
  System::Call 'Shell32::SHChangeNotify(i 0x08000000, i 0x1000, i 0, i 0)'
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  !insertmacro NOICE_WITHDRAW "mp3"
  !insertmacro NOICE_WITHDRAW "m4a"
  !insertmacro NOICE_WITHDRAW "aac"
  !insertmacro NOICE_WITHDRAW "flac"
  !insertmacro NOICE_WITHDRAW "ogg"
  !insertmacro NOICE_WITHDRAW "oga"
  !insertmacro NOICE_WITHDRAW "opus"
  !insertmacro NOICE_WITHDRAW "wav"
  !insertmacro NOICE_WITHDRAW "webm"
  DeleteRegKey HKCU "Software\Classes\Noice.Audio"
  DeleteRegKey HKCU "Software\Classes\Applications\Noice.exe"
  System::Call 'Shell32::SHChangeNotify(i 0x08000000, i 0x1000, i 0, i 0)'
!macroend
