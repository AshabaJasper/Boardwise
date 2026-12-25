!macro customInstall
  IfFileExists "$DESKTOP\Boardwise.lnk" skipBoardwiseShortcut
    CreateShortcut "$DESKTOP\Boardwise.lnk" "$appExe" "" "$appExe" 0 SW_SHOWNORMAL "" "Study chess with Boardwise"
    WinShell::SetLnkAUMI "$DESKTOP\Boardwise.lnk" "${APP_ID}"
  skipBoardwiseShortcut:
!macroend
