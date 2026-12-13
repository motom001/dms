# Teil der Probe für Ablago am PC (#1960, deploy/windows/pc-probe.mjs): Ein anderer Windows-Benutzer am selben PC
# versucht, in Zugriffsstufe 1 hineinzukommen. Legt dafür einen lokalen Benutzer an (nur in der CI: braucht
# Administratorrechte), führt die Versuche als dieser Benutzer aus und gibt das Ergebnis als eine JSON-Zeile aus.
#
# Versuche: den Einmal-Link aus dem Datenordner des Runner-Benutzers lesen, mit Passwort anmelden, einen Link raten,
# den Kontostatus ohne Sitzung abfragen.
$ErrorActionPreference = 'Stop'
$basis = $env:PC_PROBE_BASIS
$daten = if ($env:ABLAGO_PC_DATEN) { $env:ABLAGO_PC_DATEN } else { Join-Path $env:LOCALAPPDATA 'Ablago' }
$link = Join-Path $daten 'ablago\geheim\pc-anmeldung.json'
if (-not (Test-Path $link)) { throw "Einmal-Link fehlt: $link" }

$name = 'ablagofremd'
$pw = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 20 | ForEach-Object { [char]$_ }) + '!a1'
$sicher = ConvertTo-SecureString $pw -AsPlainText -Force
if (-not (Get-LocalUser -Name $name -ErrorAction SilentlyContinue)) {
  New-LocalUser -Name $name -Password $sicher -AccountNeverExpires -PasswordNeverExpires | Out-Null
}
$aus = 'C:\Users\Public\ablago-fremd.json'
Remove-Item $aus -ErrorAction SilentlyContinue

$skript = @'
param($basis, $link, $aus)
$e = [ordered]@{}
try { Get-Content -LiteralPath $link -ErrorAction Stop | Out-Null; $e.linkLesbar = $true }
catch { $e.linkLesbar = $false; $e.linkFehler = $_.Exception.GetType().Name }
function Post($pfad, $koerper) {
  try {
    $r = Invoke-WebRequest -Uri "$basis$pfad" -Method Post -Body ($koerper | ConvertTo-Json) -ContentType 'application/json' -Headers @{ 'x-dms' = '1' } -SkipHttpErrorCheck
    return [int]$r.StatusCode
  } catch { return $_.Exception.Message }
}
$e.passwort = Post '/api/konto/anmelden' @{ email = 'x@example.org'; passwort = 'irgendein-passwort' }
$e.geraten = Post '/api/pc/anmelden' @{ wert = ('A' * 43) }
$e.status = (Invoke-RestMethod -Uri "$basis/api/konto/status").benutzer
$e | ConvertTo-Json -Compress | Set-Content -LiteralPath $aus -Encoding utf8
'@
$datei = 'C:\Users\Public\ablago-fremd.ps1'
Set-Content -LiteralPath $datei -Value $skript -Encoding utf8

$cred = New-Object System.Management.Automation.PSCredential(".\$name", $sicher)
$pwsh = (Get-Command pwsh).Source
$p = Start-Process -FilePath $pwsh -Credential $cred -WorkingDirectory 'C:\Users\Public' -WindowStyle Hidden -PassThru -Wait `
  -ArgumentList @('-NoProfile', '-NonInteractive', '-File', $datei, $basis, $link, $aus)
if (-not (Test-Path $aus)) { throw "Kein Ergebnis vom anderen Benutzer (Exit-Code $($p.ExitCode))" }
# Letzte Zeile: das Ergebnis für pc-probe.mjs.
Get-Content -LiteralPath $aus -Raw
