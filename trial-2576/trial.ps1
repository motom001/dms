$ErrorActionPreference = 'Continue'
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Force out | Out-Null
Start-Transcript out\transcript.txt
(Get-CimInstance Win32_OperatingSystem).Caption + ' ' + [Environment]::OSVersion.Version
"Session $((Get-Process -Id $PID).SessionId) interactive=$([Environment]::UserInteractive)"
Get-Service WebClient | Format-List Name, Status, StartType
Set-Service WebClient -StartupType Manual; Start-Service WebClient; Get-Service WebClient | Format-List Status
Add-Content "$env:windir\System32\drivers\etc\hosts" "`n127.0.0.1 ablago.example.org ablago"
reg add 'HKLM\SOFTWARE\Policies\Microsoft\Windows\OOBE' /v DisablePrivacyExperience /t REG_DWORD /d 1 /f
Get-Process | Where-Object MainWindowTitle | Format-Table Name, MainWindowTitle
Get-Process WWAHost, CloudExperienceHost*, UserOOBEBroker, WindowsTerminal, SecurityHealth* -ErrorAction SilentlyContinue | Stop-Process -Force
$c = New-SelfSignedCertificate -DnsName ablago.example.org -CertStoreLocation Cert:\LocalMachine\My
$pw = ConvertTo-SecureString trial -AsPlainText -Force
[void](Export-PfxCertificate -Cert $c -FilePath trial.pfx -Password $pw); [void](Export-Certificate -Cert $c -FilePath trial.cer); [void](Import-Certificate -FilePath trial.cer -CertStoreLocation Cert:\LocalMachine\Root)
if ($env:TRIAL_ZONE -like 'file-*') { $d = @{ 'file-a' = 'example.org\ablago'; 'file-b' = 'example.org@SSL\ablago'; 'file-c' = 'org@SSL\ablago.example' }[$env:TRIAL_ZONE]; $k = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings\ZoneMap\Domains\$d"; [void](New-Item $k -Force); Set-ItemProperty $k -Name file -Value 2 -Type DWord }
$v = @{ 'at-intranet' = 1; 'at-trusted' = 2 }[$env:TRIAL_ZONE]
if ($v) { foreach ($d in 'example.org\ablago', 'example.org@SSL\ablago', 'org@SSL\ablago.example') { $k = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings\ZoneMap\Domains\$d"; [void](New-Item $k -Force); foreach ($s in '*', 'file', 'https') { Set-ItemProperty $k -Name $s -Value $v -Type DWord } } }
if ($env:TRIAL_ZONE -eq 'user-policy') { reg add 'HKCU\SOFTWARE\Policies\Microsoft\Windows\Explorer' /v EnableShellShortcutIconRemotePath /t REG_DWORD /d 1 /f }
if ($env:TRIAL_ZONE -eq 'policy') { reg add 'HKLM\SOFTWARE\Policies\Microsoft\Windows\Explorer' /v EnableShellShortcutIconRemotePath /t REG_DWORD /d 1 /f }
Stop-Process -Name explorer -Force; Start-Sleep 4; if (-not (Get-Process explorer -ErrorAction SilentlyContinue)) { Start-Process explorer.exe; Start-Sleep 4 }
Start-Process node -ArgumentList '--import','tsx','server.mts' -WindowStyle Hidden -RedirectStandardError out\node.txt
foreach ($n in 1..60) { try { $tc = New-Object Net.Sockets.TcpClient('127.0.0.1', 443); $tc.Close(); "server up after $n"; break } catch { Start-Sleep 1 } }
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
function Shot($n) { try { $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object Drawing.Bitmap $b.Width, $b.Height; [Drawing.Graphics]::FromImage($i).CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save("$PSScriptRoot\out\$n.png") } catch { "shot $n failed: $_" } }
$sh = New-Object -ComObject Shell.Application
$ws = New-Object -ComObject WScript.Shell
function Windows() { @($sh.Windows()) | ForEach-Object { "  window: $($_.LocationName) | $($_.LocationURL)" } }
function CloseAll() { @($sh.Windows()) | ForEach-Object { try { $_.Quit() } catch {} }; Start-Sleep 1 }
Add-Type 'using System; using System.Runtime.InteropServices; public class M { [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e); [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int t, uint f); public static void Dbl(int x, int y) { SetCursorPos(x, y); System.Threading.Thread.Sleep(300); for (int i = 0; i < 2; i++) { mouse_event(2, 0, 0, 0, UIntPtr.Zero); mouse_event(4, 0, 0, 0, UIntPtr.Zero); System.Threading.Thread.Sleep(60); } } }'
function Clean() { Get-Process wsl, wslhost, WindowsTerminal, OpenConsole, WWAHost -ErrorAction SilentlyContinue | Stop-Process -Force; $sh.MinimizeAll(); Start-Sleep 1 }
function Folder() { Clean; Start-Process explorer.exe $dir; Start-Sleep 4; $w = @($sh.Windows()) | Select-Object -First 1; if ($w) { [void][M]::SetWindowPos([IntPtr]$w.HWND, [IntPtr](-1), 130, 70, 784, 592, 0x40) }; Start-Sleep 1; $w }
$h = $env:TRIAL_HOST
net use Z: "\\$h@SSL\DavWWWRoot\webdav" (Get-Content key.txt) /user:lena@example.org
$dir = 'Z:\Ablage\Immobilien\Musterweg 1\Anlagen\Heizung\Wartungen\Wartung 2026\Verkn' + [char]0xFC + 'pft'
if (-not (Test-Path $dir)) { "NO DRIVE"; Get-Content out\node.txt, access.log; Stop-Transcript; exit 1 }
Get-ChildItem Z:\ -Recurse | ForEach-Object { "  $($_.FullName) $($_.Length)" }
foreach ($f in Get-ChildItem Z:\Ablage -Recurse -Filter *.lnk) { $t = $ws.CreateShortcut($f.FullName).TargetPath; "-- $($f.FullName): target='$t' exists=$(Test-Path -LiteralPath $t)" }
foreach ($u in "file://$h@SSL/DavWWWRoot/webdav/", "https://$h/") { "zone $u $([Security.Policy.Zone]::CreateFromUrl($u).SecurityZone)" }
$job = Start-Job { while ($true) { Get-Process wsl, wslhost, WindowsTerminal, OpenConsole, WWAHost -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 200 } }
Start-Sleep 5; [void](Folder); Start-Sleep 2; Shot 'folder'
[M]::Dbl(380, 250); Start-Sleep 6; Windows; Shot 'open'
[Windows.Forms.SendKeys]::SendWait('%{LEFT}'); Start-Sleep 3; "-- back"; Windows
CloseAll
$dir = 'Z:\Ablage\Immobilien\Musterweg 1'; [void](Folder); Start-Sleep 2; Shot 'house'; CloseAll
"-- new file"; Set-Content 'Z:\Ablage\Immobilien\Musterweg 1\Notiz.txt' 'Test'; Get-ChildItem 'Z:\Ablage\Immobilien\Musterweg 1' | ForEach-Object { "  $($_.Name) $($_.Length)" }
Copy-Item access.log out\
Stop-Transcript
