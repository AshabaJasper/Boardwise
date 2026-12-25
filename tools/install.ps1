$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$version = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
$installer = Join-Path $root "release\Boardwise-Setup-$version.exe"
$expected = Join-Path $env:LOCALAPPDATA 'Programs\boardwise\Boardwise.exe'
$desktop = [Environment]::GetFolderPath('DesktopDirectory')
$menu = [Environment]::GetFolderPath('Programs')
$wsh = New-Object -ComObject WScript.Shell
$link = Join-Path $desktop 'Boardwise.lnk'
$start = Join-Path $menu 'Boardwise.lnk'
if (!(Test-Path -LiteralPath $installer -PathType Leaf)) { throw 'Build the installer before installing.' }
if ((Test-Path -LiteralPath $start) -and $wsh.CreateShortcut($start).TargetPath -ne $expected) {
  throw 'An unrelated Start menu shortcut already has this name. Nothing was changed.'
}
if ((Test-Path -LiteralPath (Split-Path -Parent $expected)) -and
    (!(Test-Path -LiteralPath $expected) -or (Get-Item -LiteralPath $expected).VersionInfo.ProductName -ne 'Boardwise')) {
  throw 'The installation directory is already in use by something else.'
}
if (Get-Process -Name Boardwise -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $expected }) {
  throw 'Close the installed Boardwise first.'
}
$setup = Start-Process -FilePath $installer -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
if ($setup.ExitCode -ne 0) { throw "Installer returned $($setup.ExitCode)" }
if (!(Test-Path -LiteralPath $expected)) { throw 'Windows did not find the expected per-user executable.' }
$n = 1
while ((Test-Path -LiteralPath $link) -and $wsh.CreateShortcut($link).TargetPath -ne $expected) {
  $n++
  $link = Join-Path $desktop "Boardwise ($n).lnk"
}
if (!(Test-Path -LiteralPath $link)) {
  $shortcut = $wsh.CreateShortcut($link)
  $shortcut.TargetPath = $expected
  $shortcut.WorkingDirectory = Split-Path -Parent $expected
  $shortcut.IconLocation = "$expected,0"
  $shortcut.Description = 'Study chess with Boardwise'
  $shortcut.Save()
}
$done = $wsh.CreateShortcut($link)
if ($done.TargetPath -ne $expected) { throw 'The link was not created for this installation.' }
[PSCustomObject]@{ Shortcut=$link; Application=$done.TargetPath; Icon=$done.IconLocation; Arguments=$done.Arguments; Installer=$installer } | Format-List
