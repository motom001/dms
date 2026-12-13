# Probe des Taskleisten-Programms (#1960): Ablago.exe im Hintergrund starten (wie beim Autostart), warten, bis Ablago
# antwortet, dann das Programm hart beenden – der Starter merkt das am Ende seiner Standardeingabe und beendet Ablago und
# PostgreSQL geordnet. Erwartet Ablago.exe und node\node.exe im Programmordner (Parameter -Programm).
param([Parameter(Mandatory)][string]$Programm)
$ErrorActionPreference = 'Stop'
$daten = if ($env:ABLAGO_PC_DATEN) { $env:ABLAGO_PC_DATEN } else { Join-Path $env:LOCALAPPDATA 'Ablago' }

$p = Start-Process -FilePath (Join-Path $Programm 'Ablago.exe') -ArgumentList '--hintergrund' -PassThru
$bis = (Get-Date).AddMinutes(4)
$port = $null
while ((Get-Date) -lt $bis -and -not $port) {
  Start-Sleep -Seconds 2
  if ($p.HasExited) { throw "Ablago.exe ist beendet (Exit-Code $($p.ExitCode))" }
  try {
    $kandidat = (Get-Content (Join-Path $daten 'pc.json') -Raw | ConvertFrom-Json).port
    if ($kandidat -and (Invoke-WebRequest "http://127.0.0.1:$kandidat/api/gesundheit" -SkipHttpErrorCheck).StatusCode -eq 200) { $port = $kandidat }
  } catch { }
}
if (-not $port) { throw 'Ablago antwortet nach vier Minuten nicht' }
Write-Host "✔ Ablago.exe hat Ablago gestartet (Port $port)"

$node = Get-CimInstance Win32_Process -Filter "ParentProcessId = $($p.Id)" | Where-Object Name -eq 'node.exe'
Stop-Process -Id $p.Id -Force
if ($node) { Wait-Process -Id $node.ProcessId -Timeout 90 -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 2
$antwort = try { (Invoke-WebRequest "http://127.0.0.1:$port/api/gesundheit" -SkipHttpErrorCheck -TimeoutSec 5).StatusCode } catch { 'keine' }
if ($antwort -ne 'keine') { throw "Ablago antwortet nach dem Beenden noch ($antwort)" }
$pg = & (Join-Path $env:ABLAGO_PC_PGBIN 'pg_ctl.exe') status -D (Join-Path $daten 'postgres\daten')
if ($LASTEXITCODE -eq 0) { throw "PostgreSQL läuft nach dem Beenden noch: $pg" }
Write-Host '✔ Nach dem Beenden des Taskleisten-Programms sind Ablago und PostgreSQL beendet'
# pg_ctl status hat hier (gewollt) einen Exit-Code ungleich 0 hinterlassen – der Schritt selbst ist gelungen.
exit 0
