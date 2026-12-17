# Konzept: Fristen und Aufgaben per CalDAV-Paket in den eigenen Kalender

- **Issue:** #2144 (plant den Weg), Herkunft #529 (Kalender-Abo, jetzt in Discussions → Ideas)
- **Stand:** Entwurf zur Freigabe durch Thomas, 17.12.2026
- **Personas:** Familienmitglied (verbindet den eigenen Kalender), Haushalts-Admin (installiert das Paket, legt fest, wer es nutzen darf)

## 1. Worum es geht

> **Als** Familienmitglied oder Haushalts-Admin **wünsche ich mir**, dass Fristen und Aufgaben aus Ablago in meinem eigenen Kalender stehen (z. B. Nextcloud oder iCloud), **damit** ich wichtige Termine im Blick habe, und was mir wichtig ist: Ablago muss dafür nicht aus dem Internet erreichbar sein.

Entschieden ist (Thomas, 17.12.2026): **kein Abo-Link**, sondern ein **Paket, das per CalDAV in den Kalender schreibt**. Ablago baut nur ausgehende Verbindungen auf; niemand muss es von außen erreichen, und es gibt keinen Link, der als Schlüssel taugt.

**Nicht in diesem Konzept:** Google Kalender (braucht OAuth, kommt danach), Termine aus dem Kalender zurück nach Ablago (nur eine Richtung), freie Termine ohne Mappe (gibt es auch in Ablago nicht, siehe Admin-Handbuch → Entscheidungen, #528/#725).

## 2. Überblick

```
 Familienmitglied                      Ablago (im Heimnetz)                               Kalender-Anbieter
 ───────────────                      ──────────────────────────────────────────         ─────────────────
 Mein Konto → Schnittstellen          Kern                         Paket-Läufer
 → Kalender                           ┌──────────────────────┐     ┌──────────────┐
  Adresse, Benutzer,  ─── speichert ─▶│ Einstellungen je     │     │ Paket        │
  App-Kennwort                        │ Benutzer (verschl.)  │────▶│ kalender_    │ ── HTTPS ──▶ Nextcloud,
                                      │                      │     │ caldav       │   PUT/DELETE  iCloud, …
 Frist geändert,  ── Ereignis ───────▶│ Abgleich vormerken   │────▶│ (WASM)       │   PROPFIND
 Aufgabe erledigt                     │ (je Benutzer)        │     │              │
                                      │                      │◀────│ GET /termine │
 Nachts 03:00     ── Zeitplan ───────▶│ Termine mit Rechten  │     │ im Namen des │
                                      │ des Benutzers ∩ Paket│     │ Benutzers    │
                                      └──────────────────────┘     └──────────────┘
```

Der Kern weiß, **wer** verbunden ist und **was** dieser Mensch sehen darf. Das Paket weiß, **wie** CalDAV geht. Der Kern rechnet keine Kalenderdaten, das Paket bekommt keine Rechte, die der Mensch nicht hat.

## 3. Was die Menschen sehen

**Haushalts-Admin** installiert das Paket „Kalender (CalDAV)“ aus dem Katalog. Die Rechte-Vorschau nennt: liest Termine (Fristen, Erinnerungen, Aufgaben) **im Namen der Benutzer, die es verbinden**; Netz nur zu der Adresse, die jeder Benutzer selbst einträgt (nur `https://`, keine Adressen im Heimnetz); nächtlicher Abgleich. In der Werkbank beim Paket kann er einschränken, wer es nutzen darf (Vorgabe: alle, Frage 3) und ob einzelne Adressen im Heimnetz erlaubt sind (Abschnitt 4.3).

**Familienmitglied** findet in *Mein Konto → Schnittstellen* einen neuen Punkt **Kalender** (neben Laufwerk und API-Schlüssel), gekennzeichnet mit dem Paketchip:

1. **Kalender-Adresse** (`https://…`), **Benutzername**, **App-Kennwort** – mit kurzer Hilfe je Anbieter („Nextcloud: Kalender → ⋯ → Link kopieren“, „iCloud: App-spezifisches Passwort unter account.apple.com“).
2. **Was hinein soll:** Fristen und Erinnerungen aus Mappen, die ich lesen darf · meine Aufgaben · nur Favoriten (dieselbe Auswahl wie *Zu erledigen → Monat*).
3. **Wie viel steht im Eintrag:** *Nur „Frist“ bzw. „Aufgabe“ und ein Link* (Vorgabe) oder *mit Titel*. Wer „mit Titel“ wählt, sieht einmal den Hinweis, dass Titel und Mappennamen beim Kalender-Anbieter landen.
4. **Verbindung prüfen** – das Paket meldet sich am Kalender an und schreibt nichts.
5. **Stand:** „Zuletzt abgeglichen heute 03:02 · 14 Einträge“ oder der Fehler in Klartext („Anmeldung abgelehnt – App-Kennwort prüfen“).
6. **Trennen** – das Paket entfernt seine Einträge aus dem Kalender, dann löscht Ablago die Zugangsdaten.

## 4. Die fünf Bausteine

### 4.1 Einstellungen je Benutzer

Heute hat ein Paket **eine** Menge Einstellungen, die die Verwaltung pflegt (`code.einstellungen`). Neu:

```yaml
code:
  benutzereinstellungen:
    bereich: { name: Kalender, nameEn: Calendar, hilfe: … }   # Punkt in Mein Konto → Schnittstellen
    felder:
      - { schluessel: adresse, name: Kalender-Adresse, typ: adresse, netz: oeffentlich, pflicht: true,
          beispiel: "https://cloud.example.org/remote.php/dav/calendars/lena/ablago/" }
      - { schluessel: benutzer, name: Benutzername, typ: text, pflicht: true }
      - { schluessel: kennwort, name: App-Kennwort, typ: geheim, pflicht: true }
      - { schluessel: inhalt, name: Was hinein soll, typ: mehrfachauswahl, standard: [fristen, aufgaben], … }
      - { schluessel: titel, name: Titel mitschicken, typ: janein, standard: false,
          hinweis: "Titel und Mappennamen landen beim Kalender-Anbieter." }   # einmaliger Hinweis beim Einschalten
  aktionen:
    - { schluessel: pruefen, name: Verbindung prüfen, je: benutzer }
```

- **Dieselben Feldtypen** wie `code.einstellungen` (#176), ohne die Typen, die die Ablage betreffen (Mappentyp, Ansicht, Benutzer, Rolle) – die wählt ein Benutzer nicht für ein Paket.
- **Gespeichert je (Paket, Benutzer)**, Geheimnisse wie heute einzeln mit dem Tresor-Schlüssel verschlüsselt (`dms1$…`, #39). Sie zählen im Geheimnis-Bestand (#410) als eigene Art „Kalender-Zugang je Benutzer“ und werden beim Schlüsselwechsel mit umgeschlüsselt. Ohne Tresor-Schlüssel lässt sich nichts verbinden; Mein Konto sagt das und nennt den Admin.
- **Nur der Benutzer selbst** sieht und ändert seine Werte. Der Admin sieht in der Werkbank nur, *dass* jemand verbunden ist und den Stand (kein Kennwort, keine Adresse – nur den Host). Ein Geheimnis zeigt Mein Konto wie überall als „gespeichert“, nie im Klartext.
- **Das Paket bekommt** bei jedem Aufruf für einen Benutzer `benutzer: { id, sprache, zeitzone }` und dessen Einstellungen (Geheimnisse im Klartext wie heute). Es bekommt nie Einstellungen eines anderen Benutzers im selben Aufruf.
- **Werkbank-Schalter:** wer das Paket nutzen darf – Vorgabe **alle Benutzer**, der Admin kann auf Rollen einschränken (Frage 3).

Das ist dasselbe Muster wie die **Instanzen** in basis-app (ADR 0004): Einstellungen, bestätigte Adressen und Ereignisse hängen an einer Instanz. Eine Benutzer-Einstellung ist eine Instanz, die einem Benutzer gehört (`code.instanzen: benutzer`) – siehe Abschnitt 6.

### 4.2 Rechte im Namen des Benutzers

Das Paket liest **nicht** mit seinem Dienstkonto, sondern mit einem eingeschränkten Zugriff je Aufruf – wie die Aktionen im Menü „Mappe“ (#1039):

- **Schnittmenge** aus den Rechten des Benutzers und den bestätigten Rechten des Pakets. Geprüft auf dem Server bei jeder Anfrage.
- **Kein Unterschied zwischen Mappentypen** (Frage 1): Die Sperre „darf ins Netz“ (Was Ablago darf → Feinabstimmung, #796/#1644) gilt für Benutzer-Aufrufe dieses Pakets nicht. Was ein Benutzer in Ablago sehen darf, darf er sich auch in den eigenen Kalender schreiben lassen – wie er es abschreiben oder ausdrucken könnte. Ablago erklärt in Mein Konto, was hinausgeht, und mischt sich nicht weiter ein. Für das Dienstkonto des Pakets und alle anderen Pakete bleibt die Sperre, wie sie ist; der Kern erkennt Benutzer-Aufrufe am Lauf, nicht an einer Angabe des Pakets.
- **Erlaubt sind während eines Benutzer-Aufrufs nur:** `GET /termine?von=&bis=&favoriten=` (neu in der API v1; dieselbe Rechnung wie *Zu erledigen → Monat*, `Fristen.termine`, mit Zwischenspeicher) und `GET /aufgaben?empfaenger=ich&offen=1` (nur Id, Datum, Art, Mappe; Titel nur, wenn der Benutzer „Titel mitschicken“ gewählt hat). Alles andere 403.
- **Benutzer und Zeitraum stehen im Lauf auf dem Server**; das Paket nennt nur die Kennung des Laufs. Es kann nicht „im Namen von Paula“ fragen, wenn der Lauf für Lena ist.
- **Ein deaktivierter oder gelöschter Benutzer** bekommt keine Aufrufe mehr außer dem Aufräumen (4.4).
- **Rechte entzogen:** Das Paket rechnet nie selbst, was jemand sehen darf. Es gleicht ab: Was `GET /termine` nicht mehr liefert, entfernt es aus dem Kalender. Damit das nicht erst nachts geschieht, merkt der Kern bei jeder Rechteänderung einen Abgleich vor (4.4).

### 4.3 Netzadressen aus einer Einstellung

Heute gibt es zwei Arten: Adressen aus dem Manifest (nur `https://`, nur öffentlich, #1628) und die **Dienst-Adresse** der Verwaltung (`typ: adresse`, darf ins Heimnetz, `http://` erlaubt, höchstens eine je Paket). Die Kalender-Adresse eines Benutzers ist eine **dritte** Art und strenger als beide:

| | Manifest (`code.netz`) | Dienst-Adresse (Verwaltung) | **Benutzer-Adresse (neu)** |
|---|---|---|---|
| Wer trägt ein | Paketautor | Admin, bestätigt Hinweis | jeder Benutzer für sich |
| Schema | `https://` | `http://` oder `https://` | **nur `https://`** |
| Heimnetz, Loopback | nein | ja | **nein**, außer Admin-Ausnahme |
| Metadaten-Adressen, `0.0.0.0/8` | nie | nie | nie |
| Gilt für | alle Aufrufe | alle Aufrufe | **nur Aufrufe für diesen Benutzer** |

- **Prüfung beim Verbinden**, nicht nur beim Speichern: derselbe `pruefendesLookup(false, …)` wie für Manifest-Adressen (#1628) – jede aufgelöste Adresse wird geprüft, kein zweites Auflösen, also kein DNS-Rebinding. Beim Speichern prüft Mein Konto zusätzlich Schema, Länge, keine Zugangsdaten in der Adresse, keine kodierten Schrägstriche (#613).
- **Erlaubt ist der Host der Adresse mit Port** – nicht nur der Pfad darunter. CalDAV braucht die Wurzel (`/.well-known/caldav`, Principal, Calendar-Home), und die liegen beim selben Anbieter oft unter anderen Pfaden.
- **Weiterleitungen** folgt der Läufer weiter nicht. Das Paket darf einer Weiterleitung selbst folgen, wenn das Ziel dieselben Regeln erfüllt **und** zur selben registrierbaren Domain gehört (iCloud: `caldav.icloud.com` → `p42-caldav.icloud.com`). Der Läufer prüft das, nicht das Paket: Für einen Benutzer-Aufruf erlaubt er Hosts unter der registrierbaren Domain der eingetragenen Adresse (Public Suffix List, eingebaute Kopie). Hosts auf einer Public-Suffix-Domain selbst (`*.github.io`, `*.duckdns.org`) bekommen diese Erweiterung nicht.
- **Ausnahmen nur durch den Admin:** In der Werkbank beim Paket kann er einzelne Hosts im Heimnetz freigeben (z. B. `nextcloud.fritz.box` für die eigene Nextcloud), mit Hinweis wie bei der Dienst-Adresse. Benutzer können sie dann eintragen; `http://` bleibt auch dann aus (Kennwörter im Klartext im Heimnetz sind keine gute Vorgabe – der Admin kann ein Zertifikat bestätigen wie in basis-app #193).
- **Im Protokoll** wie heute nur Methode, Host, Status, Bytes (#807) – zusätzlich die Benutzer-Id, nie Pfad, Kopf oder Inhalt. Die Adresse enthält bei CalDAV oft den Benutzernamen im Pfad; auch deshalb nie der Pfad.
- Die Rechte-Vorschau bei der Installation sagt: „Netz nur zu der Kalender-Adresse, die jeder Benutzer selbst einträgt (nur verschlüsselt, nicht ins Heimnetz)“.

### 4.4 Ereignisse und nächtlicher Abgleich

**Grundsatz: Abgleichen statt einzelne Ereignisse nachspielen.** Ein Haushalt hat wenige Benutzer und wenige hundert Termine. Statt für jedes Ereignis auszurechnen, welcher Kalender welchen Eintrag braucht, merkt der Kern für die betroffenen Benutzer einen **Abgleich** vor; das Paket vergleicht dann Soll (`GET /termine`) und Ist (Kalender) und schreibt nur den Unterschied. Das ist robust gegen verlorene Ereignisse, entzogene Rechte und Änderungen von Hand im Kalender.

| Auslöser | Wer wird vorgemerkt | Neu im Kern? |
|---|---|---|
| Frist-Feld einer Mappe geändert (`mappe.geaendert` mit einem Datumsfeld mit Frist), Mappe angelegt, in den Papierkorb, wiederhergestellt | alle verbundenen Benutzer, die die Mappe lesen dürfen – oder vor der Änderung durften | Abnehmer `kalender` am Verteiler |
| Aufgabe angelegt (`aufgabe.neu`), geändert, erledigt, zurückgenommen, weitergegeben, gelöscht | Empfänger vorher und nachher | `aufgabe.geaendert`, `aufgabe.erledigt`, `aufgabe.geloescht` in den Katalog (heute gibt es nur `aufgabe.neu`, und nicht für Pakete) |
| Freie Erinnerung angelegt, geändert, gelöscht | ihr Besitzer | Meldung aus `Fristen` |
| Rechte geändert: Rolle des Benutzers, Regeln am Mappentyp, Ansicht | betroffene verbundene Benutzer, im Zweifel alle verbundenen | `benutzer.rechte_geaendert` (nur Id) |
| Einstellungen des Benutzers gespeichert | dieser Benutzer | – |
| Nachts (Vorgabe 03:00, Zeitzone der Ablage) | alle verbundenen Benutzer | mitgelieferte Automatisierung `zeitplan` mit Karte `paket` (#1082), Zustellung **je Benutzer** |

- **Vormerken bündelt:** Ein vorgemerkter Abgleich läuft frühestens 2 Minuten nach dem letzten Auslöser und höchstens einmal je 10 Minuten je Benutzer. Zehn geänderte Mappen ergeben einen Abgleich.
- **Zustellung** als Auftrag an genau dieses Paket: `kalender.abgleich` mit `{ benutzer, grund }` – feste Id je Benutzer und Zeitfenster, mindestens einmal, Wiederholung wie jedes Ereignis (1, 5, 30, 120, 360 Minuten). Das Ereignis selbst trägt wie alle Ereignisse nur Ids.
- **Aufräumen** ist ein eigener Auftrag `kalender.aufraeumen` mit `{ benutzer }`, ausgelöst durch: *Trennen* in Mein Konto, Benutzer deaktiviert oder gelöscht, Recht „darf das Paket nutzen“ entzogen, Paket wird entfernt. Der Kern löscht die Zugangsdaten **nach** einem erfolgreichen Aufräumen oder spätestens nach dem letzten Versuch; dann sagt er dem Benutzer (bzw. beim Entfernen des Pakets dem Admin), dass Einträge im Kalender stehen geblieben sein können und wie man den Kalender löscht. Beim Entfernen des Pakets zeigt die Werkbank das vorher und bietet „trotzdem entfernen“ an.
- **Lange Abgleiche:** Der erste Abgleich kann einige hundert `PUT` brauchen. Ein Aufruf hat 120 s; das Paket nutzt die [Fortsetzung bei langen Aufgaben](../handbuch/entwickler/docs/pakete-code.md#fortsetzung) und macht beim nächsten Aufruf weiter.
- **Gleichzeitig** läuft höchstens ein Abgleich je Benutzer (Sperre im Kurzzustand wie bei den Mappen-Aktionen).

### 4.5 Inhalt sparsam

| Feld im Kalender | Vorgabe | Mit „Titel mitschicken“ |
|---|---|---|
| Titel (`SUMMARY`) | „Frist“, „Erinnerung“ bzw. „Aufgabe“ in der Sprache des Benutzers | „Frist: Kfz-Versicherung – Kündigen bis“ (Mappentitel und Feldname) |
| Datum | ganztägig (`DTSTART;VALUE=DATE`) | gleich |
| Beschreibung | Link in Ablago | Link und Art der Mappe |
| Link (`URL`) | `https://<Adresse von Ablago>/mappen/<id>` – Adresse aus Werkbank → Erreichbarkeit; ohne bekannte Adresse kein Link | gleich |
| Erinnerung (`VALARM`) | keine – es gelten die Vorgaben des Kalenders | gleich |
| Kategorien, Ort, Teilnehmer, Anhänge | nie | nie |

- Der Link verrät dem Anbieter Host und Mappen-Id von Ablago, aber keinen Inhalt; geöffnet wird er nur im Heimnetz oder mit Anmeldung.
- **Alle Mappentypen gleich** (Frage 1): Fristen aus jedem Typ, den der Benutzer lesen darf, kommen in den Kalender; ob mit Titel, entscheidet allein seine Einstellung. Einem Benutzer kann der Kaufvertrag wichtiger sein als der Arzttermin – Ablago sortiert nicht vor.
- „Titel mitschicken“ entscheidet **jeder Benutzer selbst**, mit einmaligem Hinweis; kein Schalter in der Werkbank (Frage 4).

## 5. Das Paket `kalender_caldav`

Liegt in `dms-registry`, Code in C oder Rust nach WASM wie die übrigen Pakete.

**Welcher Kalender:** Das Paket schreibt in **die eingetragene Kalender-Sammlung** und fasst darin **nur eigene Einträge** an: Dateiname und UID beginnen mit `ablago-`. Empfohlen wird ein eigener Kalender „Ablago“ (die Hilfe sagt, wie man ihn in Nextcloud und iCloud anlegt); legt der Benutzer statt einer Kalender-Adresse nur die Server-Adresse an, sucht das Paket per Discovery (`/.well-known/caldav` → `current-user-principal` → `calendar-home-set`) und legt dort mit `MKCALENDAR` einen Kalender „Ablago“ an, wo der Anbieter das erlaubt. Fremde Einträge liest es nicht und löscht es nie.

**Einträge:** `VEVENT`, ganztägig, auch für Aufgaben. `VTODO` wäre für Aufgaben passender, aber iCloud zeigt Erinnerungen seit iOS 13 nicht mehr über CalDAV, und viele Kalender-Apps zeigen `VTODO` gar nicht. Offene überfällige Aufgaben stehen an ihrem Datum (nicht an „heute“ verschoben), damit der Eintrag nicht täglich wandert.

**Kennung ohne Gedächtnis:** Das Paket braucht keinen eigenen Speicher je Eintrag (der Speicher eines Pakets hat 64 KB für alles).

- `UID` = `ablago-` + Hash(Installation, Benutzer, Art, Mappe, Feld bzw. Aufgabe oder Erinnerung, Datum) – fest, solange sich der Termin nicht verschiebt.
- Dateiname = UID + `-` + Kurz-Hash des Inhalts + `.ics`. Ändert sich der Inhalt, ändert sich der Dateiname.
- **Abgleich:** `PROPFIND Depth: 1` auf die Sammlung liefert alle Dateinamen. Soll aus `GET /termine` für heute − 30 Tage bis heute + 365 Tage. Fehlt ein Soll-Name: `PUT` mit `If-None-Match: *` (vorher den alten Namen derselben UID `DELETE`). Steht ein `ablago-`-Name da, der nicht im Soll ist: `DELETE`. Alles andere bleibt unberührt. Mit Wiederholung nach Fehlern und festen Namen ist der Abgleich beliebig oft wiederholbar, ohne Doppeltes.
- Wiederkehrende Fristen werden als einzelne Termine im Zeitraum geschrieben (wie *Zu erledigen → Jahr* sie berechnet), nicht als `RRULE` – so bleibt jede Folge eine Zeile im Abgleich.

**Fehler:** `401/403` → Stand „Anmeldung abgelehnt“, weitere Abgleiche ruhen, bis der Benutzer die Einstellungen speichert; Mein Konto zeigt einen Punkt an *Schnittstellen*, eine Benachrichtigung geht einmal. `404` auf die Sammlung → „Kalender nicht gefunden“. `5xx`, Zeitüberschreitung → Wiederholung nach der Regel des Ausgangskorbs, Stand „wartet“. `507` (Speicher voll) → wie `401`.

**Getestete Anbieter für den Bau:** Nextcloud, iCloud, mailbox.org, Posteo, Radicale und Baïkal (Heimnetz-Ausnahme). Prüfstand: Radicale und Nextcloud im Docker-Compose des Prüfstands, iCloud von Hand mit Demo-Konto.

**Paketdaten:** Lizenz Apache-2.0, `dms: ">=<Version mit den Bausteinen>"`, keine `code.netz`-Einträge (das Netz kommt nur aus der Benutzer-Adresse), Rechte `lesen: ["*"]` als **Obergrenze** der Schnittmenge (4.2) – in der Vorschau als „liest Termine im Namen der verbundenen Benutzer“ statt „liest alle Mappen“ beschrieben, weil das Dienstkonto selbst keine Mappen liest.

## 6. Was in basis-app gehört

basis-app hat einen eigenen Paket-Läufer (`@basis-app/packages`, übernommen aus Ablago), Ablago nutzt ihn noch nicht. Allgemein, also **basis-app**-Bausteine:

| Baustein | In basis-app als | Warum allgemein |
|---|---|---|
| Einstellungen je Benutzer | Instanzen mit Besitzer: `code.instances: "user"` (Erweiterung von ADR 0004) – jede Instanz gehört genau einem Benutzer, nur er sieht und pflegt sie; Ereignisse und Aufrufe je Instanz gibt es schon | CustosHome: z. B. persönliche Benachrichtigungsdienste; DomusVox: eigener Kalender, eigene Musikdienste |
| Benutzer-Adresse | Feld `address` mit `scope: "public"` – nur `https://`, nur öffentliche Ziele, Hosts derselben registrierbaren Domain, Admin-Ausnahmen je Host; in `runner/addresses.ts` und `runner/network.ts` | Jede App, in der Benutzer eine eigene Dienst-Adresse eintragen |
| Abgleich vormerken | „Auftrag je Instanz mit Bündeln“ (frühestens/höchstens) im Runner | Jede Synchronisation nach außen |
| Mein Konto → Schnittstellen → Punkt aus einem Paket | Bereich im Konto-Menü der Workbench, aus dem Manifest beschrieben | Dreiteilung von Mein Konto ist schon gemeinsam |

**Nur Ablago:** `GET /termine` im Namen eines Benutzers, die Aufgaben-Ereignisse, Rechteänderung als Ereignis, die Ausnahme von der Sperre „darf ins Netz“ für Benutzer-Aufrufe, das Paket selbst. Gebaut wird **zuerst in Ablago**, danach übernimmt basis-app die Bausteine und verweist auf die Ablago-Stellen (Frage 2).

## 7. Sicherheitsprüfung

| Gefahr | Maßnahme |
|---|---|
| Benutzer trägt eine interne Adresse ein (Router, NAS, Metadaten-Dienst) und lässt Ablago dorthin anfragen (SSRF) | nur `https://`, Prüfung jeder aufgelösten Adresse beim Verbinden, kein DNS-Rebinding, keine Weiterleitungen außer innerhalb der registrierbaren Domain (geprüft im Läufer); Ausnahmen nur durch den Admin je Host. Der Benutzer sieht nur Status-Meldungen, nie Antworten – Ablago taugt nicht als Lesegerät für fremde Seiten. |
| Paket liest mehr, als der Benutzer darf | Schnittmenge auf dem Server bei jeder Anfrage; Benutzer steht im Lauf, nicht in der Anfrage des Pakets; nur zwei Endpunkte |
| Paket schickt Daten von Benutzer A an den Kalender von Benutzer B | ein Aufruf = ein Benutzer; der Läufer erlaubt Netz nur zur Adresse **dieses** Benutzers; Einstellungen anderer Benutzer sind im Aufruf nicht da |
| Paket schickt Daten an Dritte | kein `code.netz`; Netz nur zur Benutzer-Adresse; Vorschau sagt das; Paket ist signiert und im Katalog geprüft |
| Gestohlene Zugangsdaten zum Kalender | App-Kennwort statt Hauptkennwort (Hilfe sagt es, Feld heißt so); verschlüsselt gespeichert; nie im Protokoll, nie in der Werkbank; beim Trennen gelöscht |
| Inhalte bei Google/Apple/Hoster | Vorgabe ohne Titel; Titel nur auf Wunsch des Benutzers, mit einmaligem Hinweis; Datenschutz-Seite nennt es. Bewusst ohne Sperre je Mappentyp (Frage 1): Der Benutzer gibt nur heraus, was er ohnehin sehen darf. |
| Entzogene Rechte wirken zu spät | Vormerken bei Rechteänderung (Minuten), nachts in jedem Fall |
| Verwaiste Einträge nach Trennen oder Löschen | Aufräum-Auftrag vor dem Löschen der Zugangsdaten; sonst klarer Hinweis an Benutzer bzw. Admin |
| Viele Benutzer, große Kalender legen Ablago lahm | 2 gleichzeitige Aufrufe für alle Pakete, Bündeln je Benutzer, Zeitraum begrenzt, Fortsetzung statt langer Aufrufe |
| Fehler eines Anbieters (Antwort riesig, langsam) | 10 MB, 30 s je Anfrage wie heute |

Vor dem Bau prüft die Sicherheitsrolle den Entwurf der Bau-Issues; der Pull Request der Netz-Regel (4.3) trägt das Label `prüfen: Sicherheit` und Tests gegen Rebinding, Weiterleitung auf fremde Domain, IP-Literale, IPv6 (ULA, Link-Local, IPv4-gemappt) und Public-Suffix-Hosts.

## 8. Datenschutz-Seite

Ergänzung im Admin-Handbuch unter *Datenschutz* (#389), Entwurf:

> **Kalender (Paket „Kalender (CalDAV)“).** Wer seinen Kalender verbindet, lässt Ablago Termine in diesen Kalender schreiben. Dorthin gehen: das Datum, die Art („Frist“, „Erinnerung“, „Aufgabe“) und ein Link zu Ablago. Titel und Mappennamen nur, wenn die Person das selbst einschaltet – aus allen Bereichen, die sie lesen darf, auch aus solchen, die in „Was Ablago darf“ für Dienste im Netz gesperrt sind. Der Kalender-Anbieter (z. B. Apple, ein Hoster mit Nextcloud) speichert diese Einträge nach seinen eigenen Regeln. Ablago speichert dafür die Kalender-Adresse, den Benutzernamen und ein App-Kennwort, verschlüsselt, nur für diese Person. Beim Trennen, beim Löschen des Benutzers und beim Entfernen des Pakets entfernt Ablago seine Einträge aus dem Kalender und löscht die Zugangsdaten.

Dazu ein Satz im Benutzerhandbuch bei *Mein Konto → Schnittstellen → Kalender* und neue Wörter im Glossar (`docs/glossar.yml`): **Kalender verbinden**, **App-Kennwort**, **Abgleich**.

## 9. Bau-Issues nach der Freigabe

1. **dms:** Einstellungen je Benutzer (Manifest, Speicher, Tresor, Mein Konto → Schnittstellen, Werkbank-Schalter) – *mittel*
2. **dms:** Benutzer-Adresse im Läufer (öffentlich, registrierbare Domain, Admin-Ausnahmen, Protokoll) – *mittel*, `prüfen: Sicherheit`
3. **dms:** Aufrufe im Namen eines Benutzers (`GET /termine`, `GET /aufgaben` in der Schnittmenge) – *mittel*, `prüfen: Sicherheit`
4. **dms:** Aufgaben-Ereignisse, `benutzer.rechte_geaendert`, Abgleich vormerken und bündeln, Aufräumen – *mittel*
5. **dms-registry:** Paket `kalender_caldav` mit Prüfstand (Radicale, Nextcloud) – *groß*
6. **dms:** Handbuch (Benutzer, Admin, Entwickler), Datenschutz-Seite, Glossar – *klein*
7. **basis-app:** Instanzen je Benutzer und Adress-Feld `scope: "public"` – nach den Bau-Issues 1 und 2 (Frage 2)
8. **Danach:** Google Kalender mit OAuth (eigenes Konzept)

## 10. Fragen an Thomas (alle entschieden)

Jede Frage mit Empfehlung und, sobald da, der Antwort von Thomas.

1. **Termine aus Bereichen, die nicht ins Netz dürfen** (z. B. Gesundheit): *gar nicht in den Kalender* (gleiche Regel wie für alle Pakete mit Netz, nichts verlässt das Haus) oder *als neutraler Eintrag „Frist“ ohne Titel und ohne Link*. **Empfehlung: neutral.** Das Datum allein verrät wenig, und genau diese Fristen (Arzttermin, Vorsorge) sind oft die wichtigen. Dafür braucht es eine eng umrissene Ausnahme in der Sperre „darf ins Netz“: nur Datum und Art, nur für dieses Paket. **Entschieden (17.12.2026): kein Unterschied zwischen Mappentypen.** Fristen aus allen Typen, die der Benutzer lesen darf, kommen gleich in den Kalender, mit Titel nur, wenn er das selbst einschaltet. Ablago zeigt, wie Berechtigungen wirken, mischt sich aber nicht weiter ein; für die Zielpersona spielen Berechtigungen im ersten Schritt keine große Rolle.
2. **Wo zuerst bauen:** *in Ablago, danach nach basis-app übernehmen* (wie bisher: der Läufer in basis-app ist „aus Ablago“) oder *zuerst in basis-app, dann in Ablago*. **Empfehlung: in Ablago zuerst.** Ablago nutzt den Läufer von basis-app noch nicht; ihn erst umzustellen wäre ein eigenes, großes Vorhaben. basis-app übernimmt die Bausteine gleich danach und verweist auf die Ablago-Stellen. **Entschieden (17.12.2026): in Ablago zuerst.**
3. **Wer darf das Paket nutzen**, wenn der Admin es installiert hat: *alle Benutzer* (Admin kann einschränken) oder *niemand, bis der Admin Rollen freigibt*. **Empfehlung: alle.** Die Installation ist schon die bewusste Entscheidung des Admins, und jeder sieht nur, was er ohnehin sehen darf. **Entschieden (17.12.2026): alle, der Admin kann einschränken.**
4. **Volle Titel:** *jeder Benutzer entscheidet selbst* (mit Hinweis) oder *nur, wenn der Admin es in der Werkbank erlaubt*. **Empfehlung: Admin erlaubt.** Titel nennen oft Dinge anderer Haushaltsmitglieder (Mappen, die alle lesen dürfen); die Vorgabe bleibt in beiden Fällen „ohne Titel“. **Entschieden (17.12.2026): jeder Benutzer selbst, mit Hinweis.** Die Vorgabe bleibt „ohne Titel“, ohne Sonderregel je Mappentyp (siehe Frage 1).
