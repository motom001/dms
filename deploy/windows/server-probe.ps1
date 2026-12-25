# Probe des Windows-Servers (#1962) in der CI, als Administrator: Ablago-Setup mit /ALLUSERS still installieren, Dienst unter
# „NT SERVICE\Ablago“, HTTPS mit selbstsigniertem Zertifikat, Firewall-Regel, Rauchtest im Browser über HTTPS, Update
# auf die neue Version (Dienst schaltet um, pg_upgrade unter dem Dienstkonto), Neustart des Dienstes, Deinstallation;
# danach dasselbe mit eigener Datenbank (/DATENBANK=…, kein mitgeliefertes PostgreSQL).
#
#   pwsh deploy/windows/server-probe.ps1 -Ordner <Ausgabe von bauen.ps1> -Vorher 0.354.0-vorher -Neu 0.354.0 `
#     -Datenbank postgres://postgres:root@localhost:5432/ablago_server
#
# Erwartet Ablago-Setup-<Vorher>.exe und Ablago-Setup-<Neu>.exe im Ordner; die Rauchtests brauchen Playwright aus
# web/rauchtest. Mit -Getrennt 0.355.1 dazu Ablago-Server-Setup-0.355.1.exe aus dem Release: die Zeit, als der Server
# noch ein eigenes Setup hatte (#2483).
param(
  [Parameter(Mandatory)][string]$Ordner,
  [Parameter(Mandatory)][string]$Vorher,
  [Parameter(Mandatory)][string]$Neu,
  [Parameter(Mandatory)][string]$Datenbank,
  [int]$Port = 8443,
  [string]$Getrennt
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Wurzel = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$app = Join-Path $env:ProgramFiles 'Ablago Server'
$daten = Join-Path $env:ProgramData 'Ablago'
$ini = Join-Path $app 'fassungen.ini'
$url = "https://localhost:$Port"
$fehlerordner = Join-Path $env:RUNNER_TEMP 'server-rauchtest-fehler'

function Ok([string]$Text) { Write-Host "✔ $Text" }
function Fehler([string]$Text) { throw "✖ $Text" }
function Ini {
  $w = @{}
  if (Test-Path $ini) { foreach ($z in Get-Content $ini) { if ($z -match '^\s*(\w+)\s*=\s*(.*?)\s*$') { $w[$Matches[1].ToLower()] = $Matches[2] } } }
  $w
}
function Installiere([string]$Version, [string[]]$Zusatz = @(), [string]$Setup = "Ablago-Setup-$Version.exe") {
  $log = Join-Path $env:RUNNER_TEMP "server-installer-$Version.log"
  $p = Start-Process -FilePath (Join-Path $Ordner $Setup) -ArgumentList (@('/ALLUSERS', '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/SP-', "/LOG=$log") + $Zusatz) -Wait -PassThru
  if ($p.ExitCode -ne 0) { Get-Content $log -Tail 60 | Out-Host; Fehler "Installer $Version (Server) endete mit $($p.ExitCode)" }
}
function Deinstalliere([string[]]$Zusatz = @()) {
  $p = Start-Process -FilePath (Join-Path $app 'unins000.exe') -ArgumentList (@('/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART') + $Zusatz) -Wait -PassThru
  if ($p.ExitCode -ne 0) { Fehler "Deinstallation endete mit $($p.ExitCode)" }
  $bis = (Get-Date).AddMinutes(2)
  while ((Get-Date) -lt $bis -and (Test-Path (Join-Path $app 'fassungen'))) { Start-Sleep -Seconds 2 }
}
function Gesund {
  try { (Invoke-WebRequest "$url/api/gesundheit" -SkipCertificateCheck -SkipHttpErrorCheck -TimeoutSec 5).StatusCode -eq 200 } catch { $false }
}
function WarteBereit([string]$Fassung, [int]$Minuten = 8) {
  $bis = (Get-Date).AddMinutes($Minuten)
  while ((Get-Date) -lt $bis) {
    Start-Sleep -Seconds 3
    $i = Ini
    if ($i.aktuell -eq $Fassung -and $i.geprueft -eq '1' -and (Gesund)) { return }
  }
  Fehler "Ablago $Fassung ist nach $Minuten Minuten nicht über $url bereit (ini: $((Ini | ConvertTo-Json -Compress)), Dienst: $((Get-Service Ablago -ErrorAction SilentlyContinue).Status))"
}
function EigenesPostgres { @(Get-Process postgres -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$app\*" }) }
function Rauchtest([string]$Teil) {
  $env:ABLAGO_URL = $url
  $env:NODE_EXTRA_CA_CERTS = Join-Path $daten 'tls\ablago.cer'
  $env:SERVER_RAUCHTEST = $Teil
  # Vorab: erreicht Node.js Ablago über HTTPS mit dem Zertifikat der Stelle? Sonst die Ursache statt „antwortet nicht“.
  $node = node -e "fetch(process.argv[1]).then((r) => console.log(r.status), (e) => console.log(e.cause?.code ?? e.cause?.message ?? e.message))" "$url/api/konto/status"
  if ("$node" -ne '200') { Fehler "Node.js erreicht $url/api/konto/status nicht: $node" }
  node (Join-Path $Wurzel 'deploy/windows/server-rauchtest.mjs') $fehlerordner
  $code = $LASTEXITCODE
  Remove-Item Env:SERVER_RAUCHTEST, Env:NODE_EXTRA_CA_CERTS
  if ($code) { Fehler "Rauchtest im Browser ($Teil)" }
}
function VertraueZertifikat {
  # Wie auf einem Rechner im Netz: ablago.cer unter „Vertrauenswürdige Stammzertifizierungsstellen“.
  $z = Import-Certificate -FilePath (Join-Path $daten 'tls\ablago.cer') -CertStoreLocation Cert:\LocalMachine\Root
  $script:zertifikate += $z.Thumbprint
  $code = try { (Invoke-WebRequest "$url/api/gesundheit" -TimeoutSec 10).StatusCode } catch { $_.Exception.Message }
  if ($code -ne 200) { Fehler "Zertifikat wird nach dem Import nicht angenommen: $code" }
}
$zertifikate = @()
function PruefeDienst {
  $d = Get-CimInstance Win32_Service -Filter "Name='Ablago'"
  if (-not $d) { Fehler 'Dienst „Ablago“ fehlt' }
  if ($d.StartName -ne 'NT SERVICE\Ablago') { Fehler "Dienst läuft als $($d.StartName) statt NT SERVICE\Ablago" }
  if ($d.StartMode -ne 'Auto') { Fehler "Starttyp $($d.StartMode) statt Auto" }
  if ($d.State -ne 'Running') { Fehler "Dienst ist $($d.State)" }
  if ($d.PathName -notlike "*$app\AblagoDienst.exe*") { Fehler "Dienst zeigt auf $($d.PathName)" }
  $r = Get-NetFirewallRule -DisplayName Ablago -ErrorAction SilentlyContinue
  if (-not $r) { Fehler 'Firewall-Regel „Ablago“ fehlt' }
  if (($r | Get-NetFirewallPortFilter).LocalPort -ne "$Port") { Fehler "Firewall-Regel nicht für Port $Port" }
  foreach ($f in 'tls\ablago.pfx', 'tls\ablago.cer', 'tls\passwort.txt', 'server.json') {
    if (-not (Test-Path (Join-Path $daten $f))) {
      if ($f -like 'tls*') {
        # Zur Diagnose: das Zertifikatsskript wie der Installer aufrufen (Windows PowerShell 5.1), Ausgabe zeigen.
        & "$env:WINDIR\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File `
          (Get-ChildItem (Join-Path $app 'fassungen') -Recurse -Filter tls-zertifikat.ps1 | Select-Object -First 1).FullName -Ordner (Join-Path $env:RUNNER_TEMP 'tls-probe') 2>&1 | Out-Host
        Write-Host "Exitcode: $LASTEXITCODE"
      }
      Fehler "$f fehlt im Datenordner"
    }
  }
}
function PruefeOffen {
  # HTTPS für das Netz, Ablago selbst nur auf diesem Rechner.
  $https = @(Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue)
  if (-not ($https | Where-Object { $_.LocalAddress -in '0.0.0.0', '::' })) { Fehler "HTTPS lauscht nicht im Netz auf Port $Port" }
  $intern = (Get-Content (Join-Path $daten 'pc.json') -Raw | ConvertFrom-Json).port
  $offen = @(Get-NetTCPConnection -State Listen -LocalPort $intern -ErrorAction SilentlyContinue | Where-Object { $_.LocalAddress -notin '127.0.0.1', '::1' })
  if ($offen) { Fehler "Ablago (Port $intern) lauscht nicht nur auf diesem Rechner: $($offen.LocalAddress -join ', ')" }
}

# 1. Vorversion still installieren (mitgeliefertes PostgreSQL, Vorversion mit PostgreSQL 17).
Installiere $Vorher @("/PORT=$Port")
PruefeDienst
WarteBereit $Vorher
PruefeOffen
$pgVorher = (Get-Content (Join-Path $daten 'postgres\daten\PG_VERSION')).Trim()
Ok "Server $Vorher installiert: Dienst unter NT SERVICE\Ablago, HTTPS auf $Port, Firewall-Regel, PostgreSQL $pgVorher"

# 2. Das Zertifikat als vertrauenswürdig ablegen, dann Rauchtest im Browser über HTTPS.
VertraueZertifikat
Rauchtest 'frisch'
Ok 'Rauchtest im Browser über HTTPS (Einrichtung, Anmelden, Seitenbild)'

# 3. Update: dasselbe Setup in neuer Version stoppt den Dienst, legt die Fassung daneben, der Dienst schaltet um.
Installiere $Neu
WarteBereit $Neu
PruefeDienst
$i = Ini
if ($i.vorige -ne $Vorher) { Fehler "vorige ist $($i.vorige) statt $Vorher" }
$pgNeu = (Get-Content (Join-Path $daten 'postgres\daten\PG_VERSION')).Trim()
if ($pgNeu -ne $pgVorher) {
  if (-not (Test-Path (Join-Path $daten "postgres\daten-$pgVorher\PG_VERSION"))) { Fehler "Ordner vor dem Upgrade (daten-$pgVorher) fehlt" }
  Ok "pg_upgrade von PostgreSQL $pgVorher auf $pgNeu unter dem Dienstkonto"
}
if (-not (Test-Path (Join-Path $daten "updates\vor-$Vorher-auf-$Neu.dump"))) { Fehler 'Sicherung vor dem Update fehlt' }
Rauchtest 'nach-neustart'
Ok "Update auf ${Neu}: Dienst umgeschaltet, Sicherung davor, Daten erhalten"

# 4. Dienst neu starten: Ablago und PostgreSQL enden geordnet und kommen wieder.
Restart-Service Ablago
if ((Get-Service Ablago).Status -ne 'Running') { Fehler 'Dienst nach dem Neustart nicht gestartet' }
WarteBereit $Neu 4
Ok 'Dienst neu gestartet'

# 5. Deinstallieren (Daten bleiben), dann Daten von Hand weg für die zweite Runde.
Deinstalliere
if (Get-Service Ablago -ErrorAction SilentlyContinue) { Fehler 'Dienst nach der Deinstallation noch da' }
if (Get-NetFirewallRule -DisplayName Ablago -ErrorAction SilentlyContinue) { Fehler 'Firewall-Regel nach der Deinstallation noch da' }
if (Gesund) { Fehler 'Ablago antwortet nach der Deinstallation noch' }
if (EigenesPostgres) { Fehler 'PostgreSQL der Installation läuft nach der Deinstallation noch' }
if (Test-Path (Join-Path $app 'fassungen')) { Fehler 'Programmordner nach der Deinstallation noch da' }
if (-not (Test-Path (Join-Path $daten 'postgres\daten\PG_VERSION'))) { Fehler 'Daten nach der Deinstallation weg (sollten bleiben)' }
Ok 'Deinstalliert: Dienst, Firewall-Regel und Programm weg, Daten behalten'
Remove-Item -Recurse -Force $daten

# 6. Mit eigener Datenbank: kein mitgeliefertes PostgreSQL, Einrichtung im Browser, Deinstallation mit Daten.
Installiere $Neu @("/PORT=$Port", "/DATENBANK=$Datenbank")
PruefeDienst
WarteBereit $Neu
$se = Get-Content (Join-Path $daten 'server.json') -Raw | ConvertFrom-Json
if ($se.datenbank -ne $Datenbank) { Fehler "server.json: datenbank ist $($se.datenbank)" }
if (EigenesPostgres) { Fehler 'Mitgeliefertes PostgreSQL läuft trotz eigener Datenbank' }
if (Test-Path (Join-Path $daten 'postgres\daten')) { Fehler 'Datenordner für PostgreSQL trotz eigener Datenbank angelegt' }
VertraueZertifikat
Rauchtest 'frisch'
Ok 'Eigene Datenbank: Einrichtung, Anmelden und Seitenbild über HTTPS'
Deinstalliere @('/DATENLOESCHEN')
if (Get-Service Ablago -ErrorAction SilentlyContinue) { Fehler 'Dienst nach der Deinstallation noch da' }
if (Test-Path $daten) { Fehler 'Daten nach /DATENLOESCHEN noch da' }
Ok 'Deinstalliert mit /DATENLOESCHEN, Daten gelöscht'

# 7. Übergang: Ein Server aus dem früheren Ablago-Server-Setup wird mit dem gemeinsamen Setup aktualisiert – das Setup
# schlägt den Server vor, Dienst, Port und Daten bleiben, unter „Apps“ steht ein Eintrag.
if ($Getrennt) {
  $Port = 8444
  $url = "https://localhost:$Port"
  Installiere $Getrennt @("/PORT=$Port") "Ablago-Server-Setup-$Getrennt.exe"
  PruefeDienst
  WarteBereit $Getrennt
  & (Join-Path $PSScriptRoot 'auswahl-probe.ps1') -Setup (Join-Path $Ordner "Ablago-Setup-$Neu.exe") -Bilder (Join-Path $env:RUNNER_TEMP 'setup-bilder') -ServerDa
  Installiere $Neu
  WarteBereit $Neu
  PruefeDienst
  if ((Ini).vorige -ne $Getrennt) { Fehler "Übergang: vorige ist $((Ini).vorige) statt $Getrennt" }
  if (-not (Test-Path (Join-Path $daten "updates\vor-$Getrennt-auf-$Neu.dump"))) { Fehler 'Übergang: Sicherung vor dem Update fehlt' }
  $apps = @(Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like 'Ablago*' })
  if ($apps.Count -ne 1 -or $apps[0].DisplayName -ne 'Ablago Server' -or $apps[0].DisplayVersion -ne $Neu) { Fehler "Übergang: unter „Apps“ steht $(($apps | ForEach-Object { "$($_.DisplayName) $($_.DisplayVersion)" }) -join ', ')" }
  Deinstalliere @('/DATENLOESCHEN')
  if (Get-Service Ablago -ErrorAction SilentlyContinue) { Fehler 'Übergang: Dienst nach der Deinstallation noch da' }
  if (Test-Path $daten) { Fehler 'Übergang: Daten nach /DATENLOESCHEN noch da' }
  Ok "Früheres Server-Setup $Getrennt mit dem gemeinsamen Setup aktualisiert"
}
foreach ($t in $zertifikate) { Remove-Item "Cert:\LocalMachine\Root\$t" -ErrorAction SilentlyContinue }
exit 0
