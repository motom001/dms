# Postfächer

Ablago kann ein oder mehrere **E-Mail-Postfächer per IMAP abholen** und **jede Mail als neue [Post](https://help.ablago.app/benutzer/aktuell/post/)** übernehmen. Rechnungen, Bescheide und Scans („Scan to E-Mail“), die per Mail kommen, landen so ohne Herunterladen und Hochladen in Ablago.

--8<-- "ausgeblendet-organisation.md"

!!! tip "Ein eigenes Postfach"
    Nimm ein **eigenes Postfach** (z. B. `dms@…`) oder eine Weiterleitung. Geht das nicht, lass Ablago im Hauptpostfach nur aus einem Ordner oder nur von bestimmten Absendern holen, siehe [Mit Hilfe](#mit-hilfe).

## Postfach einrichten { #postfach-einrichten }

Wähle **Werkbank → Postfächer → + Postfach**. Ablago fragt zuerst, ob du die technischen Daten kennst. **Hilf mir dabei** ist vorausgewählt, **Ja, ich trage sie ein** zeigt [alle Felder](#alle-felder).

### Mit Hilfe { #mit-hilfe }

1. **E-Mail-Adresse eintragen.** Für GMX, WEB.DE, T-Online, Gmail, iCloud, Posteo und mailbox.org kennt Ablago den Server. Bei anderen Adressen fragt es, ob es nachsehen darf, und legt dir den gefundenen Server zum Prüfen vor. Es gelten dieselben Regeln wie [beim Versand](e-mail-versand.md#server-und-port-finden): Hinaus geht nur deine Domain, nie Adresse oder Passwort. Neben dem Fund steht, ob der Server antwortet und E-Mails abholen lässt.
2. **Passwort eintragen.** Versendet Ablago schon mit derselben E-Mail-Adresse, entfällt das: **Passwort vom Versand nehmen** ist dann angehakt, und Ablago speichert das Passwort auch beim Postfach. Das geht nur verschlüsselt und nur beim selben Anbieter; änderst du das Passwort später, trag es an beiden Stellen neu ein. Sonst nennt Ablago die Schritte deines Anbieters zum richtigen Passwort, mit Link zu dessen Hilfe. Die Übersicht steht unter [App-Passwörter](#app-passworter).
3. **Welche E-Mails darf ich holen?**

    | Auswahl | Was Ablago holt | Was danach geschieht |
    | --- | --- | --- |
    | **Nur aus dem Ordner „Ablago“** (vorausgewählt) | was du im Postfach in diesen Ordner legst; fehlt der Ordner, legt Ablago ihn beim Speichern an | nur als gelesen markiert |
    | **Nur von bestimmten Absendern** | E-Mails dieser Adressen oder Domains aus dem Posteingang, ab heute; auf Wunsch auch ältere | nur als gelesen markiert |
    | **Alles, das Postfach ist nur für Ablago da** | jede E-Mail im Posteingang | in den Ordner „Ablago“ verschoben |

4. **Zeigen, was ich holen würde** meldet sich an und nennt Anzahl und die neuesten E-Mails. In deinem Postfach ändert sich dabei nichts.
5. **Postfach anlegen** speichert. Danach siehst du alle Felder und kannst jedes ändern.

![Neues Postfach mit Hilfe: Passwort und Auswahl der E-Mails](bilder/werkbank-postfach-hilfe.png)

Bei **Outlook.com und Microsoft 365** reicht ein Passwort nicht, dort braucht Ablago eine [eigene App-Registrierung](#anmeldung-mit-oauth). Einfacher ist eine Weiterleitung an ein Postfach bei einem anderen Anbieter.

▶ Video: [Postfach verbinden](https://cdn.ablago.app/#postfach-verbinden)

### Alle Felder { #alle-felder }

Rechts ist das Postfach wie ein [Mappentyp](mappentypen.md#aufbau-des-editors) gegliedert: oben die **Sprungleiste** mit **Alle aufklappen / Alle zuklappen**, darunter die Bereiche **Grunddaten** (Automatisch abrufen, Name, Für) **→ Verbindung** (Server bis Passwort, mit **Verbindung testen**) **→ Anmeldung per OAuth 2.0** (nur mit OAuth, gleich nach der Wahl in *Verbindung*) **→ Abholen** (Ordner bis Original-Mail) **→ Stand → Fassungen** (beide nach dem Anlegen; [Fassungen](fassungen.md) ohne Passwort). Eingeklappt zeigt jeder Bereich eine Kurzinfo, etwa „Ordner INBOX · alle 5 Minuten“; was du aufklappst, merkt sich dein Gerät je Postfach. **Postfach speichern** unten speichert Grunddaten, Verbindung und Abholen auf einmal; lehnt Ablago eine Angabe ab, ist ihr Bereich rot markiert und aufgeklappt.

![Ein Postfach am Handy: Sprungleiste und Bereiche](bilder/werkbank-postfach-handy.png){ width="320" }

| Angabe | Bedeutung |
| --- | --- |
| Abrufen | Haken an: Ablago ruft das Postfach regelmäßig ab (Standard). Haken aus: Das Postfach bleibt eingerichtet, wird aber nicht abgerufen |
| Name | z. B. „Rechnungen“; steht in der Historie der Post |
| Server, Verschlüsselung, Port | meist SSL/TLS und Port 993; STARTTLS meist Port 143. Ohne Verschlüsselung nur nach ausdrücklicher Bestätigung |
| Anmeldung | **Passwort (oder App-Passwort)** – Standard, wie bei allen älteren Postfächern – oder **OAuth 2.0** mit Anbieter *Microsoft 365 / Outlook.com*, *Gmail / Google Workspace* oder *anderer Anbieter*, siehe [Anmeldung mit OAuth](#anmeldung-mit-oauth) |
| Benutzername, Passwort | das Passwort wird mit dem [Schlüssel](verschluesselung.md) verschlüsselt gespeichert und nie wieder angezeigt; leer lassen behält es. Bei OAuth gibt es kein Passwort; Benutzername ist die Mail-Adresse des Kontos |
| Ordner | Standard `INBOX` |
| Abrufabstand | in Minuten, 1 bis 1440 (ein Tag), Standard 5 |
| Für | optional: diese Person oder [Rolle](aufgaben.md#aufgabe-fuer-eine-rolle) steht an jeder Post und hat sie unter „Zu erledigen“, z. B. das Postfach für Rechnungen an *Buchhaltung* |
| Nur von diesen Absendern | optional: Adressen (`rechnung@stadtwerke.example`) oder Domains (`bank.example`, auch Unterdomains) |
| Erst ab diesem Tag | optional: Ältere Mails bleiben unverändert im Postfach; leer = alle |
| Nach dem Übernehmen | **in einen Ordner verschieben** (Standard `Ablago`, wird angelegt), **nur als gelesen markieren** oder **löschen** |
| Nur Mails mit Anhang | andere bleiben unverändert im Postfach |
| Original-Mail als .eml | Standard ein: die ganze Mail liegt ganz hinten als Dokument mit dem Kennzeichen „Original-E-Mail“ an der Post |

**Verbindung testen** meldet sich an, nennt die Zahl der Mails im Ordner und sagt bei Fehlern, woran es liegt: Anmeldung abgelehnt, Server nicht erreichbar, Zertifikat ungültig. Ein gespeichertes Passwort (oder die OAuth-Anmeldung) geht dabei nur an den gespeicherten Server, Port und die gespeicherte Verschlüsselung: Änderst du eins davon, gib das Passwort neu ein (bzw. speichere und melde dich neu an). **Zeigen, was ich holen würde** (Bereich *Abholen*) nennt Anzahl und die neuesten Mails, die Ablago jetzt holen würde, ohne etwas zu verändern. **Jetzt abrufen** (Bereich *Stand*) holt sofort ab. **Postfach entfernen** (links unten) löscht das Postfach aus Ablago, nach einer Rückfrage; die Mails im Postfach bleiben, wie sie sind.

### Stand { #stand }

Ganz oben unter *Stand* steht in einem Satz, ob der Abruf läuft:

- **Läuft** – „Läuft – zuletzt abgerufen 15.11.26, 10:41, nächster Abruf 15.11.26, 10:56.“ in normaler Schrift.
- **Gestört** – rot: „Gestört seit 09.11.26, 14:02 – 3 Versuche gescheitert: …“ mit dem Grund des letzten Fehlers und dem nächsten Versuch. Daneben führt **Verbindung prüfen** zum Bereich *Verbindung* (bei abgelaufener OAuth-Anmeldung **Zur Anmeldung** zum Bereich *Anmeldung per OAuth 2.0*). Eingeklappt zeigt *Stand* dann „gestört seit …“.
- **Noch nicht abgerufen** oder **Aus**, wenn der Haken *Abrufen* aus ist.

Darunter stehen **Jetzt abrufen** und die zuletzt übernommenen Mails mit Link zur Post. Fehler, nach denen der Abruf wieder geklappt hat, sind nicht rot: Sie stehen zugeklappt unter **Frühere Störungen**, je mit „behoben am …“ (der Zeitpunkt des nächsten erfolgreichen Abrufs; bei Fehlern aus älteren Versionen „seitdem behoben“). Schlägt der Abruf mehrmals hintereinander fehl, wartet Ablago immer länger zwischen den Versuchen (bis 6 Stunden) und schreibt allen, die die Postfächer verwalten, nach dem dritten Fehler eine Mail.

## App-Passwörter

Viele Anbieter lassen Programme wie Ablago nicht mit dem normalen Passwort an das Postfach, sondern verlangen ein eigenes **App-Passwort** – oft erst, wenn die Zwei-Faktor-Anmeldung an ist.

| Anbieter | Server | Hinweis |
| --- | --- | --- |
| Gmail | `imap.gmail.com`, 993 | Google-Konto → Sicherheit → Bestätigung in zwei Schritten einschalten → **App-Passwörter** |
| GMX | `imap.gmx.net`, 993 | in den Einstellungen unter *POP3/IMAP Abruf* den Zugriff erlauben; mit Zwei-Faktor ein App-Passwort |
| WEB.DE | `imap.web.de`, 993 | in den Einstellungen *POP3/IMAP Abruf* erlauben; mit Zwei-Faktor ein App-Passwort |
| T-Online | `secureimap.t-online.de`, 993 | im Kundencenter ein eigenes **E-Mail-Passwort** anlegen (nicht das Login-Passwort) |
| iCloud | `imap.mail.me.com`, 993 | unter account.apple.com ein **app-spezifisches Passwort** erzeugen; Benutzername ist die iCloud-Mail-Adresse |
| Posteo | `posteo.de`, 993 | Passwort des Postfachs; den *zusätzlichen Postfachschutz* ausschalten, er sperrt E-Mail-Programme aus |
| mailbox.org | `imap.mailbox.org`, 993 | Passwort des Postfachs; mit Zwei-Faktor ein App-Passwort |
| IONOS | `imap.ionos.de`, 993 | Passwort der E-Mail-Adresse, nicht das des Kundenkontos |
| Strato | `imap.strato.de`, 993 | Passwort der E-Mail-Adresse, nicht das des Kundenkontos |
| Outlook.com / Hotmail, Microsoft 365 | `outlook.office365.com`, 993 | Microsoft nimmt Benutzername und Passwort für IMAP nicht mehr an – nimm die [Anmeldung mit OAuth](#anmeldung-mit-oauth) |

## Anmeldung mit OAuth

Bei **Microsoft 365, Outlook.com** und auf Wunsch bei **Gmail** meldet sich Ablago mit **OAuth 2.0** an (IMAP mit XOAUTH2): Du meldest dich einmal beim Anbieter an und erlaubst Ablago den Zugriff auf das Postfach. Ablago bekommt dafür Token statt eines Passworts und erneuert sie selbst.

Dafür brauchst du eine **eigene App-Registrierung** beim Anbieter – das Ablago-Projekt betreibt keinen gemeinsamen Dienst. Die App gilt für alle Postfächer dieses Anbieters in deinem Ablago.

### So geht es

1. Unter [E-Mail und Adresse](installation.md#e-mail-und-adresse) die **Adresse von Ablago** eintragen (z. B. `https://dms.example.org`). Daraus entsteht die **Umleitungs-URI** `https://dms.example.org/api/oauth/postfach/rueckruf`; die Werkbank zeigt sie an. Die Anmeldung im Browser braucht eine **https-Adresse** (http nur über `localhost`); ohne sie geht bei Microsoft der **Gerätecode** (siehe unten).
2. Beim Anbieter die App anlegen (Anleitungen unten).
3. **Werkbank → Postfächer → + Postfach**: *Anmeldung* **OAuth 2.0**, *Anbieter* wählen – Server, Port und Verschlüsselung sind vorbelegt (`outlook.office365.com` bzw. `imap.gmail.com`, 993, SSL/TLS). *Benutzername* ist die Mail-Adresse des Postfachs. **Speichern**.
4. Im Bereich *Anmeldung per OAuth 2.0* unter *App beim Anbieter* **Client-ID** und **Client-Geheimnis** eintragen, bei Microsoft den **Mandanten**, **App speichern**. Die App hat ein eigenes Speichern, weil sie für alle Postfächer dieses Anbieters (und den [E-Mail-Versand](e-mail-versand.md)) gilt.
5. **Im Browser anmelden**: Ablago leitet dich zum Anbieter; nach der Anmeldung und Zustimmung kommst du zurück in die Werkbank. Oder **Mit Gerätecode anmelden**: Ablago zeigt einen Code und eine Adresse; dort meldest du dich auf einem beliebigen Gerät an, die Werkbank wartet so lange.
6. **Verbindung testen**.

![Werkbank → Postfächer: Anmeldung mit OAuth 2.0](bilder/werkbank-postfach-oauth.png)

Der *Zustand* zeigt, wann und von wem angemeldet wurde. **Abmelden** löscht die gespeicherten Token (bei Google widerruft Ablago sie zusätzlich beim Anbieter); danach holt Ablago dort nichts mehr ab. Änderst du am Postfach Server, Port oder Verschlüsselung oder an der App den Mandanten bzw. Token-Endpunkt, meldet Ablago die betroffenen Postfächer ebenfalls ab – melde sie danach neu an. OAuth geht nur mit Verschlüsselung (SSL/TLS oder STARTTLS).

!!! note "Sicherheit"
    Token und Client-Geheimnis speichert Ablago nur mit dem [Schlüssel](verschluesselung.md) verschlüsselt. Sie erscheinen nie in der Oberfläche, nicht im [Vollexport](export.md) und nicht im Protokoll; in der [Sicherung](sicherung.md) nur verschlüsselt. Die Anmeldung im Browser ist mit PKCE und einem einmaligen, 10 Minuten gültigen Wert geschützt und gilt nur für die Person und den Browser, die sie begonnen haben.

### Abgelaufene Anmeldung

Ablago erneuert die Anmeldung vor Ablauf selbst. Lehnt der Anbieter das ab – die Anmeldung ist abgelaufen, wurde beim Anbieter entzogen oder das Passwort des Kontos wurde geändert –, dann

- steht am Postfach *abgelaufen oder entzogen* mit dem Grund,
- warnen die **Übersicht** und die Leiste der Werkbank (*Postfächer* mit „!“),
- bekommen alle, die die Postfächer verwalten, **eine** Mail (nicht bei jedem Versuch erneut),
- ruht der Abruf dieses Postfachs, bis du **neu anmeldest**.

### Microsoft Entra (Microsoft 365, Outlook.com)

1. Im [Microsoft Entra Admin Center](https://entra.microsoft.com) → *Anwendungen* → **App-Registrierungen** → *Neue Registrierung*.
2. *Name* z. B. „Ablago Postfächer“. *Unterstützte Kontotypen*: nur dein Verzeichnis (Microsoft 365), oder **Konten in einem beliebigen Organisationsverzeichnis und persönliche Microsoft-Konten**, wenn auch Outlook.com-Postfächer dazugehören.
3. *Umleitungs-URI*: Plattform **Web**, Adresse aus der Werkbank (`https://<dms>/api/oauth/postfach/rueckruf`). Ohne öffentliche Adresse leer lassen und den Gerätecode nutzen.
4. Nach dem Anlegen: Die **Anwendungs-ID (Client-ID)** von der *Übersicht* in die Werkbank übernehmen; die **Verzeichnis-ID (Tenant)** als *Mandant* – oder `common` (beliebige Konten), `consumers` (nur Outlook.com), `organizations`.
5. **Zertifikate & Geheimnisse** → *Neuer geheimer Clientschlüssel* → den **Wert** (nicht die ID) als Client-Geheimnis eintragen. Läuft das Geheimnis ab, hier ein neues anlegen und in der Werkbank ersetzen.
6. **API-Berechtigungen** → *Berechtigung hinzufügen* → *APIs, die meine Organisation verwendet* → **Office 365 Exchange Online** (bzw. unter *Microsoft Graph*) → *Delegierte Berechtigungen* → **IMAP.AccessAsUser.All**; dazu **offline_access**. In Microsoft 365 die *Administratorzustimmung erteilen*.
7. Für den **Gerätecode**: *Authentifizierung* → *Erweiterte Einstellungen* → **Öffentliche Clientflows zulassen** auf *Ja*.
8. In Microsoft 365 muss **IMAP für das Postfach** eingeschaltet sein (Microsoft 365 Admin Center → Benutzer → *E-Mail* → *E-Mail-Apps verwalten* → IMAP).

### Google Cloud (Gmail, Google Workspace)

!!! warning "Privates Gmail-Konto: lieber App-Passwort"
    Für Gmail braucht OAuth den eingeschränkten Bereich `https://mail.google.com/`. Eine selbst angelegte App im Status **„Test“** bekommt Anmeldungen, die **nach 7 Tagen ablaufen** – du müsstest jede Woche neu anmelden. Ohne diese Grenze geht es nur mit einer App vom Typ **„Intern“** in Google Workspace oder nach Googles Prüfung (für Privatleute kaum machbar). Für private Konten ist daher ein [App-Passwort](#app-passworter) die bessere Wahl.

1. In der [Google Cloud Console](https://console.cloud.google.com) ein Projekt anlegen; unter *APIs & Dienste* → *Bibliothek* die **Gmail API** aktivieren.
2. *OAuth-Zustimmungsbildschirm*: Nutzertyp **Intern** (Workspace) oder **Extern**; bei *Extern* im Status *Test* dich selbst als **Testnutzer** eintragen. Bereich `https://mail.google.com/` hinzufügen.
3. *Anmeldedaten* → *Anmeldedaten erstellen* → **OAuth-Client-ID**, Typ **Webanwendung**; *Autorisierte Weiterleitungs-URIs*: die Adresse aus der Werkbank.
4. **Client-ID** und **Clientschlüssel** in die Werkbank eintragen.

Google bietet für Gmail keinen Gerätecode an; Ablago braucht dafür eine Adresse, die dein Browser erreicht (https).

### Anderer Anbieter

Für andere Anbieter mit IMAP und OAuth 2.0 trägst du *Autorisierungs-Endpunkt*, *Token-Endpunkt*, wahlweise den *Gerätecode-Endpunkt* und den *Bereich* (Scope, meist mit `offline_access`) selbst ein – sie stehen in der Dokumentation des Anbieters. Je Ablago gibt es eine solche Einstellung. Die Endpunkte brauchen `https://`; `http://` geht nur im eigenen Netz – welche Adressen dazu zählen (z. B. `.lan` oder `.home.arpa`), steht unter [Anmeldung über einen Anbieter](anmeldeschutz.md#anmeldung-uber-einen-anbieter-openid-connect).

## Was beim Übernehmen passiert

- **Jede Mail wird eine Post**: Kanal *E-Mail*, Richtung eingehend, Stand *Neu*; Betreff, Datum und Absender (Name und Adresse, bei *Von*) aus der Mail; *An* aus dem Postfach. Angelegt hat sie das *Postfach*, kein Benutzer. Die Historie nennt Postfach, Absender und Zeit.
- **Eine Mail, eine Post**: Jeder **Anhang** wird ein eigenes Dokument mit seinem Dateinamen, in der Reihenfolge der Mail (MIME-Struktur) – ohne Sortierung, ohne Namensregel; nur ein gleicher Name im Register bekommt wie beim Hochladen „(2)“. Kleine eingebettete Bilder (Logos, Signaturen: eingebunden oder `inline` unter 100 KB) werden übersprungen; angehängte Mails bleiben ein `.eml`-Dokument.
- Die **Original-E-Mail** (`.eml`, wenn eingeschaltet) steht ganz hinten: als letzte [Anlage](https://help.ablago.app/benutzer/aktuell/dokumente/#anlagen) am letzten Anhang, ohne Anhänge als Dokument der Post. Sie trägt das Kennzeichen „Original-E-Mail“, wandert mit beim Zuordnen und wird von Erkennung, Klassifizieren und KI nie gelesen. Ein [Paket für die Archivfassung](texterkennung.md#archivfassung-pdfa) macht daraus wie bei jedem Dokument ein PDF/A daneben.
- **Kein Teilen:** Trennblätter gelten im Postfach nicht. Ablago lässt kein Paket eine Post mit Kanal *E-Mail* teilen (409); Pakete wie *Trennblatt* nehmen den Kanal ohnehin aus. Aufteilen tun die Benutzer selbst – **Post ab hier teilen** oder **Seiten** → teilen.
- Post aus älteren Versionen bleibt, wie sie ist: Ihre `.eml` hat kein Kennzeichen (sie lässt sich nicht sicher von angehängten Mails unterscheiden); ihre Dokumente stehen in der Reihenfolge des Eingangs.
- **Doppelte Anhänge:** Liegt ein Anhang schon in Ablago (gleicher Prüfwert), wird er trotzdem übernommen; die Historie der Post sagt „Doppelt: „Rechnung.pdf“ liegt schon in Ablago – vor dem Zuordnen prüfen.“ Wo, zeigt **Zuordnen** jedem, der die andere Mappe lesen darf.
- Der **Text der Mail** steht als reiner Text an der Post. HTML wird in Text umgewandelt; Bilder oder andere Inhalte aus dem Internet lädt Ablago nie.
- Es gelten die Grenzen wie beim Hochladen. Ein zu großer Anhang steht mit Grund in der Historie; die übrigen werden übernommen. Ist die Grenze für den [Speicherplatz](speicherplatz.md) erreicht, bleibt die Mail im Postfach.
- **Keine doppelte Übernahme** – auch nicht nach einem Neustart, einem Absturz mitten im Abruf oder wenn der Server seine Nummerierung neu beginnt (UIDVALIDITY). Erst wenn die Post gespeichert ist, wird die Mail verschoben, markiert oder gelöscht.
- Im [Wartungsmodus](wartungsmodus.md) und während einer [Wiederherstellung](wiederherstellen.md) ruht der Abruf. Laufen mehrere Instanzen, ruft nur eine ab. Die Einstellungen sind Teil der [Sicherung](sicherung.md), Passwort und Token bleiben verschlüsselt.
