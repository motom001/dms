# Probe der Wahl zwischen PC und Server im Windows-Setup (#2483) in der CI, mit Fenster: Der PC führt zu Autostart und
# Verknüpfung, der Server zu Port und Datenbank. Installiert wird dabei nichts, jedes Setup wird abgebrochen.
#
#   pwsh deploy/windows/auswahl-probe.ps1 -Setup <Ordner>\Ablago-Setup-<Version>.exe -Bilder <Ordner für Bilder>
#
# Mit -ServerDa (Server schon eingerichtet): Wer dann den PC wählt, wird gefragt, und „Nein“ beendet das Setup.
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
  $da = [AblagoFenster]::Oben() | Where-Object { [AblagoFenster]::Klasse($_) -in 'TWizardForm', '#32770' } | ForEach-Object {
    "$([AblagoFenster]::Klasse($_)): $([AblagoFenster]::Text($_)) [$(([AblagoFenster]::Kinder($_) | ForEach-Object { [AblagoFenster]::Text($_) }) -join '; ')]"
  }
  Fehler "$Was erscheint nicht. Offene Fenster: $($da -join ' | ')"
}
function Kind($Fenster, [string]$Text) {
  [AblagoFenster]::Kinder($Fenster) | Where-Object { ([AblagoFenster]::Text($_)).Replace('&', '') -like $Text } | Select-Object -First 1
}
# Das Fenster mit dieser Klasse, auf dem dieser Text steht: TWizardForm ist das Setup, #32770 ein Dialog von Windows.
function Fenster([string]$Klasse, [string]$Text) {
  Warte "Das Fenster mit dem Text $Text" { [AblagoFenster]::Oben() | Where-Object { [AblagoFenster]::Klasse($_) -eq $Klasse -and (Kind $_ $Text) } | Select-Object -First 1 }
}
function Klick($Fenster, [string]$Text) {
  $k = Kind $Fenster $Text
  if (-not $k) { Fehler "$Text fehlt auf der Seite" }
  [AblagoFenster]::PostMessage($k, 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null # BM_CLICK
  Start-Sleep -Milliseconds 500
}
# Eine Rückfrage (MsgBox) beantworten: Ihre Knöpfe heißen in der Sprache von Windows, die Nummern bleiben gleich.
function Antworte($Fenster, [int]$Knopf) { [AblagoFenster]::PostMessage($Fenster, 0x0111, [IntPtr]$Knopf, [IntPtr]::Zero) | Out-Null } # WM_COMMAND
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
# Setup starten, eine Wahl treffen, $Dann ausführen und auf das Ende des Setups warten.
function Waehle([string]$Wahl, [string]$Bild, [scriptblock]$Dann) {
  $p = Start-Process -FilePath $Setup -ArgumentList '/LANG=de', '/SP-' -PassThru
  try {
    $f = Fenster '#32770' "$Wahl*"
    if ($Bild) { Bild $f $Bild }
    Klick $f "$Wahl*"
    & $Dann
    if (-not $p.WaitForExit(60000)) { Fehler 'Das Setup endet nach dem Abbrechen nicht' }
  } finally {
    if (-not $p.HasExited) { $p.Kill($true) }
  }
}
# Die Seite des Setups mit diesem Text abwarten, abbrechen und die Rückfrage mit „Ja“ beantworten.
function SeiteUndAbbrechen([string]$Text, [string]$Bild) {
  $f = Fenster 'TWizardForm' $Text
  Bild $f $Bild
  Klick $f 'Abbrechen'
  Antworte (Fenster '#32770' '*Setup verlassen?*') 6 # IDYES
}

$pc = 'Nur für mich an diesem PC'
$server = 'Als Server für mehrere im Netz'
if ($ServerDa) {
  Waehle $pc '' {
    $f = Fenster '#32770' '*schon als Server eingerichtet*'
    Bild $f 'server-da'
    Antworte $f 7 # IDNO
  }
  Write-Host '✔ Server schon eingerichtet: Vor einem zweiten Ablago für den PC fragt das Setup nach'
} else {
  Waehle $server 'wahl' { SeiteUndAbbrechen 'HTTPS-Port:' 'server' }
  Waehle $pc '' { SeiteUndAbbrechen 'Zusätzliche Aufgaben auswählen' 'pc' }
  Write-Host '✔ Das Setup lässt zwischen PC und Server wählen'
}
