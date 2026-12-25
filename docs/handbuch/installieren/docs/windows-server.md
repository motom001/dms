# Windows-Server ohne Docker

!!! info "Geprüft: automatisch bei jeder Änderung"
    Den Installer prüfen die Rechner von GitHub auf **Windows Server** (windows-latest): still installieren, Dienst unter eigenem Konto, HTTPS und Firewall-Regel, Einrichtung und Anmelden im Browser über HTTPS, Update von der Vorversion samt neuer PostgreSQL-Version, Neustart des Dienstes, eigene Datenbank, Deinstallation mit und ohne Daten. Von einem bestimmten Server gibt es noch keine Meldung, siehe [Geprüfte Plattformen](plattformen.md).

Auf einem Rechner mit **Windows Server 2019, 2022 oder 2025** (oder Windows 10/11, das rund um die Uhr läuft) installierst du Ablago als **Windows-Dienst**: Es startet mit Windows, auch wenn niemand angemeldet ist, und ist im Netz über **HTTPS** erreichbar. Alle im Haushalt oder Büro melden sich mit ihrem eigenen Konto an. Die Datenbank (PostgreSQL) bringt Ablago mit – oder du nimmst eine eigene.

**Du brauchst:** einen Rechner mit Intel/AMD (64 Bit), 4 GB Arbeitsspeicher, etwa 1 GB für Ablago, Platz für Dokumente und Sicherungen, und Adminrechte für die Installation.

!!! tip "Nur für dich am eigenen PC?"
    Dafür ist [Windows ohne Docker](windows-programm.md) gedacht, mit demselben Setup: ohne Adminrechte, mit Symbol in der Taskleiste und ohne Passwort.

## 1. Installer laden und starten

Lade `Ablago-Setup-<Version>.exe` aus dem [neuesten Release](https://github.com/motom001/dms/releases/latest) und starte ihn. Das Setup fragt zuerst, wie du Ablago nutzen möchtest: Wähle **Als Server für mehrere im Netz**; Windows fragt dann nach Adminrechten. Danach geht es um zwei Dinge:

- **HTTPS-Port** – Vorgabe `8443`.
- **Eigene Datenbank** – leer lassen, dann bringt Ablago sein PostgreSQL mit. Sonst eine Verbindung wie `postgres://benutzer:passwort@rechner:5432/ablago`; die Datenbank muss es schon geben (leer genügt).

Der Installer legt den Dienst **Ablago** an (Konto `NT SERVICE\Ablago`, ohne Adminrechte, Start automatisch), erzeugt ein Zertifikat für HTTPS und öffnet den Port in der Windows-Firewall für Domänen- und private Netze.

!!! note "Warnung von Windows (SmartScreen)"
    Solange der Installer noch nicht signiert ist, zeigt Windows „Der Computer wurde durch Windows geschützt“. Unter **Weitere Informationen → Trotzdem ausführen** geht es weiter. Die Prüfsumme steht in `Ablago-Setup-<Version>.exe.sha256` im selben Release (`Get-FileHash`).

Ohne Fenster, etwa für eine Verteilung: `Ablago-Setup-<Version>.exe /ALLUSERS /VERYSILENT /PORT=8443 /DATENBANK=postgres://…`. `/ALLUSERS` steht für den Server; `/CURRENTUSER` richtet Ablago nur für den angemeldeten Benutzer ein.

## 2. Einrichten

Öffne `https://<Name des Servers>:8443` im Browser – am Server selbst über **Startmenü › Ablago**. Der Einrichtungsassistent legt deine Ablage und dein Konto an; die Datenbank ist schon angebunden. Kommt der Aufruf nicht aus dem lokalen Netz, fragt er nach dem **Einrichtungscode** – er steht am Server in `C:\ProgramData\Ablago\ablago\geheim\EINRICHTUNGSCODE` (nur für Administratoren lesbar).

## Zertifikat auf den anderen Geräten

Das Zertifikat stellt eine eigene kleine Zertifizierungsstelle dieses Servers aus, darum warnt der Browser beim ersten Aufruf. Damit die Warnung verschwindet, machst du es auf jedem Gerät einmal vertrauenswürdig:

- Die Datei (das Zertifikat der Stelle) liegt am Server unter `C:\ProgramData\Ablago\tls\ablago.cer`.
- **Windows:** Doppelklick › **Zertifikat installieren** › *Lokaler Computer* › *Alle Zertifikate in folgendem Speicher speichern* › **Vertrauenswürdige Stammzertifizierungsstellen**. In einer Domäne geht das auch per Gruppenrichtlinie.
- **macOS:** Doppelklick öffnet die Schlüsselbundverwaltung; dort beim Zertifikat **Immer vertrauen** wählen.
- **iPhone, iPad, Android:** die Datei aufs Gerät schicken, als Profil bzw. CA-Zertifikat installieren und (iOS) unter *Allgemein › Info › Zertifikatsvertrauenseinstellungen* einschalten.

Das Serverzertifikat gilt gut zwei Jahre. Zum Erneuern löschst du `ablago.pfx` und führst das Setup erneut aus; die Geräte vertrauen weiter, weil die Stelle bleibt.

Ein eigenes Zertifikat (etwa von deiner Firmen-CA) legst du als `ablago.pfx` mit dem Passwort in `passwort.txt` in denselben Ordner und startest den Dienst neu.

## Updates

Ein Update ist der Installer der neuen Version. Wähle wieder **Als Server für mehrere im Netz** (ohne Fenster: `/ALLUSERS /VERYSILENT`). Er stoppt den Dienst, legt die neue Version neben die alte und startet den Dienst wieder; deine Einstellungen bleiben. Vor dem ersten Start der neuen Version sichert Ablago die mitgelieferte Datenbank (unter `C:\ProgramData\Ablago\updates`) und übernimmt sie bei einer neuen PostgreSQL-Hauptversion selbst (`pg_upgrade`). Startet die neue Version nicht, läuft der Dienst mit der vorigen weiter und meldet das in der Ereignisanzeige.

Eine eigene Datenbank sicherst und aktualisierst du selbst; Ablago legt wie immer seine verschlüsselten Sicherungen nach Zeitplan an.

!!! note "Bisher Ablago-Server-Setup?"
    Früher gab es für den Server eine eigene Datei. Das gemeinsame Setup aktualisiert diese Installation; Daten und Einstellungen bleiben. Eigene Skripte brauchen den neuen Dateinamen und `/ALLUSERS`.

## Betrieb

| Was | Wo |
|---|---|
| Programm | `C:\Program Files\Ablago Server` |
| Dokumente, Datenbank, Sicherungen, Protokolle | `C:\ProgramData\Ablago` (nur Dienst und Administratoren) |
| Einstellungen (Port, Datenbank) | `C:\ProgramData\Ablago\server.json` – geändert gelten sie nach einem Neustart des Dienstes |
| Protokoll des Dienstes | `C:\ProgramData\Ablago\protokolle\dienst.log` |

Den Dienst startest und stoppst du unter **Dienste** (`services.msc`) oder in PowerShell mit `Restart-Service Ablago`. Beim Stoppen enden Ablago und PostgreSQL geordnet. Stürzt er ab, startet Windows ihn nach einer Minute neu.

## Deinstallieren

Unter **Einstellungen › Apps › Installierte Apps › Ablago Server › Deinstallieren**: Dienst, Firewall-Regel und Programm gehen. Ablago fragt, ob auch die Daten gelöscht werden sollen – Vorgabe ist *Nein*. Still: `unins000.exe /VERYSILENT` im Programmordner, mit `/DATENLOESCHEN` auch die Daten.
