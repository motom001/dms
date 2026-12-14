# Zertifikat für HTTPS des Windows-Dienstes (#1962), aufgerufen vom Server-Installer (mit Adminrechten):
# selbst signiert für den Rechnernamen und localhost, fünf Jahre gültig. Liegt schon eins da (auch ein eigenes), bleibt es.
#
#   <Ordner>\ablago.pfx       Zertifikat mit Schlüssel (für Ablago)
#   <Ordner>\passwort.txt     Kennwort der PFX-Datei
#   <Ordner>\ablago.cer       nur das Zertifikat – zum Verteilen an die Geräte, die ihm vertrauen sollen
#
# Eigenes Zertifikat: ablago.pfx und passwort.txt ersetzen, dann den Dienst neu starten.
param([Parameter(Mandatory)][string]$Ordner)
# Startet jemand den Installer aus PowerShell 7, erbt Windows PowerShell dessen Modulpfade und lädt die falschen Module
# (dann fehlt etwa das Laufwerk Cert:). Darum nur die Module von Windows PowerShell.
$env:PSModulePath = @(
  (Join-Path $env:ProgramFiles 'WindowsPowerShell\Modules'),
  (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\Modules')
) -join ';'
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force $Ordner | Out-Null
Start-Transcript -Path (Join-Path $Ordner 'tls-zertifikat.log') -Append | Out-Null
$pfx = Join-Path $Ordner 'ablago.pfx'
if (Test-Path $pfx) { Write-Host "Zertifikat vorhanden: $pfx"; Stop-Transcript | Out-Null; exit 0 }

$namen = @($env:COMPUTERNAME, 'localhost')
try {
  $fqdn = [System.Net.Dns]::GetHostEntry($env:COMPUTERNAME).HostName
  if ($fqdn -and $namen -notcontains $fqdn) { $namen += $fqdn }
} catch { }
$z = New-SelfSignedCertificate -DnsName $namen -CertStoreLocation Cert:\LocalMachine\My -NotAfter (Get-Date).AddYears(5) `
  -KeyExportPolicy Exportable -KeyAlgorithm RSA -KeyLength 2048 -FriendlyName 'Ablago'
try {
  $bytes = New-Object byte[] 24
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $kennwort = [Convert]::ToBase64String($bytes)
  Export-PfxCertificate -Cert $z -FilePath $pfx -Password (ConvertTo-SecureString $kennwort -AsPlainText -Force) | Out-Null
  Export-Certificate -Cert $z -FilePath (Join-Path $Ordner 'ablago.cer') | Out-Null
  Set-Content -Path (Join-Path $Ordner 'passwort.txt') -Value $kennwort -NoNewline -Encoding ascii
} finally {
  Remove-Item -Path "Cert:\LocalMachine\My\$($z.Thumbprint)" -Force
}
Write-Host "Zertifikat angelegt für $($namen -join ', ')"
Stop-Transcript | Out-Null
