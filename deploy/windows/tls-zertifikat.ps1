# Zertifikat für HTTPS des Windows-Dienstes (#1962), aufgerufen vom Server-Installer (mit Adminrechten):
# für den Rechnernamen und localhost, ausgestellt von einer eigenen Stelle dieses Rechners. Liegt schon eins da (auch ein
# eigenes), bleibt es; zum Erneuern ablago.pfx löschen und das Skript (oder das Setup) erneut ausführen.
#
#   <Ordner>\ablago.pfx       Zertifikat mit Schlüssel (für Ablago)
#   <Ordner>\passwort.txt     Kennwort der PFX-Datei
#   <Ordner>\ablago.cer       Zertifikat der Stelle – zum Verteilen an die Geräte, die Ablago vertrauen sollen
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

# Eigene kleine Zertifizierungsstelle dieses Rechners (zehn Jahre): ihr vertrauen die Geräte im Netz (ablago.cer). Ihr
# Schlüssel bleibt nicht exportierbar im Zertifikatsspeicher des Rechners – so erneuert ein späterer Lauf nur das
# Serverzertifikat, und die Geräte müssen nichts neu einrichten. Browser und Node.js nehmen ein selbst signiertes
# Serverzertifikat ohne Zertifizierungsstelle nicht als Vertrauensanker.
$ca = Get-ChildItem Cert:\LocalMachine\My | Where-Object { $_.FriendlyName -eq 'Ablago CA' -and $_.HasPrivateKey -and $_.NotAfter -gt (Get-Date).AddYears(1) } |
  Sort-Object NotAfter -Descending | Select-Object -First 1
if (-not $ca) {
  $ca = New-SelfSignedCertificate -Subject "CN=Ablago CA ($env:COMPUTERNAME)" -FriendlyName 'Ablago CA' -CertStoreLocation Cert:\LocalMachine\My `
    -NotAfter (Get-Date).AddYears(10) -KeyExportPolicy NonExportable -KeyAlgorithm RSA -KeyLength 3072 `
    -KeyUsage CertSign, CRLSign, DigitalSignature -TextExtension @('2.5.29.19={critical}{text}CA=true&pathlength=0')
}
# Serverzertifikat: höchstens 825 Tage, mehr nehmen Apple-Geräte auch von eigenen Stellen nicht an.
$z = New-SelfSignedCertificate -Type SSLServerAuthentication -DnsName $namen -Signer $ca -CertStoreLocation Cert:\LocalMachine\My `
  -NotAfter (Get-Date).AddDays(825) -KeyExportPolicy Exportable -KeyAlgorithm RSA -KeyLength 2048 -FriendlyName 'Ablago'
try {
  $bytes = New-Object byte[] 24
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $kennwort = [Convert]::ToBase64String($bytes)
  Export-PfxCertificate -Cert $z -FilePath $pfx -ChainOption BuildChain -Password (ConvertTo-SecureString $kennwort -AsPlainText -Force) | Out-Null
  # Als PEM (Base64): nehmen Windows, macOS, iOS, Android und Node.js (NODE_EXTRA_CA_CERTS) gleichermaßen.
  $pem = "-----BEGIN CERTIFICATE-----`n" + [Convert]::ToBase64String($ca.RawData, 'InsertLineBreaks').Replace("`r`n", "`n") + "`n-----END CERTIFICATE-----`n"
  Set-Content -Path (Join-Path $Ordner 'ablago.cer') -Value $pem -NoNewline -Encoding ascii
  Set-Content -Path (Join-Path $Ordner 'passwort.txt') -Value $kennwort -NoNewline -Encoding ascii
} finally {
  Remove-Item -Path "Cert:\LocalMachine\My\$($z.Thumbprint)" -Force
}
Write-Host "Zertifikat angelegt für $($namen -join ', ') (Stelle: $($ca.Subject), gültig bis $($z.NotAfter.ToString('yyyy-MM-dd')))"
Stop-Transcript | Out-Null
