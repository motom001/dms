# Probe der Auswahlseite im Windows-Setup (#2483) in der CI, mit Fenster: PC und Server stehen zur Wahl, der Server
# startet das Setup als Administrator neu und fragt nach Port und Datenbank, nach dem Abbrechen geht es auf der
# Auswahlseite weiter, der PC führt zu Autostart und Verknüpfung. Installiert wird dabei nichts.
#
#   pwsh deploy/windows/auswahl-probe.ps1 -Setup <Ordner>\Ablago-Setup-<Version>.exe -Bilder <Ordner für Bilder>
#
# Mit -ServerDa (Server schon eingerichtet) nur: Der Server ist vorausgewählt.
param(
  [Parameter(Mandatory)][string]$Setup,
  [Parameter(Mandatory)][string]$Bilder,
  [switch]$ServerDa
)
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force $Bilder | Out-Null
Add-Type -AssemblyName System.Drawing
if (-not ('AblagoFenster' -as [type])) {
  Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class AblagoFenster {
  delegate bool Je(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] public struct Rect { public int L, T, R, B; }
  [DllImport("user32.dll")] static extern bool EnumWindows(Je f, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr h, Je f, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, StringBuilder l);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, int m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out Rect r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, int f);
  public static string Klasse(IntPtr h) { var s = new StringBuilder(256); GetClassName(h, s, 256); return s.ToString(); }
  public static string Text(IntPtr h) { var s = new StringBuilder(4096); SendMessage(h, 0x000D, (IntPtr)4096, s); return s.ToString(); }
  static List<IntPtr> Sichtbar(Action<Je> alle) { var r = new List<IntPtr>(); alle((h, l) => { if (IsWindowVisible(h)) r.Add(h); return true; }); return r; }
  public static List<IntPtr> Oben() { return Sichtbar(f => EnumWindows(f, IntPtr.Zero)); }
  public static List<IntPtr> Kinder(IntPtr h) { return Sichtbar(f => EnumChildWindows(h, f, IntPtr.Zero)); }
}
'@
}

function Fehler([string]$Text) { throw "✖ $Text" }
function Warte([string]$Was, [scriptblock]$Bis) {
  $ende = (Get-Date).AddMinutes(2)
  while ((Get-Date) -lt $ende) {
    $r = & $Bis
    if ($r) { return $r }
    Start-Sleep -Milliseconds 400
  }
  $da = [AblagoFenster]::Oben() | ForEach-Object { "$([AblagoFenster]::Klasse($_)): $([AblagoFenster]::Text($_))" }
  Fehler "$Was erscheint nicht. Offene Fenster: $($da -join ' | ')"
}
function Kind($Fenster, [string]$Text) {
  [AblagoFenster]::Kinder($Fenster) | Where-Object { ([AblagoFenster]::Text($_)).Replace('&', '') -like $Text } | Select-Object -First 1
}
# Das Fenster des Setups, auf dem dieser Text steht.
function Seite([string]$Text) {
  Warte "Die Seite mit dem Text $Text" { [AblagoFenster]::Oben() | Where-Object { [AblagoFenster]::Klasse($_) -eq 'TWizardForm' -and (Kind $_ $Text) } | Select-Object -First 1 }
}
function Klick($Fenster, [string]$Text) {
  $k = Kind $Fenster $Text
  if (-not $k) { Fehler "$Text fehlt auf der Seite" }
  [AblagoFenster]::PostMessage($k, 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null # BM_CLICK
  Start-Sleep -Milliseconds 500
}
function Gewaehlt($Fenster, [string]$Text) { [AblagoFenster]::SendMessage((Kind $Fenster $Text), 0x00F0, [IntPtr]::Zero, [IntPtr]::Zero) -eq [IntPtr]1 } # BM_GETCHECK
function Bild($Fenster, [string]$Name) {
  Start-Sleep -Milliseconds 700
  $r = New-Object AblagoFenster+Rect
  [AblagoFenster]::GetWindowRect($Fenster, [ref]$r) | Out-Null
  $b = New-Object System.Drawing.Bitmap ($r.R - $r.L), ($r.B - $r.T)
  $g = [System.Drawing.Graphics]::FromImage($b)
  $dc = $g.GetHdc()
  [AblagoFenster]::PrintWindow($Fenster, $dc, 2) | Out-Null
  $g.ReleaseHdc($dc)
  $b.Save((Join-Path $Bilder "$Name.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $b.Dispose()
}
# Abbrechen und die Rückfrage mit „Ja“ beantworten.
function BrichAb($Fenster) {
  Klick $Fenster 'Abbrechen'
  $frage = Warte 'Die Rückfrage beim Abbrechen' { [AblagoFenster]::Oben() | Where-Object { [AblagoFenster]::Klasse($_) -eq '#32770' -and (Kind $_ 'Ja') } | Select-Object -First 1 }
  Klick $frage 'Ja'
}

$titel = 'Wie möchtest du Ablago nutzen?'
$pc = 'Nur für mich an diesem PC'
$server = 'Als Server für mehrere im Netz'
$p = Start-Process -FilePath $Setup -ArgumentList '/LANG=de', '/SP-' -PassThru
try {
  $f = Seite $titel
  if ($ServerDa) {
    Bild $f 'auswahl-server-da'
    if (-not (Gewaehlt $f $server)) { Fehler 'Der Server ist schon eingerichtet, aber nicht vorausgewählt' }
    BrichAb $f
  } else {
    Bild $f 'auswahl'
    if (-not (Gewaehlt $f $pc) -or (Gewaehlt $f $server)) { Fehler 'Vorausgewählt ist nicht der PC' }
    Klick $f $server
    if ((Gewaehlt $f $pc) -or -not (Gewaehlt $f $server)) { Fehler 'Der Server lässt sich nicht wählen' }
    Klick $f 'Weiter*'
    $s = Seite 'HTTPS-Port:'
    if ([AblagoFenster]::IsWindowVisible($f)) { Fehler 'Beide Fenster des Setups sind offen' }
    Bild $s 'server'
    BrichAb $s
    $f = Seite $titel
    Klick $f $pc
    Klick $f 'Weiter*'
    $f = Seite 'Zusätzliche Aufgaben auswählen'
    Bild $f 'pc'
    BrichAb $f
  }
  if (-not $p.WaitForExit(60000)) { Fehler 'Das Setup endet nach dem Abbrechen nicht' }
} finally {
  if (-not $p.HasExited) { $p.Kill($true) }
}
Write-Host "✔ Auswahlseite: $(if ($ServerDa) { 'eingerichteter Server ist vorausgewählt' } else { 'PC und Server lassen sich wählen, Abbrechen führt zurück' })"
