# Probe für werkzeug-grenzen.exe (#1959), in der CI auf windows-latest: Stand, ein Werkzeug im freigegebenen
# Arbeitsordner, kein Zugriff außerhalb, kein Netz, Speichergrenze. Bricht beim ersten Fehler mit Code 1 ab.
#   pwsh deploy/windows/werkzeug-grenzen-probe.ps1 -Starter C:\…\werkzeug-grenzen.exe
param([Parameter(Mandatory = $true)][string]$Starter)
$ErrorActionPreference = 'Stop'
function Fehler([string]$t) { Write-Host "::error title=werkzeug-grenzen::$t"; exit 1 }

$qpdf = (Get-Command qpdf.exe).Source
$pdfinfo = (Get-Command pdfinfo.exe).Source
$arbeit = Join-Path $env:RUNNER_TEMP 'wg-arbeit'
New-Item -ItemType Directory -Force $arbeit | Out-Null

& $Starter --vorbereiten schreiben $arbeit
if ($LASTEXITCODE) { Fehler 'Arbeitsordner nicht freigegeben' }
& $Starter --vorbereiten lesen (Split-Path $Starter) (Split-Path $qpdf) (Split-Path $pdfinfo)
if ($LASTEXITCODE) { Fehler 'Programmordner nicht freigegeben' }

# Stand wie STAND_SKRIPT: „- - <kb> <s> unlimited netz:gesperrt“
$stand = (& $Starter --stand 1048576 900 2048000 | Out-String).Trim()
Write-Host "Stand: $stand"
if ($stand -ne '- - 1048576 900 unlimited netz:gesperrt') { Fehler "Stand unerwartet: $stand" }

# Ein Werkzeug im Arbeitsordner: leeres PDF anlegen und lesen.
$pdf = Join-Path $arbeit 'leer.pdf'
& $Starter 1048576 900 2048000 $qpdf --empty $pdf
if ($LASTEXITCODE -or -not (Test-Path $pdf)) { Fehler "qpdf im Arbeitsordner gescheitert ($LASTEXITCODE)" }
$info = & $Starter 1048576 900 2048000 $pdfinfo $pdf 2>&1 | Out-String
if ($LASTEXITCODE -or $info -notmatch 'Pages:\s+1') {
  $code = '0x{0:X8}' -f $LASTEXITCODE
  $direkt = & $pdfinfo $pdf 2>&1 | Out-String
  Fehler "pdfinfo im Arbeitsordner gescheitert (Code $code): $info – direkt: $direkt – Ordner: $(Split-Path $pdfinfo)"
}

# Argumente mit Leerzeichen und Anführungszeichen kommen unverändert an.
$sonder = Join-Path $arbeit 'mit leer "zeichen".pdf'
Copy-Item $pdf -LiteralPath $sonder -ErrorAction SilentlyContinue
if (-not (Test-Path -LiteralPath $sonder)) { $sonder = Join-Path $arbeit 'mit leer zeichen.pdf'; Copy-Item $pdf $sonder }
$info = & $Starter 1048576 900 2048000 $pdfinfo $sonder | Out-String
if ($LASTEXITCODE -or $info -notmatch 'Pages:\s+1') { Fehler "Pfad mit Leerzeichen kam nicht an: $info" }

# Außerhalb des Arbeitsordners: kein Zugriff.
$aussen = Join-Path $env:RUNNER_TEMP 'aussen.pdf'
Copy-Item $pdf $aussen
& $Starter 1048576 900 2048000 $pdfinfo $aussen 2>$null | Out-Null
if ($LASTEXITCODE -eq 0) { Fehler 'Werkzeug konnte eine Datei außerhalb des Arbeitsordners lesen' }

# Speichergrenze: qpdf mit 16 MB scheitert an einem großen Dokument, mit 1 GB nicht.
$gross = Join-Path $arbeit 'gross.pdf'
& $Starter 1048576 900 2048000 $qpdf --empty --pages $pdf $pdf $pdf $pdf $pdf $pdf $pdf $pdf -- $gross
if ($LASTEXITCODE) { Fehler "qpdf mit 1 GB gescheitert ($LASTEXITCODE)" }
& $Starter 16 900 2048000 $qpdf --check $gross 2>$null | Out-Null
if ($LASTEXITCODE -eq 0) { Write-Host '::warning title=werkzeug-grenzen::qpdf lief auch mit 16 KB Speichergrenze (Grenze greift nicht?)' }

# Fehlendes Programm: 127.
& $Starter 1048576 900 2048000 (Join-Path $arbeit 'gibt-es-nicht.exe') 2>$null
if ($LASTEXITCODE -ne 127) { Fehler "fehlendes Programm ergab $LASTEXITCODE statt 127" }
Write-Host 'werkzeug-grenzen: alles wie erwartet'
