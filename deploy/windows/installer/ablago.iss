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
;
; Ein Setup für beide Wege (#2483): Als Erstes fragt es, ob Ablago nur für mich an diesem PC (oben) oder als Server im
; Netz laufen soll. Dahinter steht die Wahl des Installationsmodus von Inno Setup (PrivilegesRequiredOverridesAllowed,
; eigene Texte unter [Messages]): Der Server ist der Administrator-Modus (IstServer), erst dafür fragt Windows nach
; Adminrechten. Mit /SUPPRESSMSGBOXES gilt ohne Frage der PC – darauf verlässt sich der Updater jeder bestehenden
; Installation (server/src/pc/update.ts) –, mit /ALLUSERS der Server, mit /CURRENTUSER der PC.
;
; Als Server (#1962): nach C:\Program Files\Ablago Server, Windows-Dienst „Ablago“ (AblagoDienst.exe, virtuelles Konto
; NT SERVICE\Ablago) statt Taskleiste, normale Konten, HTTPS auf Port 8443 mit selbst signiertem Zertifikat,
; Firewall-Regel (Domäne und privat), Datenbank mitgeliefert oder eigene PostgreSQL-Verbindung. Daten unter
; C:\ProgramData\Ablago. Still: /ALLUSERS /PORT=8443 /DATENBANK=postgres://… (leer: mitgeliefert). Ein Update ist
; dasselbe Setup einer neueren Version: Es stoppt den Dienst, legt die Fassung daneben und startet ihn wieder.
;
; Bis v0.356 gab es dafür zwei Dateien (Ablago-Setup und Ablago-Server-Setup). Ihre Kennungen (AppId) gelten weiter,
; damit das gemeinsame Setup beide aktualisiert, statt sie doppelt einzurichten.

#ifndef Version
  #error Version fehlt (/DVersion=...)
#endif
#ifndef Nummer
  #define Nummer Version
#endif
#ifndef Stufe
  #error Stufe fehlt (/DStufe=<Ordner der Fassung>)
#endif
#define KennungPc "{6F1B4C2A-0D3E-4E7B-9A51-7C2E5B8D1A40}"
#define KennungServer "{9D2E7A61-3B4C-4F8E-A1D5-2C6B8E4F7A93}"

[Setup]
AppId={code:Kennung}
AppName=Ablago
AppVerName=Ablago {#Version}
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
; Beides verlangt Inno Setup, sobald AppId erst zur Laufzeit feststeht.
UsePreviousPrivileges=no
UsePreviousLanguage=no
DefaultDirName={code:ProgrammOrdner}
OutputBaseFilename=Ablago-Setup-{#Version}
UninstallDisplayName={code:AnzeigeName}
UninstallDisplayIcon={app}\ablago.ico
AppVersion={#Version}
AppPublisher=Ablago
AppPublisherURL=https://ablago.app
AppSupportURL=https://github.com/motom001/dms/issues
VersionInfoVersion={#Nummer}
VersionInfoProductName=Ablago
VersionInfoDescription=Ablago – Installer
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=yes
UsePreviousTasks=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
SetupIconFile={#Stufe}\ablago.ico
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

; Die Wahl zwischen PC und Server: die Texte von Inno Setup zum Installationsmodus, auf Ablago zugeschnitten. Nach dem
; ersten %n steht die Erklärung unter dem Knopf.
[Messages]
de.PrivilegesRequiredOverrideTitle=Ablago einrichten
en.PrivilegesRequiredOverrideTitle=Set up Ablago
de.PrivilegesRequiredOverrideInstruction=Wie möchtest du Ablago nutzen?
en.PrivilegesRequiredOverrideInstruction=How do you want to use Ablago?
de.PrivilegesRequiredOverrideText2=Das Programm ist dasselbe, nur die Einrichtung ist anders. Für ein Update wähle dasselbe wie beim ersten Mal.
en.PrivilegesRequiredOverrideText2=It is the same program, only the setup differs. For an update choose the same as the first time.
de.PrivilegesRequiredOverrideCurrentUserRecommended=Nur für &mich an diesem PC%nMit Symbol in der Taskleiste, ohne Passwort, aktualisiert sich selbst. Adminrechte brauchst du nicht.
en.PrivilegesRequiredOverrideCurrentUserRecommended=Just for &me on this PC%nWith an icon in the taskbar, without a password, updates itself. No admin rights needed.
de.PrivilegesRequiredOverrideAllUsers=Als &Server für mehrere im Netz%nStartet mit Windows. Andere Geräte erreichen Ablago im Browser, alle melden sich mit eigenem Konto an. Braucht Adminrechte.
en.PrivilegesRequiredOverrideAllUsers=As a &server for several people on the network%nStarts with Windows. Other devices reach Ablago in the browser, everyone signs in with their own account. Needs admin rights.

[CustomMessages]
de.Autostart=Ablago bei der Anmeldung starten (im Hintergrund, Symbol in der Taskleiste)
en.Autostart=Start Ablago when I sign in (in the background, icon in the taskbar)
de.Desktop=Verknüpfung auf dem Desktop
en.Desktop=Shortcut on the desktop
de.Starten=Ablago jetzt starten
en.Starten=Start Ablago now
de.Oeffnen=Ablago im Browser öffnen
en.Oeffnen=Open Ablago in the browser
de.DatenFrage=Sollen auch die Dokumente und alle Daten von Ablago gelöscht werden?%n%n%1%n%nWähle „Nein“, um sie zu behalten – zum Beispiel für eine spätere Neuinstallation.
en.DatenFrage=Do you also want to delete the documents and all Ablago data?%n%n%1%n%nChoose "No" to keep them, for example to reinstall later.
de.ServerDa=Auf diesem Rechner ist Ablago schon als Server eingerichtet.%n%nFür ein Update des Servers starte das Setup noch einmal und wähle „Als Server für mehrere im Netz“.%n%nMöchtest du Ablago stattdessen zusätzlich nur für dich einrichten, mit eigenen, leeren Daten?
en.ServerDa=Ablago is already set up as a server on this computer.%n%nTo update the server, start the setup again and choose "As a server for several people on the network".%n%nDo you want to set up Ablago just for yourself in addition, with its own empty data?
de.ServerTitel=Ablago als Server
en.ServerTitel=Ablago as a server
de.ServerText=Ablago läuft als Windows-Dienst und ist im Netz über HTTPS erreichbar.
en.ServerText=Ablago runs as a Windows service and is reachable on the network via HTTPS.
de.ServerHinweis=Lässt du die Datenbank leer, bringt Ablago sein eigenes PostgreSQL mit. Sonst eine Verbindung wie postgres://benutzer:passwort@rechner:5432/ablago – die Datenbank muss es schon geben.
en.ServerHinweis=Leave the database empty to use the PostgreSQL that comes with Ablago. Otherwise a connection like postgres://user:password@host:5432/ablago – the database must already exist.
de.ServerPort=HTTPS-Port:
en.ServerPort=HTTPS port:
de.ServerDatenbank=Eigene Datenbank (leer: mitgeliefert):
en.ServerDatenbank=Own database (empty: included):
de.ServerPortFalsch=Bitte einen Port zwischen 1 und 65535 angeben.
en.ServerPortFalsch=Please enter a port between 1 and 65535.
de.ServerDatenbankFalsch=Die Datenbank muss mit postgres:// oder postgresql:// beginnen.
en.ServerDatenbankFalsch=The database must start with postgres:// or postgresql://.

[Tasks]
Name: "autostart"; Description: "{cm:Autostart}"; Check: not IstServer
Name: "desktop"; Description: "{cm:Desktop}"; Flags: unchecked; Check: not IstServer

[Files]
; Im Installationsordner liegt, was die Fassung wählt: der Dienst (Server) oder das Startprogramm (PC).
Source: "{#Stufe}\AblagoDienst.exe"; DestDir: "{app}"; Flags: ignoreversion; Check: IstServer
Source: "{#Stufe}\Ablago.exe"; DestDir: "{app}"; Flags: ignoreversion; Check: not IstServer
Source: "{#Stufe}\ablago.ico"; DestDir: "{app}"; Flags: ignoreversion
; Die Fassung selbst. Läuft genau diese schon (Neuinstallation derselben Version), bleibt sie, wie sie ist.
Source: "{#Stufe}\*"; DestDir: "{app}\fassungen\{#Version}"; Flags: ignoreversion recursesubdirs createallsubdirs; Check: not FassungLaeuft

[INI]
Filename: "{app}\Ablago.url"; Section: "InternetShortcut"; Key: "URL"; String: "https://localhost:{code:HttpsPort}/"; Check: IstServer

[Icons]
Name: "{commonprograms}\Ablago"; Filename: "{app}\Ablago.url"; IconFilename: "{app}\ablago.ico"; Check: IstServer
Name: "{userprograms}\Ablago"; Filename: "{app}\Ablago.exe"; IconFilename: "{app}\ablago.ico"; Check: not IstServer
Name: "{userdesktop}\Ablago"; Filename: "{app}\Ablago.exe"; IconFilename: "{app}\ablago.ico"; Tasks: desktop; Check: not IstServer

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "Ablago"; ValueData: """{app}\Ablago.exe"" --hintergrund"; Flags: uninsdeletevalue; Tasks: autostart; Check: not IstServer

[Run]
Filename: "{app}\Ablago.url"; Description: "{cm:Oeffnen}"; Flags: postinstall nowait skipifsilent shellexec; Check: IstServer
Filename: "{app}\Ablago.exe"; Description: "{cm:Starten}"; Flags: postinstall nowait skipifsilent; Check: not IstServer

[UninstallRun]
; Server: Dienst geordnet stoppen (Ablago und PostgreSQL enden), austragen, Firewall-Regel weg.
Filename: "{sys}\net.exe"; Parameters: "stop Ablago"; Flags: runhidden waituntilterminated; RunOnceId: "AblagoStoppen"; Check: IstServer
Filename: "{sys}\sc.exe"; Parameters: "delete Ablago"; Flags: runhidden waituntilterminated; RunOnceId: "AblagoAustragen"; Check: IstServer
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall delete rule name=Ablago"; Flags: runhidden waituntilterminated; RunOnceId: "AblagoFirewall"; Check: IstServer
; PC: Ablago und sein PostgreSQL geordnet beenden, bevor die Dateien gehen.
Filename: "{app}\Ablago.exe"; Parameters: "--beenden"; Flags: runhidden waituntilterminated; RunOnceId: "AblagoBeenden"; Check: not IstServer

[UninstallDelete]
Type: filesandordirs; Name: "{app}\fassungen"
Type: files; Name: "{app}\fassungen.ini"
Type: files; Name: "{app}\Ablago.url"
Type: dirifempty; Name: "{app}"

[Code]
var
  ServerSeite: TInputQueryWizardPage;

// Server oder PC? Gilt im Setup wie in der Deinstallation (sie läuft im selben Modus wie die Installation).
function IstServer: Boolean;
begin
  Result := IsAdminInstallMode;
end;

function Kennung(Param: String): String;
begin
  if IstServer then
    Result := '{#KennungServer}'
  else
    Result := '{#KennungPc}';
end;

function AnzeigeName(Param: String): String;
begin
  if IstServer then
    Result := 'Ablago Server'
  else
    Result := 'Ablago';
end;

function ProgrammOrdner(Param: String): String;
begin
  if IstServer then
    Result := ExpandConstant('{commonpf}\Ablago Server')
  else
    Result := ExpandConstant('{userpf}\Ablago');
end;

function DatenOrdner: String;
begin
  if IstServer then
    Result := ExpandConstant('{commonappdata}\Ablago')
  else
    Result := ExpandConstant('{localappdata}\Ablago');
end;

function Lauf(Datei, Parameter: String): Integer;
begin
  if not Exec(Datei, Parameter, '', SW_HIDE, ewWaitUntilTerminated, Result) then
    Result := -1;
  Log(Format('%s %s -> %d', [Datei, Parameter, Result]));
end;

function DienstDa: Boolean;
begin
  // sc.exe statt PowerShell: aus PowerShell 7 gestartet, erbt Windows PowerShell falsche Modulpfade.
  Result := Lauf(ExpandConstant('{sys}\sc.exe'), 'query Ablago') = 0;
end;

// Wert aus server.json (schlicht: Zahl oder Text ohne Anführungszeichen; null und Fehlendes ergeben '').
function JsonWert(Inhalt, Schluessel: String): String;
var
  I: Integer;
begin
  Result := '';
  I := Pos('"' + Schluessel + '"', Inhalt);
  if I = 0 then
    Exit;
  Inhalt := Copy(Inhalt, I + Length(Schluessel) + 2, MaxInt);
  I := Pos(':', Inhalt);
  if I = 0 then
    Exit;
  Inhalt := Trim(Copy(Inhalt, I + 1, MaxInt));
  if Copy(Inhalt, 1, 1) = '"' then
  begin
    Inhalt := Copy(Inhalt, 2, MaxInt);
    I := Pos('"', Inhalt);
    if I > 0 then
      Result := Copy(Inhalt, 1, I - 1);
  end
  else
  begin
    I := 1;
    while (I <= Length(Inhalt)) and (Inhalt[I] >= '0') and (Inhalt[I] <= '9') do
      I := I + 1;
    Result := Copy(Inhalt, 1, I - 1);
  end;
end;

// Wer den Server aktualisieren will und den PC wählt, bekäme ein zweites, leeres Ablago: vorher nachfragen.
function InitializeSetup: Boolean;
var
  Schluessel: String;
begin
  Schluessel := 'Software\Microsoft\Windows\CurrentVersion\Uninstall\';
  Result := True;
  if (not IstServer) and (not WizardSilent) and RegKeyExists(HKLM64, Schluessel + '{#KennungServer}_is1') and
    (not RegKeyExists(HKCU, Schluessel + '{#KennungPc}_is1')) then
    Result := MsgBox(CustomMessage('ServerDa'), mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES;
end;

function ShouldSkipPage(PageID: Integer): Boolean;
begin
  Result := (PageID = ServerSeite.ID) and not IstServer;
end;

procedure InitializeWizard;
var
  Inhalt: AnsiString;
  Port, Datenbank: String;
begin
  ServerSeite := CreateInputQueryPage(wpWelcome, CustomMessage('ServerTitel'), CustomMessage('ServerText'), CustomMessage('ServerHinweis'));
  ServerSeite.Add(CustomMessage('ServerPort'), False);
  ServerSeite.Add(CustomMessage('ServerDatenbank'), False);
  // Update: die bisherigen Einstellungen vorschlagen (und still beibehalten), sonst die Vorgaben.
  Port := '8443';
  Datenbank := '';
  if LoadStringFromFile(DatenOrdner + '\server.json', Inhalt) then
  begin
    if JsonWert(Inhalt, 'port') <> '' then
      Port := JsonWert(Inhalt, 'port');
    Datenbank := JsonWert(Inhalt, 'datenbank');
  end;
  ServerSeite.Values[0] := ExpandConstant('{param:PORT|' + Port + '}');
  ServerSeite.Values[1] := ExpandConstant('{param:DATENBANK|' + Datenbank + '}');
end;

function NextButtonClick(CurPageID: Integer): Boolean;
var
  P: Integer;
  D: String;
begin
  Result := True;
  if CurPageID = ServerSeite.ID then
  begin
    P := StrToIntDef(Trim(ServerSeite.Values[0]), 0);
    D := Lowercase(Trim(ServerSeite.Values[1]));
    if (P < 1) or (P > 65535) then
    begin
      MsgBox(CustomMessage('ServerPortFalsch'), mbError, MB_OK);
      Result := False;
    end
    else if (D <> '') and (Pos('postgres://', D) <> 1) and (Pos('postgresql://', D) <> 1) then
    begin
      MsgBox(CustomMessage('ServerDatenbankFalsch'), mbError, MB_OK);
      Result := False;
    end;
  end;
end;

function HttpsPort(Param: String): String;
begin
  Result := IntToStr(StrToIntDef(Trim(ServerSeite.Values[0]), 8443));
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  // Update: Dienst geordnet stoppen, damit AblagoDienst.exe frei ist; die neue Fassung gilt beim Start.
  if IstServer and DienstDa then
    // net stop wartet, bis der Dienst (Ablago und PostgreSQL) beendet ist.
    Lauf(ExpandConstant('{sys}\net.exe'), 'stop Ablago');
end;

function JsonText(S: String): String;
begin
  Result := S;
  StringChangeEx(Result, '\', '\\', True);
  StringChangeEx(Result, '"', '\"', True);
end;

procedure RichteDienstEin;
var
  App, Daten, Json: String;
  Neu: Boolean;
begin
  App := ExpandConstant('{app}');
  Daten := DatenOrdner;
  if not DienstDa then
  begin
    Lauf(ExpandConstant('{sys}\sc.exe'), 'create Ablago binPath= "\"' + App + '\AblagoDienst.exe\"" start= delayed-auto obj= "NT SERVICE\Ablago" DisplayName= "Ablago"');
    Lauf(ExpandConstant('{sys}\sc.exe'), 'description Ablago "Ablago - Dokumente und Post im Netz (HTTPS)"');
  end
  else
    Lauf(ExpandConstant('{sys}\sc.exe'), 'config Ablago binPath= "\"' + App + '\AblagoDienst.exe\""');
  Lauf(ExpandConstant('{sys}\sc.exe'), 'failure Ablago reset= 86400 actions= restart/60000/restart/60000/restart/60000');
  // Der Dienst schaltet Fassungen um (fassungen.ini) und räumt alte auf: Ändern im Installationsordner (vererbt).
  Lauf(ExpandConstant('{sys}\icacls.exe'), '"' + App + '" /grant "NT SERVICE\Ablago:(OI)(CI)M" /Q');
  // Datenordner nur für den Dienst, SYSTEM und Administratoren – einmal beim Anlegen, alles darin erbt es. Bei einem
  // Update bleibt er unberührt (die Dateien darin gehören dem Dienst, PostgreSQL setzt eigene Rechte).
  Neu := not DirExists(Daten);
  ForceDirectories(Daten);
  if Neu then
    Lauf(ExpandConstant('{sys}\icacls.exe'), '"' + Daten + '" /inheritance:r /grant:r "*S-1-5-18:(OI)(CI)F" "*S-1-5-32-544:(OI)(CI)F" "NT SERVICE\Ablago:(OI)(CI)F" /Q');
  // Einstellungen: bei der ersten Installation, im Assistenten oder mit /PORT bzw. /DATENBANK – sonst bleiben sie.
  if (not FileExists(Daten + '\server.json')) or (not WizardSilent) or (ExpandConstant('{param:PORT|}') <> '') or (ExpandConstant('{param:DATENBANK|}') <> '') then
  begin
    Json := '{ "port": ' + HttpsPort('') + ', "datenbank": ';
    if Trim(ServerSeite.Values[1]) = '' then
      Json := Json + 'null }'
    else
      Json := Json + '"' + JsonText(Trim(ServerSeite.Values[1])) + '" }';
    SaveStringToFile(Daten + '\server.json', Json, False);
  end;
  Lauf(ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'), '-NoProfile -ExecutionPolicy Bypass -File "' + App + '\fassungen\{#Version}\tls-zertifikat.ps1" -Ordner "' + Daten + '\tls"');
  Lauf(ExpandConstant('{sys}\netsh.exe'), 'advfirewall firewall delete rule name=Ablago');
  Lauf(ExpandConstant('{sys}\netsh.exe'), 'advfirewall firewall add rule name=Ablago dir=in action=allow protocol=TCP localport=' + HttpsPort('') + ' profile=domain,private');
  Lauf(ExpandConstant('{sys}\sc.exe'), 'start Ablago');
end;

function FassungLaeuft: Boolean;
begin
  // Server: Der Dienst ist vor dem Kopieren gestoppt (PrepareToInstall).
  Result := (not IstServer) and DirExists(ExpandConstant('{app}\fassungen\{#Version}')) and CheckForMutexes('Local\Ablago-Starter') and
    (GetIniString('Ablago', 'aktuell', '', ExpandConstant('{app}\fassungen.ini')) = '{#Version}');
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Ini: String;
begin
  if CurStep = ssPostInstall then
  begin
    Ini := ExpandConstant('{app}\fassungen.ini');
    // Neu installiert: gilt ab dem nächsten Start (Startprogramm bzw. Dienst schaltet um).
    if GetIniString('Ablago', 'aktuell', '', Ini) <> '{#Version}' then
      SetIniString('Ablago', 'naechste', '{#Version}', Ini)
    else
      SetIniString('Ablago', 'naechste', '', Ini);
    // Ausdrücklich (neu) installiert: ein früherer Fehlschlag dieser Version zählt nicht mehr.
    if GetIniString('Ablago', 'fehlgeschlagen', '', Ini) = '{#Version}' then
      SetIniString('Ablago', 'fehlgeschlagen', '', Ini);
    if IstServer then
      RichteDienstEin;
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
    Daten := DatenOrdner;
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
