# Windows-Installer von Ablago (#1961): baut aus dem gebauten Repository eine Fassung und daraus mit Inno Setup
# Ablago-Setup-<Version>.exe samt .sha256.
#
#   npm ci; npm run build                                         vorher, mit Node.js aus package.json (engines)
#   pwsh deploy/windows/bauen.ps1 -Ausgabe <Ordner> -Werkzeuge C:\ablago-werkzeuge
#
# Parameter:
#   -Version     Version der Fassung (Vorgabe: version aus package.json)
#   -Werkzeuge   Ordner von .github/werkzeuge/windows-werkzeuge.ps1 (pgsql, poppler, qpdf)
#   -PgOrdner    anderes PostgreSQL (Ordner pgsql mit bin, lib, share) – für die Probe mit älterer Hauptversion
#   -Stufe       vorhandene Fassung wiederverwenden (nur Version, PostgreSQL und Installer neu)
#   -Server      zusätzlich Ablago-Server-Setup-<Version>.exe (Windows-Dienst mit HTTPS, #1962) aus derselben Fassung
#
# Aufbau einer Fassung (später <Installation>\fassungen\<Version>):
#   Ablago.exe, ablago.ico      Taskleisten-Programm (deploy/windows/starter/Ablago.cs, Fassungen.cs)
#   AblagoDienst.exe            Windows-Dienst für den Server (deploy/windows/starter/Dienst.cs, Fassungen.cs)
#   tls-zertifikat.ps1          selbstsigniertes Zertifikat für den Server
#   node\node.exe               Node.js in der Hauptversion aus package.json
#   server\, web\, shared\, node_modules\   Ablago wie im Linux-Paket (deploy/linux/bauen.sh)
#   bin\werkzeug-grenzen.exe    Startprogramm der Dokumentwerkzeuge (#1959)
#   pgsql\                      PostgreSQL (bin, lib, share)
#   poppler\bin, qpdf\bin       Dokumentwerkzeuge
#   fassung.json                Version, Commit, Bauzeit
param(
  [Parameter(Mandatory = $true)][string]$Ausgabe,
  [string]$Version,
  [string]$Werkzeuge = 'C:\ablago-werkzeuge',
  [string]$PgOrdner,
  [string]$Stufe,
  [switch]$Server
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Wurzel = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
New-Item -ItemType Directory -Force $Ausgabe | Out-Null
$Ausgabe = (Resolve-Path $Ausgabe).Path
$paket = Get-Content (Join-Path $Wurzel 'package.json') -Raw | ConvertFrom-Json
if (-not $Version) { $Version = $paket.version }
$Version = $Version.TrimStart('v')
if ($Version -notmatch '^\d+\.\d+\.\d+(-[\w.]+)?$') { throw "Version $Version ungültig" }
$nummer = ($Version -split '-')[0]

function Pruefe([string]$Was) { if ($LASTEXITCODE) { throw "$Was endete mit $LASTEXITCODE" } }

if (-not $Stufe) {
  $soll = $paket.engines.node -replace '\.x$', ''
  $ist = (node -p 'process.versions.node.split(".")[0]').Trim()
  if ($ist -ne $soll) { throw "Node.js $ist statt $soll (engines in package.json)" }
  foreach ($d in 'server\dist', 'web\dist') {
    if (-not (Test-Path (Join-Path $Wurzel $d))) { throw "$d fehlt – erst npm run build" }
  }
  $Stufe = Join-Path $Ausgabe 'stufe'
  if (Test-Path $Stufe) { Remove-Item -Recurse -Force $Stufe }
  foreach ($d in 'server', 'web', 'shared', 'node', 'bin') { New-Item -ItemType Directory -Force (Join-Path $Stufe $d) | Out-Null }

  # Abhängigkeiten zur Laufzeit wie im Image: nur die des Servers, verschlankt (#1399).
  Copy-Item (Join-Path $Wurzel 'package.json'), (Join-Path $Wurzel 'package-lock.json') $Stufe
  Copy-Item (Join-Path $Wurzel 'server\package.json') (Join-Path $Stufe 'server')
  Copy-Item (Join-Path $Wurzel 'web\package.json') (Join-Path $Stufe 'web')
  Push-Location $Stufe
  try { npm ci --omit=dev --workspace server --no-audit --no-fund --loglevel=error; Pruefe 'npm ci' } finally { Pop-Location }
  bash (Join-Path $Wurzel 'deploy/image/abhaengigkeiten-verschlanken.sh').Replace('\', '/') ((Join-Path $Stufe 'node_modules').Replace('\', '/'))
  Pruefe 'abhaengigkeiten-verschlanken.sh'
  foreach ($d in 'dist', 'migrations', 'schriften', 'lizenzen', 'beigelegt') { Copy-Item -Recurse (Join-Path $Wurzel "server\$d") (Join-Path $Stufe 'server') }
  Copy-Item -Recurse (Join-Path $Wurzel 'shared\entdecken') (Join-Path $Stufe 'shared')
  # Release-Notizen für „Was ist neu“ (#2384) wie im Image.
  $notizen = New-Item -ItemType Directory (Join-Path $Stufe 'server\releases')
  Copy-Item (Join-Path $Wurzel 'docs\releases\v*.md') $notizen
  Copy-Item -Recurse (Join-Path $Wurzel 'web\dist') (Join-Path $Stufe 'web')
  Copy-Item (Join-Path $Wurzel 'LICENSE'), (Join-Path $Wurzel 'NOTICE') $Stufe

  # Node.js mit Lizenz.
  $node = (Get-Command node).Source
  Copy-Item $node (Join-Path $Stufe 'node\node.exe')
  $lizenz = Join-Path (Split-Path $node) 'LICENSE'
  if (Test-Path $lizenz) { Copy-Item $lizenz (Join-Path $Stufe 'node') }

  # Startprogramm der Dokumentwerkzeuge und Taskleisten-Programm.
  gcc -municode -O2 -Wall -Wextra -Werror -o (Join-Path $Stufe 'bin\werkzeug-grenzen.exe') (Join-Path $Wurzel 'deploy\windows\werkzeug-grenzen.c') -luserenv -ladvapi32 -lws2_32
  Pruefe 'gcc'
  Copy-Item (Join-Path $Wurzel 'web\public\favicon.ico') (Join-Path $Stufe 'ablago.ico')
  $csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
  $quellen = Join-Path $Wurzel 'deploy\windows\starter'
  & $csc /nologo /target:winexe /optimize "/out:$(Join-Path $Stufe 'Ablago.exe')" "/win32icon:$(Join-Path $Stufe 'ablago.ico')" `
    /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll /r:Microsoft.CSharp.dll /r:System.Core.dll `
    (Join-Path $quellen 'Ablago.cs') (Join-Path $quellen 'Fassungen.cs')
  Pruefe 'csc Ablago.exe'
  & $csc /nologo /target:exe /optimize "/out:$(Join-Path $Stufe 'AblagoDienst.exe')" "/win32icon:$(Join-Path $Stufe 'ablago.ico')" `
    /r:System.ServiceProcess.dll /r:System.Windows.Forms.dll /r:System.Web.Extensions.dll /r:System.Core.dll `
    (Join-Path $quellen 'Dienst.cs') (Join-Path $quellen 'Fassungen.cs')
  Pruefe 'csc AblagoDienst.exe'
  Copy-Item (Join-Path $Wurzel 'deploy\windows\tls-zertifikat.ps1') $Stufe

  # Dokumentwerkzeuge: der Ordner mit den Programmen (samt DLLs) als bin.
  foreach ($w in @(@{ Name = 'poppler'; Exe = 'pdftotext.exe' }, @{ Name = 'qpdf'; Exe = 'qpdf.exe' })) {
    $exe = Get-ChildItem -Path (Join-Path $Werkzeuge $w.Name) -Recurse -Filter $w.Exe | Select-Object -First 1
    if (-not $exe) { throw "$($w.Exe) fehlt unter $Werkzeuge" }
    $ziel = Join-Path $Stufe "$($w.Name)\bin"
    New-Item -ItemType Directory -Force $ziel | Out-Null
    Copy-Item (Join-Path $exe.DirectoryName '*') $ziel -Recurse
  }
}

# PostgreSQL: nur bin, lib und share (ohne pgAdmin, StackBuilder, Kopfdateien, Symbole).
if (-not $PgOrdner) { $PgOrdner = Join-Path $Werkzeuge 'pgsql' }
$pg = Join-Path $Stufe 'pgsql'
if (Test-Path $pg) { Remove-Item -Recurse -Force $pg }
foreach ($d in 'bin', 'lib', 'share') { Copy-Item -Recurse (Join-Path $PgOrdner $d) (Join-Path $pg $d) }
Get-ChildItem (Join-Path $pg 'bin') -Filter '*.pdb' -ErrorAction SilentlyContinue | Remove-Item -Force
foreach ($d in 'pgAdmin 4', 'stackbuilder') { $x = Join-Path $pg "bin\$d"; if (Test-Path $x) { Remove-Item -Recurse -Force $x } }
$pgVersion = (& (Join-Path $pg 'bin\postgres.exe') --version)
Write-Host "PostgreSQL in der Fassung: $pgVersion"

$commit = (git -C $Wurzel rev-parse --short HEAD 2>$null)
@{ version = $Version; commit = "$commit"; gebaut = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ') } |
  ConvertTo-Json | Set-Content -Encoding utf8NoBOM (Join-Path $Stufe 'fassung.json')

# Inno Setup: vorhanden oder über Chocolatey.
function FindeIscc {
  Get-ChildItem 'C:\Program Files*\Inno Setup*\ISCC.exe' -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
}
$iscc = FindeIscc
if (-not $iscc) {
  choco install innosetup -y --no-progress | Out-Host
  $iscc = FindeIscc
}
if (-not $iscc) { throw 'Inno Setup (ISCC.exe) nicht gefunden' }
$setups = @(@{ Name = "Ablago-Setup-$Version.exe"; Schalter = @() })
if ($Server) { $setups += @{ Name = "Ablago-Server-Setup-$Version.exe"; Schalter = @('/DServer') } }
foreach ($p in $setups) {
  & $iscc /Q "/DVersion=$Version" "/DNummer=$nummer" "/DStufe=$Stufe" @($p.Schalter) "/O$Ausgabe" (Join-Path $Wurzel 'deploy\windows\installer\ablago.iss')
  Pruefe "ISCC $($p.Name)"
  $setup = Join-Path $Ausgabe $p.Name
  $summe = (Get-FileHash -Algorithm SHA256 $setup).Hash.ToLowerInvariant()
  Set-Content -Encoding ascii -NoNewline -Path "$setup.sha256" -Value "$summe  $($p.Name)`n"
  $mb = [math]::Round((Get-Item $setup).Length / 1MB, 1)
  Write-Host "✔ $setup ($mb MB, sha256 $summe)"
}
