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

# Ein Werkzeug im Arbeitsordner: einen Brief (eine Seite) mit qpdf kopieren und mit pdfinfo lesen.
$brief = Join-Path $arbeit 'brief.pdf'
Copy-Item (Join-Path $PSScriptRoot '..\..\shared\leistungen\testdateien\brief.pdf') $brief
$pdf = Join-Path $arbeit 'kopie.pdf'
& $Starter 1048576 900 2048000 $qpdf $brief $pdf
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
if ($LASTEXITCODE -eq 0) { Write-Host "Großes Dokument: $((Get-Item $gross).Length) Byte" }
if ($LASTEXITCODE) { Fehler "qpdf mit 1 GB gescheitert ($LASTEXITCODE)" }
# Speichergrenze: pdftoppm mit 3000 dpi (Seite rund 2,6 GB) scheitert bei 256 MB, mit 72 dpi geht es.
$pdftoppm = (Get-Command pdftoppm.exe).Source
& $Starter 1048576 900 2048000 $pdftoppm -r 72 -png -singlefile $pdf (Join-Path $arbeit 'klein')
if ($LASTEXITCODE -or -not (Test-Path (Join-Path $arbeit 'klein.png'))) { Fehler "pdftoppm mit 72 dpi gescheitert ($LASTEXITCODE)" }
$aus = & $Starter 262144 900 2048000 $pdftoppm -r 3000 -png -singlefile $pdf (Join-Path $arbeit 'riesig') 2>&1 | Out-String
$bild = Join-Path $arbeit 'riesig.png'
if ($LASTEXITCODE -eq 0 -and $aus -notmatch 'Out of memory|Bogus memory|bad_alloc' -and (Test-Path $bild) -and (Get-Item $bild).Length -gt 1MB) {
  Fehler 'pdftoppm rechnete mit 256 MB Speichergrenze eine Seite mit 3000 dpi – die Grenze greift nicht'
}
Write-Host "Speichergrenze greift (Code $LASTEXITCODE): $($aus.Trim() | Select-Object -First 1)"

# Fehlendes Programm: 127.
& $Starter 1048576 900 2048000 (Join-Path $arbeit 'gibt-es-nicht.exe') 2>$null
if ($LASTEXITCODE -ne 127) { Fehler "fehlendes Programm ergab $LASTEXITCODE statt 127" }
Write-Host 'werkzeug-grenzen: alles wie erwartet'
