# Werkzeuge für Ablago unter Windows (#1959): PostgreSQL 18 (EDB-Binärpaket), poppler und qpdf als Windows-Programme.
# Lädt nach $Ziel, legt die bin-Ordner in GITHUB_PATH (wenn gesetzt) und gibt die Versionen aus. Ohne Adminrechte.
#   pwsh .github/werkzeuge/windows-werkzeuge.ps1 -Ziel C:\ablago-werkzeuge
param(
  [Parameter(Mandatory = $true)][string]$Ziel,
  [int]$PgHaupt = 18,
  # Nur PostgreSQL (z. B. eine ältere Hauptversion für die Probe von pg_upgrade im Installer, #1961).
  [switch]$NurPostgres
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
New-Item -ItemType Directory -Force -Path $Ziel | Out-Null

function Lade([string]$Url, [string]$Datei) {
  for ($i = 1; $i -le 3; $i++) {
    try { Invoke-WebRequest -Uri $Url -OutFile $Datei -UseBasicParsing; return } catch {
      if ($i -eq 3) { throw }
      Start-Sleep -Seconds (5 * $i)
    }
  }
}
function GitHubRelease([string]$Repo) {
  $h = @{ 'User-Agent' = 'ablago-ci'; 'Accept' = 'application/vnd.github+json' }
  if ($env:GH_TOKEN) { $h['Authorization'] = "Bearer $env:GH_TOKEN" }
  Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/latest" -Headers $h
}
function Entpacke([string]$Zip, [string]$Nach) {
  if (Test-Path $Nach) { Remove-Item -Recurse -Force $Nach }
  Expand-Archive -Path $Zip -DestinationPath $Nach
}

$pfade = @()

# PostgreSQL: höchste Unterversion von $PgHaupt, die es als ZIP gibt (EDB veröffentlicht ohne Liste).
$pg = Join-Path $Ziel 'pgsql'
if (-not (Test-Path (Join-Path $pg 'bin\pg_ctl.exe'))) {
  $zip = Join-Path $Ziel 'pg.zip'
  $gefunden = $null
  for ($n = 20; $n -ge 0 -and -not $gefunden; $n--) {
    $url = "https://get.enterprisedb.com/postgresql/postgresql-$PgHaupt.$n-1-windows-x64-binaries.zip"
    try { Invoke-WebRequest -Uri $url -Method Head -UseBasicParsing | Out-Null; $gefunden = $url } catch { }
  }
  if (-not $gefunden) { throw "Kein PostgreSQL $PgHaupt als ZIP gefunden" }
  Write-Host "PostgreSQL: $gefunden"
  Lade $gefunden $zip
  $tmp = Join-Path $Ziel 'pg-tmp'
  Entpacke $zip $tmp
  Move-Item (Join-Path $tmp 'pgsql') $pg
  Remove-Item -Recurse -Force $tmp, $zip
}
$pfade += Join-Path $pg 'bin'

if (-not $NurPostgres) {
  # poppler (pdftoppm, pdftotext …): Windows-Bau aus conda-forge.
  $pop = Join-Path $Ziel 'poppler'
  if (-not (Get-ChildItem -Path $pop -Recurse -Filter pdftotext.exe -ErrorAction SilentlyContinue)) {
    $r = GitHubRelease 'oschwartz10612/poppler-windows'
    $a = $r.assets | Where-Object { $_.name -like '*.zip' } | Select-Object -First 1
    Write-Host "poppler: $($a.browser_download_url)"
    $zip = Join-Path $Ziel 'poppler.zip'
    Lade $a.browser_download_url $zip
    Entpacke $zip $pop
    Remove-Item $zip
  }
  $pfade += (Get-ChildItem -Path $pop -Recurse -Filter pdftotext.exe | Select-Object -First 1).DirectoryName

  # qpdf: offizieller Windows-Bau (MSVC, 64 Bit).
  $q = Join-Path $Ziel 'qpdf'
  if (-not (Get-ChildItem -Path $q -Recurse -Filter qpdf.exe -ErrorAction SilentlyContinue)) {
    $r = GitHubRelease 'qpdf/qpdf'
    $a = $r.assets | Where-Object { $_.name -like '*msvc64.zip' } | Select-Object -First 1
    Write-Host "qpdf: $($a.browser_download_url)"
    $zip = Join-Path $Ziel 'qpdf.zip'
    Lade $a.browser_download_url $zip
    Entpacke $zip $q
    Remove-Item $zip
  }
  $pfade += (Get-ChildItem -Path $q -Recurse -Filter qpdf.exe | Select-Object -First 1).DirectoryName
}

& (Join-Path $pg 'bin\postgres.exe') --version
# Nur PostgreSQL: nicht in den Suchpfad (es soll das mitgelieferte nicht verdecken).
if ($NurPostgres) { exit 0 }
foreach ($p in $pfade) {
  if ($env:GITHUB_PATH) { Add-Content -Path $env:GITHUB_PATH -Value $p }
  $env:PATH = "$p;$env:PATH"
}
& pdftotext -v 2>&1 | Select-Object -First 1
& qpdf --version | Select-Object -First 1
