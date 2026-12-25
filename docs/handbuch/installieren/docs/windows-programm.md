# Windows ohne Docker

!!! info "Geprüft: automatisch bei jeder Änderung"
    Den Installer prüfen die Rechner von GitHub auf **Windows** (windows-latest): still installieren, Ablago starten und anmelden, Update von der Vorversion samt neuer PostgreSQL-Version, Rückfall, wenn ein Update nicht startet, Deinstallation mit und ohne Daten. Von einem bestimmten PC gibt es noch keine Meldung, siehe [Geprüfte Plattformen](plattformen.md).

Auf einem PC mit **Windows 10 (ab 1809) oder Windows 11** installierst du Ablago wie jedes andere Programm – ohne Docker, ohne Adminrechte und nur für deinen Windows-Benutzer. Ablago läuft dann im Hintergrund, zeigt ein Symbol in der Taskleiste und öffnet sich im Browser. Die Datenbank (PostgreSQL) bringt es mit.

**Du brauchst:** einen PC mit Intel/AMD (64 Bit), 4 GB Arbeitsspeicher, etwa 1 GB für Ablago, dazu Platz für deine Dokumente und Sicherungen.

!!! tip "Nur für dich oder für alle?"
    Diese Seite beschreibt Ablago auf einem PC, an dem du selbst arbeitest. Soll Ablago rund um die Uhr für mehrere Geräte im Heimnetz laufen, ist [Windows-Server ohne Docker](windows-server.md) (dasselbe Setup, Ablago läuft als Dienst mit HTTPS) oder ein [Server mit Docker](windows.md) der bessere Weg.

## 1. Installer laden

Lade `Ablago-Setup-<Version>.exe` aus dem [neuesten Release](https://github.com/motom001/dms/releases/latest) und starte ihn. Das Setup fragt zuerst, wie du Ablago nutzen möchtest: Wähle **Nur für mich an diesem PC**. Danach geht es nur noch darum, ob Ablago bei der Anmeldung starten soll und ob du eine Verknüpfung auf dem Desktop möchtest.

!!! note "Warnung von Windows (SmartScreen)"
    Solange der Installer noch nicht signiert ist, zeigt Windows „Der Computer wurde durch Windows geschützt“. Unter **Weitere Informationen → Trotzdem ausführen** geht es weiter. Wer sichergehen will, vergleicht vorher die Prüfsumme mit der Datei `Ablago-Setup-<Version>.exe.sha256` aus demselben Release: in PowerShell `Get-FileHash .\Ablago-Setup-<Version>.exe`.

## 2. Ablago öffnen

Nach der Installation öffnet sich gleich der Browser. Eine Seite zeigt, was Ablago gerade tut; beim ersten Start dauert das einige Minuten. Danach geht es dort von selbst weiter: Du bist angemeldet, ein Passwort brauchst du nicht, und der Einrichtungsassistent führt dich in acht Schritten durch Sprache, Name der Ablage, Nutzung und Pakete.

Später öffnest du Ablago über das **Startmenü**, das Symbol auf dem Desktop oder mit einem Doppelklick auf das **Symbol in der Taskleiste**. Läuft es noch nicht, siehst du auch dann zuerst, wie weit der Start ist. Startet Ablago bei der Anmeldung an Windows, bleibt der Browser zu, bis du es öffnest. Rechtsklick auf das Symbol zeigt **Ablago öffnen**, **Sicherung jetzt** und **Beenden**.

Wer Ablago von diesem PC aus erreicht, steht unter **Werkbank › Betrieb › Zugriff**: Vorgabe ist *nur mein Windows-Benutzer*. Für andere Benutzer dieses PCs oder für Handy und Tablet im Heimnetz setzt du dort eine andere Stufe; dafür braucht dein Konto ein Passwort. Fragt die Windows-Firewall, erlaube Ablago für *private Netzwerke*. Mit *Offen im Netzwerk* verbindest du auch die [iPhone-App](https://github.com/motom001/dms-clients/blob/main/ios/README.md): Der QR-Code unter **Mein Konto › Meine Geräte** enthält dann die Adresse des PCs im Heimnetz. Der PC muss dafür laufen.

## Updates

Ablago sucht beim Start und danach täglich nach einer neuen stabilen Version, lädt sie und installiert sie still im Hintergrund – Ablago läuft dabei weiter. Das Symbol meldet „Update bereit“; die neue Version gilt ab dem nächsten Start (Rechtsklick › **Neu starten mit Version …** oder beim nächsten Anmelden).

- Vor dem ersten Start einer neuen Version sichert Ablago die Datenbank (unter `%LOCALAPPDATA%\Ablago\updates`, die letzten drei bleiben).
- Bringt die neue Version eine neue Hauptversion von PostgreSQL mit, übernimmt Ablago die Datenbank selbst (`pg_upgrade`); der Stand davor bleibt bis zum nächsten Update liegen.
- Startet die neue Version nicht, geht Ablago von selbst auf die vorige zurück, mit der Datenbank auf dem Stand vor dem Update, und bietet diese Version nicht noch einmal an.

## Wo deine Daten liegen

| Was | Ordner |
|---|---|
| Programm | `%LOCALAPPDATA%\Programs\Ablago` |
| Dokumente, Datenbank, Sicherungen, Protokolle | `%LOCALAPPDATA%\Ablago` |

Der Datenordner ist nur für deinen Windows-Benutzer lesbar. Kopiere die Sicherungen (Ordner `ablago\sicherung` darin) regelmäßig an einen anderen Ort, z. B. auf eine USB-Platte oder in OneDrive – sie sind verschlüsselt. Ist die Festplatte nicht mit **BitLocker** verschlüsselt, weist Ablago einmal darauf hin.

## Deinstallieren

Unter **Einstellungen › Apps › Installierte Apps › Ablago › Deinstallieren**. Ablago fragt, ob auch deine Dokumente und Daten gelöscht werden sollen – Vorgabe ist *Nein*, dann kannst du Ablago später neu installieren und alles ist wieder da.
