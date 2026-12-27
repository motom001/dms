$ErrorActionPreference = 'Continue'
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Force out | Out-Null
Start-Transcript out\transcript.txt
(Get-CimInstance Win32_OperatingSystem).Caption + ' ' + [Environment]::OSVersion.Version
"Session $((Get-Process -Id $PID).SessionId) interactive=$([Environment]::UserInteractive)"
Get-Service WebClient | Format-List Name, Status, StartType
Set-Service WebClient -StartupType Manual; Start-Service WebClient; Get-Service WebClient | Format-List Status
Add-Content "$env:windir\System32\drivers\etc\hosts" "`n127.0.0.1 ablago.example.org"
reg add 'HKLM\SOFTWARE\Policies\Microsoft\Windows\OOBE' /v DisablePrivacyExperience /t REG_DWORD /d 1 /f
Get-Process | Where-Object MainWindowTitle | Format-Table Name, MainWindowTitle
Get-Process WWAHost, CloudExperienceHost*, UserOOBEBroker, WindowsTerminal, SecurityHealth* -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Process node -ArgumentList 'server.mjs' -WindowStyle Hidden -RedirectStandardError out\node.txt
Start-Sleep 3
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
function Shot($n) { try { $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object Drawing.Bitmap $b.Width, $b.Height; [Drawing.Graphics]::FromImage($i).CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save("$PSScriptRoot\out\$n.png") } catch { "shot $n failed: $_" } }
$sh = New-Object -ComObject Shell.Application
$ws = New-Object -ComObject WScript.Shell
function Windows() { @($sh.Windows()) | ForEach-Object { "  window: $($_.LocationName) | $($_.LocationURL)" } }
function CloseAll() { @($sh.Windows()) | ForEach-Object { try { $_.Quit() } catch {} }; Start-Sleep 1 }
# shortcut written by Windows itself, as a reference
$l = $ws.CreateShortcut("$PSScriptRoot\reference.lnk"); $l.TargetPath = '\\localhost@8080\DavWWWRoot\webdav\Kontakte\Fachbetrieb Müller'; $l.Save()
Copy-Item reference.lnk out\
foreach ($h in 'localhost', 'ablago.example.org') {
  "==== $h"
  net use Z: "\\$h@8080\DavWWWRoot\webdav" 2>&1
  Get-ChildItem Z:\Heizung | Format-Table Mode, Length, Name | Out-String
  foreach ($f in Get-ChildItem Z:\Heizung -Filter *.lnk) {
    $t = $ws.CreateShortcut($f.FullName)
    "-- $($f.Name): target='$($t.TargetPath)' icon='$($t.IconLocation)'"
  }
  Start-Process explorer.exe 'Z:\Heizung'; Start-Sleep 8; Shot "$h-folder"; Windows
  $folder = $sh.NameSpace('Z:\Heizung')
  foreach ($i in @($folder.Items())) { "  item: $($i.Name) | type=$($i.Type) link=$($i.IsLink) folder=$($i.IsFolder)" }
  CloseAll
  foreach ($f in (Get-ChildItem Z:\Heizung | Where-Object Name -match '^(C|E|F|G|R|X|Y) ')) {
    "-- open $($f.Name)"
    Start-Process explorer.exe 'Z:\Heizung'; Start-Sleep 3
    $w = @($sh.Windows()) | Select-Object -First 1
    if ($w) {
      $it = $w.Document.Folder.ParseName($f.Name); $w.Document.SelectItem($it, 29)
      [void]$ws.AppActivate($w.LocationName); Start-Sleep 1; if ($h -eq 'localhost') { $it.InvokeVerb('open') } else { [Windows.Forms.SendKeys]::SendWait('{ENTER}') }
    } else { Invoke-Item $f.FullName }
    Start-Sleep 5; Windows; Shot "$h-open-$($f.Name.Substring(0,1))"
    [Windows.Forms.SendKeys]::SendWait('{ESC}'); Start-Sleep 1; CloseAll
  }
  net use Z: /delete /y
}
Copy-Item access.log out\
Stop-Transcript
