; Installer von Ablago für Windows (#1961), Inno Setup 6. Gebaut von deploy/windows/bauen.ps1:
;   ISCC /DVersion=0.354.0 /DNummer=0.354.0 /DStufe=<Ordner der Fassung> /O<Ausgabe> ablago.iss
;
; - Pro Benutzer ohne Adminrechte nach %LOCALAPPDATA%\Programs\Ablago, Eintrag im Startmenü, Autostart bei der
;   Anmeldung (abwählbar), Deinstallation unter „Apps“.
; - Jede Fassung in einem eigenen Unterordner (fassungen\<Version>), eingetragen als „naechste“ in fassungen.ini.
;   Ablago.exe im Installationsordner schaltet beim nächsten Start um, solange Ablago nicht läuft – ein Update aus dem
;   laufenden Ablago (Updater, server/src/pc/update.ts) stört so nichts. Wird die neue Fassung nicht bereit, geht
;   Ablago auf die vorige zurück (deploy/windows/starter/Ablago.cs).
; - Die Daten liegen getrennt unter %LOCALAPPDATA%\Ablago. Die Deinstallation fragt, ob sie gelöscht werden sollen
;   (Vorgabe: nein); still nur mit /DATENLOESCHEN.

#ifndef Version
  #error Version fehlt (/DVersion=...)
#endif
#ifndef Nummer
  #define Nummer Version
#endif
#ifndef Stufe
  #error Stufe fehlt (/DStufe=<Ordner der Fassung>)
#endif

[Setup]
AppId={{6F1B4C2A-0D3E-4E7B-9A51-7C2E5B8D1A40}
AppName=Ablago
AppVersion={#Version}
AppVerName=Ablago {#Version}
AppPublisher=Ablago
AppPublisherURL=https://ablago.app
AppSupportURL=https://github.com/motom001/dms/issues
VersionInfoVersion={#Nummer}
VersionInfoProductName=Ablago
VersionInfoDescription=Ablago – Installer
PrivilegesRequired=lowest
DefaultDirName={userpf}\Ablago
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=yes
UsePreviousTasks=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
OutputBaseFilename=Ablago-Setup-{#Version}
SetupIconFile={#Stufe}\ablago.ico
UninstallDisplayIcon={app}\Ablago.exe
UninstallDisplayName=Ablago
WizardStyle=modern
Compression=lzma2
SolidCompression=yes
; Ablago läuft beim Update weiter (neue Fassung in eigenem Ordner): nichts schließen lassen.
CloseApplications=no
RestartApplications=no
SetupLogging=yes

[Languages]
Name: "de"; MessagesFile: "compiler:Languages\German.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"

[CustomMessages]
de.Autostart=Ablago bei der Anmeldung starten (im Hintergrund, Symbol in der Taskleiste)
en.Autostart=Start Ablago when I sign in (in the background, icon in the taskbar)
de.Desktop=Verknüpfung auf dem Desktop
en.Desktop=Shortcut on the desktop
de.Starten=Ablago jetzt starten
en.Starten=Start Ablago now
de.DatenFrage=Sollen auch deine Dokumente und alle Daten von Ablago gelöscht werden?%n%n%1%n%nWähle „Nein“, um sie zu behalten – zum Beispiel für eine spätere Neuinstallation.
en.DatenFrage=Do you also want to delete your documents and all Ablago data?%n%n%1%n%nChoose "No" to keep them, for example to reinstall later.

[Tasks]
Name: "autostart"; Description: "{cm:Autostart}"
Name: "desktop"; Description: "{cm:Desktop}"; Flags: unchecked

[Files]
; Startprogramm im Installationsordner (wählt die Fassung).
Source: "{#Stufe}\Ablago.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Stufe}\ablago.ico"; DestDir: "{app}"; Flags: ignoreversion
; Die Fassung selbst. Läuft genau diese schon (Neuinstallation derselben Version), bleibt sie, wie sie ist.
Source: "{#Stufe}\*"; DestDir: "{app}\fassungen\{#Version}"; Flags: ignoreversion recursesubdirs createallsubdirs; Check: not FassungLaeuft

[Icons]
Name: "{userprograms}\Ablago"; Filename: "{app}\Ablago.exe"; IconFilename: "{app}\ablago.ico"
Name: "{userdesktop}\Ablago"; Filename: "{app}\Ablago.exe"; IconFilename: "{app}\ablago.ico"; Tasks: desktop

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "Ablago"; ValueData: """{app}\Ablago.exe"" --hintergrund"; Flags: uninsdeletevalue; Tasks: autostart

[Run]
Filename: "{app}\Ablago.exe"; Description: "{cm:Starten}"; Flags: postinstall nowait skipifsilent

[UninstallRun]
; Ablago und sein PostgreSQL geordnet beenden, bevor die Dateien gehen.
Filename: "{app}\Ablago.exe"; Parameters: "--beenden"; Flags: runhidden waituntilterminated; RunOnceId: "AblagoBeenden"

[UninstallDelete]
Type: filesandordirs; Name: "{app}\fassungen"
Type: files; Name: "{app}\fassungen.ini"
Type: dirifempty; Name: "{app}"

[Code]
function FassungLaeuft: Boolean;
begin
  Result := DirExists(ExpandConstant('{app}\fassungen\{#Version}')) and CheckForMutexes('Local\Ablago-Starter') and
    (GetIniString('Ablago', 'aktuell', '', ExpandConstant('{app}\fassungen.ini')) = '{#Version}');
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Ini: String;
begin
  if CurStep = ssPostInstall then
  begin
    Ini := ExpandConstant('{app}\fassungen.ini');
    // Neu installiert: gilt ab dem nächsten Start (Ablago.exe im Installationsordner schaltet um).
    if GetIniString('Ablago', 'aktuell', '', Ini) <> '{#Version}' then
      SetIniString('Ablago', 'naechste', '{#Version}', Ini)
    else
      SetIniString('Ablago', 'naechste', '', Ini);
    // Ausdrücklich (neu) installiert: ein früherer Fehlschlag dieser Version zählt nicht mehr.
    if GetIniString('Ablago', 'fehlgeschlagen', '', Ini) = '{#Version}' then
      SetIniString('Ablago', 'fehlgeschlagen', '', Ini);
  end;
end;

function HatParameter(Name: String): Boolean;
var
  I: Integer;
begin
  Result := False;
  for I := 1 to ParamCount do
    if CompareText(ParamStr(I), Name) = 0 then
      Result := True;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  Daten: String;
  Loeschen: Boolean;
begin
  if CurUninstallStep = usPostUninstall then
  begin
    Daten := ExpandConstant('{localappdata}\Ablago');
    if not DirExists(Daten) then
      Exit;
    if UninstallSilent then
      Loeschen := HatParameter('/DATENLOESCHEN')
    else
      Loeschen := MsgBox(FmtMessage(CustomMessage('DatenFrage'), [Daten]), mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES;
    if Loeschen then
      DelTree(Daten, True, True, True);
  end;
end;
