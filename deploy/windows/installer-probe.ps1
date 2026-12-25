# Probe des Windows-Installers (#1961) in der CI: still installieren, die installierte Fassung prüfen, Update von der
# Vorversion über den eingebauten Updater (mit pg_upgrade, wenn die Vorversion ein älteres PostgreSQL mitbringt),
# Rückfall auf die vorige Fassung, wenn eine neue nicht startet, Deinstallation mit und ohne Daten.
#
#   pwsh deploy/windows/installer-probe.ps1 -Ordner <Ausgabe von bauen.ps1> -Vorher 0.354.0-vorher -Neu 0.354.0
#
# Erwartet Ablago-Setup-<Vorher>.exe und Ablago-Setup-<Neu>.exe (mit .sha256) im Ordner. Mit -Getrennt 0.355.1 dazu
# Ablago-Setup-0.355.1.exe aus dem Release: die Zeit, als es für PC und Server noch zwei Setups gab (#2483).
param(
  [Parameter(Mandatory)][string]$Ordner,
  [Parameter(Mandatory)][string]$Vorher,
  [Parameter(Mandatory)][string]$Neu,
  [string]$Getrennt
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Wurzel = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$app = Join-Path $env:LOCALAPPDATA 'Programs\Ablago'
$daten = Join-Path $env:LOCALAPPDATA 'Ablago'
$ini = Join-Path $app 'fassungen.ini'
$run = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$startmenue = Join-Path ([Environment]::GetFolderPath('Programs')) 'Ablago.lnk'

function Ok([string]$Text) { Write-Host "✔ $Text" }
function Fehler([string]$Text) { throw "✖ $Text" }
function Ini {
  $w = @{}
  if (Test-Path $ini) { foreach ($z in Get-Content $ini) { if ($z -match '^\s*(\w+)\s*=\s*(.*?)\s*$') { $w[$Matches[1].ToLower()] = $Matches[2] } } }
  $w
}
function PcJson { Get-Content (Join-Path $daten 'pc.json') -Raw | ConvertFrom-Json }
function Installiere([string]$Version, [string[]]$Zusatz = @()) {
  $log = Join-Path $env:RUNNER_TEMP "installer-$Version.log"
  $p = Start-Process -FilePath (Join-Path $Ordner "Ablago-Setup-$Version.exe") -ArgumentList (@('/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/SP-', "/LOG=$log") + $Zusatz) -Wait -PassThru
  if ($p.ExitCode -ne 0) { Get-Content $log -Tail 40 | Out-Host; Fehler "Installer $Version endete mit $($p.ExitCode)" }
}
function Gesund([int]$Port) {
  try { (Invoke-WebRequest "http://127.0.0.1:$Port/api/gesundheit" -SkipHttpErrorCheck -TimeoutSec 5).StatusCode -eq 200 } catch { $false }
}
function WarteBereit([string]$Fassung, [int]$Minuten = 6) {
  $bis = (Get-Date).AddMinutes($Minuten)
  while ((Get-Date) -lt $bis) {
    Start-Sleep -Seconds 3
    try { $pc = PcJson; if ($pc.fassung -eq $Fassung -and $pc.port -and (Gesund $pc.port) -and (Ini).geprueft -eq '1' -and (Ini).aktuell -eq $Fassung) { return $pc.port } } catch { }
  }
  Fehler "Ablago $Fassung ist nach $Minuten Minuten nicht bereit (ini: $((Ini | ConvertTo-Json -Compress)))"
}
function StarteAblago { Start-Process -FilePath (Join-Path $app 'Ablago.exe') -ArgumentList '--hintergrund' | Out-Null }
function BeendeAblago([int]$Port) {
  $p = Start-Process -FilePath (Join-Path $app 'Ablago.exe') -ArgumentList '--beenden' -Wait -PassThru
  if ($p.ExitCode -ne 0) { Fehler "Ablago.exe --beenden endete mit $($p.ExitCode)" }
  if ($Port -and (Gesund $Port)) { Fehler 'Ablago antwortet nach --beenden noch' }
  if (Get-Process postgres -ErrorAction SilentlyContinue) { Fehler 'PostgreSQL läuft nach --beenden noch' }
}
function Psql([string]$Fassung, [string]$Sql) {
  $z = Get-Content (Join-Path $daten 'postgres\zugang.json') -Raw | ConvertFrom-Json
  $env:PGPASSWORD = $z.superuserPasswort
  $aus = & (Join-Path $app "fassungen\$Fassung\pgsql\bin\psql.exe") -h 127.0.0.1 -p $z.port -U $z.superuser -d $z.datenbank -tAc $Sql
  Remove-Item Env:PGPASSWORD
  if ($LASTEXITCODE) { Fehler "psql: $Sql" }
  "$aus".Trim()
}

# 1. Vorversion still installieren.
Installiere $Vorher
foreach ($d in 'Ablago.exe', "fassungen\$Vorher\Ablago.exe", "fassungen\$Vorher\node\node.exe", "fassungen\$Vorher\pgsql\bin\postgres.exe", "fassungen\$Vorher\server\dist\starter.js") {
  if (-not (Test-Path (Join-Path $app $d))) { Fehler "$d fehlt nach der Installation" }
}
if ((Ini).naechste -ne $Vorher) { Fehler "fassungen.ini: naechste ist nicht $Vorher" }
if ((Get-ItemProperty $run).Ablago -notmatch 'Ablago\.exe" --hintergrund$') { Fehler 'Autostart fehlt' }
if (-not (Test-Path $startmenue)) { Fehler "Startmenü-Eintrag fehlt ($startmenue)" }
Ok "Vorversion $Vorher installiert (Programm, Fassung, Autostart, Startmenü)"

# 2. Rauchtest der installierten Fassung mit ihrem Node.js und PostgreSQL (wie pc (Windows), ohne anderen Benutzer).
$env:PC_PROBE_PROGRAMM = Join-Path $app "fassungen\$Vorher"
node (Join-Path $Wurzel 'deploy/windows/pc-probe.mjs')
if ($LASTEXITCODE) { Fehler 'Rauchtest der installierten Fassung' }
Remove-Item Env:PC_PROBE_PROGRAMM
Ok 'Rauchtest der installierten Fassung'

# 3. Über das Startprogramm starten (schaltet auf die installierte Fassung um), Testdaten anlegen.
$quellePort = 47123
$quelle = Start-Process -FilePath node -ArgumentList (Join-Path $Wurzel 'deploy/windows/update-quelle.mjs'), $Ordner, $Neu, $quellePort -PassThru -NoNewWindow
$env:ABLAGO_PC_UPDATE_QUELLE = "http://127.0.0.1:$quellePort/latest"
StarteAblago
$port = WarteBereit $Vorher
Psql $Vorher 'CREATE TABLE IF NOT EXISTS probe_vorher (x int); INSERT INTO probe_vorher VALUES (42)' | Out-Null
$pgVorher = (Get-Content (Join-Path $daten 'postgres\daten\PG_VERSION')).Trim()
Ok "Ablago $Vorher läuft über das Startprogramm (Port $port, PostgreSQL $pgVorher)"

# 4. Der Updater findet $Neu, lädt, prüft die Prüfsumme und installiert still – Ablago läuft dabei weiter.
$bis = (Get-Date).AddMinutes(8)
while ((Get-Date) -lt $bis -and (Ini).naechste -ne $Neu) { Start-Sleep -Seconds 5 }
if ((Ini).naechste -ne $Neu) {
  Get-Content (Join-Path $daten 'protokolle\starter.log') -Tail 30 -ErrorAction SilentlyContinue | Out-Host
  Fehler "Der Updater hat $Neu nicht installiert"
}
if (-not (Gesund $port)) { Fehler 'Ablago läuft nach dem stillen Update nicht mehr' }
if ((Ini).aktuell -ne $Vorher) { Fehler 'Das Update hat schon umgeschaltet, obwohl Ablago läuft' }
Ok "Updater hat $Neu installiert, Ablago $Vorher läuft weiter"

# 5. Neustart: umschalten, pg_upgrade (bei neuerer Hauptversion), Sicherung vor dem Update, Daten erhalten.
BeendeAblago $port
StarteAblago
$port = WarteBereit $Neu
$i = Ini
if ($i.vorige -ne $Vorher) { Fehler "vorige ist $($i.vorige) statt $Vorher" }
if ((Psql $Neu 'SELECT x FROM probe_vorher') -ne '42') { Fehler 'Daten nach dem Update verloren' }
$pgNeu = (Get-Content (Join-Path $daten 'postgres\daten\PG_VERSION')).Trim()
if ($pgNeu -ne $pgVorher) {
  if (-not (Test-Path (Join-Path $daten "postgres\daten-$pgVorher\PG_VERSION"))) { Fehler "Ordner vor dem Upgrade (daten-$pgVorher) fehlt" }
  Ok "pg_upgrade von PostgreSQL $pgVorher auf $pgNeu"
}
if (-not (Test-Path (Join-Path $daten "updates\vor-$Vorher-auf-$Neu.dump"))) { Fehler 'Sicherung vor dem Update fehlt' }
Ok "Umgeschaltet auf $Neu, Sicherung vor dem Update da, Daten erhalten"

# 6. Rückfall: Eine kaputte neuere Fassung startet nicht – zurück auf $Neu, Datenbank auf dem Stand davor.
$kaputt = '99.0.0'
$k = Join-Path $app "fassungen\$kaputt"
Copy-Item -Recurse (Join-Path $app "fassungen\$Neu") $k
Set-Content -Path (Join-Path $k 'server\dist\index.js') -Value 'process.exit(3);'
(Get-Content (Join-Path $k 'fassung.json') -Raw) -replace '"version":\s*"[^"]+"', "`"version`": `"$kaputt`"" | Set-Content (Join-Path $k 'fassung.json')
BeendeAblago $port
(Get-Content $ini) -replace '^naechste=.*$', "naechste=$kaputt" | Set-Content $ini
StarteAblago
$port = WarteBereit $Neu 8
$i = Ini
if ($i.fehlgeschlagen -ne $kaputt) { Fehler "fehlgeschlagen ist $($i.fehlgeschlagen) statt $kaputt" }
if ((Psql $Neu 'SELECT x FROM probe_vorher') -ne '42') { Fehler 'Daten nach dem Rückfall verloren' }
Ok "Rückfall von $kaputt auf $Neu"

# 7. Deinstallieren ohne Daten zu löschen (Vorgabe), dann neu installieren und mit /DATENLOESCHEN deinstallieren.
$quelle | Stop-Process -ErrorAction SilentlyContinue
function Deinstalliere([string[]]$Zusatz = @()) {
  $p = Start-Process -FilePath (Join-Path $app 'unins000.exe') -ArgumentList (@('/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART') + $Zusatz) -Wait -PassThru
  if ($p.ExitCode -ne 0) { Fehler "Deinstallation endete mit $($p.ExitCode)" }
  # Das Deinstallationsprogramm läuft als Kopie weiter und löscht sich zuletzt selbst.
  $bis = (Get-Date).AddMinutes(2)
  while ((Get-Date) -lt $bis -and (Test-Path (Join-Path $app 'fassungen'))) { Start-Sleep -Seconds 2 }
}
Deinstalliere
if (Gesund $port) { Fehler 'Ablago antwortet nach der Deinstallation noch' }
if (Get-Process postgres -ErrorAction SilentlyContinue) { Fehler 'PostgreSQL läuft nach der Deinstallation noch' }
if (Test-Path (Join-Path $app 'fassungen')) { Fehler 'Programmordner nach der Deinstallation noch da' }
if ((Get-ItemProperty $run -ErrorAction SilentlyContinue).Ablago) { Fehler 'Autostart nach der Deinstallation noch da' }
if (Test-Path $startmenue) { Fehler 'Startmenü-Eintrag nach der Deinstallation noch da' }
if (-not (Test-Path (Join-Path $daten 'postgres\daten\PG_VERSION'))) { Fehler 'Daten nach der Deinstallation weg (sollten bleiben)' }
Ok 'Deinstalliert, Daten behalten'

Installiere $Neu
StarteAblago
$port = WarteBereit $Neu
if ((Psql $Neu 'SELECT x FROM probe_vorher') -ne '42') { Fehler 'Behaltene Daten nach der Neuinstallation nicht da' }
Ok 'Neu installiert, behaltene Daten wieder da'
Deinstalliere @('/DATENLOESCHEN')
if (Test-Path $daten) { Fehler 'Daten nach /DATENLOESCHEN noch da' }
Ok 'Deinstalliert mit /DATENLOESCHEN, Daten gelöscht'

# 8. Übergang: Eine Installation aus dem früheren PC-Setup nimmt das gemeinsame Setup still als Update an, wie der
# eingebaute Updater es startet – dieselbe Installation, kein Server daneben.
if ($Getrennt) {
  Installiere $Getrennt
  Installiere $Neu
  if ((Ini).naechste -ne $Neu) { Fehler "Übergang: naechste ist $((Ini).naechste) statt $Neu" }
  $apps = @(Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like 'Ablago*' })
  if ($apps.Count -ne 1 -or $apps[0].DisplayName -ne 'Ablago' -or $apps[0].DisplayVersion -ne $Neu) { Fehler "Übergang: unter „Apps“ steht $(($apps | ForEach-Object { "$($_.DisplayName) $($_.DisplayVersion)" }) -join ', ')" }
  if (Get-Service Ablago -ErrorAction SilentlyContinue) { Fehler 'Übergang: Das stille Setup hat den Server eingerichtet' }
  Deinstalliere @('/DATENLOESCHEN')
  if (Test-Path (Join-Path $app 'fassungen')) { Fehler 'Übergang: Programmordner nach der Deinstallation noch da' }
  Ok "Früheres PC-Setup $Getrennt mit dem gemeinsamen Setup aktualisiert"
}
exit 0
