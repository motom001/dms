# Technik von Ablago

Überblick für Betrieb und Support. Welche Versionen auf einem System tatsächlich laufen, zeigt die Werkbank unter **Technik** – dort lässt sich die Übersicht auch für ein GitHub-Issue kopieren.

## Bausteine

```
Browser ── HTTP ──▶ Ablago-Container (Node.js) ──▶ PostgreSQL-Container
   React-Oberfläche        Fastify-API              Mappen, Typen, Benutzer,
   (im Image enthalten)    Dateien unter /data/…    Sitzungen, Protokolle
```

| Baustein | Technik | Wozu |
| --- | --- | --- |
| Oberfläche | React 19, gebaut mit Vite | Ablage, Werkbank, Mein Konto – alles im Browser |
| Server | Node.js 26, Fastify 5, TypeScript (mit esbuild gebündelt) | Schnittstelle unter `/api`, liefert auch die Oberfläche aus |
| Datenbank | PostgreSQL 18 (mindestens 16), Zugriff mit postgres.js, SQL-Migrationen in `server/migrations` | Alle Daten außer den Dateien |
| Dateien | Feste Ordner `/data/files`, `/data/geheim`, `/data/sicherung` (Volumes, siehe [Installation](installation.md#ordner-und-volumes)); je Datei ihr SHA-256 als Name; optional der [Eingangsordner](eingangsordner.md) `/eingang` | Hochgeladene Dokumente, gleicher Inhalt nur einmal; Schlüssel; Sicherungen; Scans zum Abholen |
| Telefonnummern | libphonenumber-js (MIT), nur die kleinen Daten „min“ (Länge der Ortsvorwahlen je Land) | Nummern einheitlich zeigen und in jeder Schreibweise finden ([Region](region.md#formate)) |
| E-Mail | nodemailer über SMTP zum Versenden; imapflow und mailparser über IMAP zum Abholen (beides optional, eingestellt in der Werkbank) | Einladungen, Passwort-Links, Hinweise, Mappen versenden; Mails aus [Postfächern](postfaecher.md) als Post abholen |
| Volltext und Texterkennung | poppler (pdftotext, pdftoppm) im Image für die Textebene von PDFs; Texterkennung von Scans und Bildern als Paket **Texterkennung** (Tesseract als WebAssembly im Paket-Läufer); Volltextsuche von PostgreSQL | Volltext von PDFs, Scans und Bildern |
| PDF verkleinern | pdf-lib, pdftoppm (poppler) für die Bilder und qpdf (Apache-2.0) für die Struktur, beides im Image; kein Ghostscript | Große Scans kleiner machen |
| Schwärzen | pdftoppm und pdftotext (poppler) zum Rendern und für die Wortpositionen (nur Textebene), pdf-lib zum Neuaufbau; kein MuPDF, kein Ghostscript (beide AGPL) | Stellen endgültig entfernen, Original bleibt |
| PDF bearbeiten | pdf-lib (MIT), nur über eine gemeinsame Stelle im Server gekapselt; Bewertung der Alternativen im [Entwicklerhandbuch](https://help.ablago.app/entwickler/aktuell/pdf/#pdf-stelle) | Stempel, Export, Seiten bearbeiten, Schwärzen, Verkleinern, Vorschau, Auskunft, Aufkleber |
| Schrift in eigenen PDFs | Noto Sans und Noto Sans Mono (SIL Open Font License 1.1, Lizenz in `server/schriften/OFL.txt` und `NOTICE`), eingebettet als Teilmenge mit `@pdf-lib/fontkit` (MIT); im Image 1,4 MB ([Einzelheiten](https://help.ablago.app/entwickler/aktuell/pdf/#pdf-schriften)) | Lateinisch (auch Türkisch, Polnisch, Tschechisch, Vietnamesisch), Griechisch und Kyrillisch richtig in Stempel, Brief, Export, Aufkleber, Textdokumenten und Notfallblatt |
| Arbeiter | `node:worker_threads`, ohne zusätzliche Bibliothek: ein kleiner Pool neben dem Hauptfaden, siehe [Systemzustand](speicherplatz.md#arbeiter-fur-pdf-und-exporte) | PDF-Arbeiten und große Exporte, ohne dass andere Benutzer warten |
| Verschlüsselung | AES-256-GCM (Node.js crypto), Schlüssel als Datei unter `/data/geheim` | Gespeicherte Passwörter |
| Passkeys | WebAuthn; geprüft mit `@simplewebauthn/server` (MIT), im Browser die eingebaute Schnittstelle; nur öffentliche Schlüssel in der Datenbank | Anmelden ohne Passwort, zweiter Faktor, erneute Anmeldung ([Passkeys](anmeldeschutz.md#passkeys)) |
| Image | `node:26-alpine`, mehrstufig gebaut, für amd64 und arm64 – jede Architektur auf einem eigenen, passenden Rechner von GitHub (ohne Emulation), danach zu einem Image zusammengeführt | Läuft auf dem NAS neben dem PostgreSQL-Image |
| dms-komplett | Dasselbe Image mit PostgreSQL 18 (Alpine-Paket) im selben Container; Datenbank im Ordner `/data/postgres` | Ablago und Datenbank in einem Container |
| Prüfungen | GitHub Actions: Typprüfung, Tests gegen PostgreSQL, Image-Bau | Jeder Push auf `main`, jeder Pull Request, jedes Versions-Tag und einmal pro Woche |

## Grenzen { #grenzen }

Wie groß etwas höchstens sein darf. Ablago prüft jede Grenze, bevor es die Daten verarbeitet; was größer ist, lehnt es mit einer Meldung ab (meist „413 – zu groß“). Im Quelltext stehen alle Grenzen an einer Stelle: `server/src/grundlagen/grenzen.ts`.

| Was | Höchstens |
| --- | --- |
| Dokument hochladen, ersetzen oder fotografieren | 100 MB |
| Datei für „Aus Dokument ausfüllen“ ohne Ablage | 30 MB |
| Texterkennung und Vorschau von Office-Dateien | 100 MB je Datei; größere bekommen keinen Volltext bzw. keine Vorschau |
| Anhänge einer E-Mail zusammen | 50 MB |
| Paket (Archiv und alle Dateien unter `code/` zusammen) | 128 MB |
| Sammeldatei | 256 MB, höchstens 50 Pakete |
| Katalog, Signatur und Schlüssel einer Paketquelle | 10 MB |
| Hochgeladene, noch nicht installierte Pakete | 30 Minuten; im Arbeitsspeicher zusammen 512 MB, darüber fallen die ältesten heraus |
| Fassung, Archivfassung und Vorschaubild von Paketen | 50 MB, 100 MB, 5 MB |
| Fehlermeldung (mit Bildschirmfoto und Anhängen) | 30 MB, das Bildschirmfoto 10 MB |
| Logo eines Designs | 1 MB |
| Einrichtungsdatei | 64 KB |
| [Aufruf von außen](automatisierungen.md#aufruf-von-aussen) | Inhalt 16 KB, 10 Parameter zu je 500 Zeichen; 30 Aufrufe je Minute aus einem Netz (IPv4 /24, IPv6 /64), 12 angenommene je Minute und Adresse; Fehlversuche: 12 je Minute und Adresse, 600 je Minute insgesamt |
| [URL aufrufen](automatisierungen.md#url-aufrufen) | 50 Ziele; Inhalt höchstens 256 KB, je Feldwert 8 KB Text, 10 Parameter zu je 500 Zeichen; 10 Sekunden je Aufruf; von der Antwort liest Ablago höchstens 64 KB und verwirft sie |
| [E-Mail senden](automatisierungen.md#e-mail-senden) | 50 Empfänger je Lauf, 50 Mails je Automatisierung und 200 für alle zusammen in 24 Stunden; Betreff 200, Text 4000 Zeichen |
| Passkeys | 20 je Person, Name 60 Zeichen, Antwort des Geräts 16 KB; Anmeldung ohne E-Mail-Adresse: 20 Herausforderungen je IP-Adresse bzw. IPv6-/64 in 5 Minuten, 20 000 offene insgesamt |
| E-Rechnung (XML als Datei oder aus dem PDF-Anhang) | 4 MB, höchstens 64 Ebenen tief, 200 000 Elemente, 500 Positionen werden übernommen; ohne DTD und Entitäten. Was darüber liegt, liest Ablago nicht als E-Rechnung |
| Alle anderen Anfragen (Formulare, Einstellungen) | 2 MB; eine Datei nehmen sie gar nicht an |

Ein Reverse-Proxy davor braucht eine eigene Grenze, die etwas darüber liegt, für nginx `client_max_body_size 260m;` (mit Sammeldateien) bzw. `130m` (ohne), siehe [Installation](installation.md#hinter-einem-reverse-proxy).

## Viele gleichzeitige Anfragen { #last }

Ein Haushalt hat 2–6 Benutzer, ein Kleinbetrieb 10–20. Ein Benutzer löst selbst schon mehrere Anfragen gleichzeitig aus (die Ablage öffnen sind 6–10), dazu kommen WebDAV-Programme, Pakete und Skripte. **100 gleichzeitige Anfragen** – etwa 10–15 Personen, die im selben Moment klicken – sind die realistische Obergrenze; dafür ist Ablago ausgelegt und wird regelmäßig gemessen (Lasttest in drei Stufen). Was welches Gerät verkraftet, steht unter [Was Ablago verkraftet](verkraftet.md); selbst messen kannst du mit dem [Lasttest](lasttest.md). Mehr kommt im Betrieb kaum vor, etwa bei einem falsch eingestellten WebDAV-Programm.

- **Überlastschutz:** Laufen schon **250** Anfragen gleichzeitig (`ABLAGO_MAX_ANFRAGEN`), bekommt jede weitere sofort die Antwort „Ablago ist gerade sehr beschäftigt. Bitte versuche es in ein paar Sekunden noch einmal.“ (HTTP 503 mit `Retry-After: 5`) – statt in einer immer längeren Warteschlange zu hängen, bis Browser und Programme aufgeben. So bleiben Antwortzeiten und Arbeitsspeicher begrenzt, und Ablago erholt sich von selbst, sobald die Last nachlässt. **Angemeldete kommen zuerst:** Die Grenze zählt für sie nur Anfragen von Angemeldeten; eine Flut von Anfragen ohne Anmeldung nimmt ihnen keinen Platz weg. Bis zur Hälfte mehr (bei 250 also bis 375) lässt Ablago sie kurz warten, statt sie abzuweisen. Anfragen ohne Anmeldung weichen schon, sobald drei Viertel der Plätze belegt sind; ein kleiner Rest (4 %) bleibt ihnen, damit man sich auch dann noch anmelden kann. Die Gesundheitsprüfung des Containers wird nie abgewiesen. Greift der Schutz, steht höchstens einmal je Minute „Überlast: …“ im [Protokoll](fehlersuche.md#protokoll) – als Hinweis mit der Zahl der Abweisungen, nicht als Fehler; die einzelnen Anfragen mit 503 erscheinen dort nicht mehr.
  - **Je IP-Bereich:** Anfragen **ohne Anmeldung** (etwa die Anmeldeseite oder Abrufe von außen) belegen je IP-Bereich (IPv4 /24, IPv6 /64) höchstens **10 %** der Plätze (mindestens 10) und alle zusammen höchstens **75 %**. Ein Viertel bleibt immer für angemeldete Personen frei. Schickt eine fremde Adresse viele langsame Anfragen, bekommt nur sie 503, deine Familie kommt weiter hinein. Als angemeldet zählt eine Anfrage nur, wenn Ablago ihre Sitzung oder ihren Schlüssel geprüft hat. Unbekannte Angaben (etwa nach einem Neustart) prüft Ablago gleich beim Eingang, je IP-Bereich höchstens eine zur gleichen Zeit; weitere und gefälschte zählen wie ohne Anmeldung. So kann eine fremde Adresse mit vielen gefälschten Angaben das Prüfen für deine Familie nicht blockieren. Anfragen mit Anmeldung aus einem öffentlichen IP-Bereich belegen höchstens die Hälfte der Plätze; aus dem Heimnetz gilt für sie nur die gemeinsame Grenze. Anfragen ohne geprüfte Anmeldung müssen ihren Inhalt innerhalb von 60 Sekunden ganz senden, sonst trennt Ablago die Verbindung (WebDAV ausgenommen; ein langer Download ist davon nicht betroffen). Im Protokoll steht dann „Überlast: ein IP-Bereich hat seinen Anteil … ausgeschöpft“ mit dem gekürzten Bereich (IPv6 auf /48).
  - Damit das wirkt, muss Ablago die echte Adresse kennen: Hinter einem Reverse-Proxy muss er `X-Forwarded-For` setzen und Ablago ihm vertrauen (`ABLAGO_TRUST_PROXY`, siehe [Hinter einem Reverse-Proxy](installation.md#hinter-einem-reverse-proxy)). Sonst kommen alle Anfragen scheinbar von der Adresse des Proxys und teilen sich einen Anteil.
  - Laufen mehrere Prozesse (`ABLAGO_PROZESSE`), gelten Grenze und Anteile je Prozess.
- **Verbindungen zur Datenbank:** höchstens **10** gleichzeitig. Im Lasttest mit 100 gleichzeitigen Anfragen lagen 5, 10 und 20 Verbindungen gleichauf: Der Engpass ist die Rechenzeit, die sich Server und PostgreSQL teilen, nicht die Zahl der Verbindungen. Jede Verbindung kostet PostgreSQL etwa 5–10 MB Arbeitsspeicher. Erst mit deutlich mehr Kernen (oder PostgreSQL auf einem eigenen Rechner) können mehr helfen: `ABLAGO_DB_VERBINDUNGEN` (2–100; PostgreSQL erlaubt in der Vorgabe 100 Verbindungen insgesamt). Mit [mehreren Prozessen](#mehrere-prozesse) gilt die Zahl für alle zusammen. Wie lange Abfragen auf eine freie Verbindung warten, zeigt **Werkbank → Datenbank-Anbindung** unter *Auslastung des Servers*. Dazu zählt eine eigene **Verbindung für Sperren** (siehe unten); der Pool für Anfragen und Arbeit hat eine weniger (in der Vorgabe 9).
- **Sperren auf einer eigenen Verbindung:** Zeitpläne (Papierkorb, Fristen, Notfallkontakte …), das Installieren von Paketen, Eingangsordner, Postfächer und das Lebenszeichen nehmen Sitzungssperren in PostgreSQL. Vorher hielt jede davon eine Verbindung aus dem Pool fest, solange ihre Arbeit lief – trafen viele Zeitpläne zur selben Sekunde zusammen, war der Pool voll, jede Arbeit wartete auf eine Verbindung, und Ablago hing still. Jetzt laufen alle Sperren eines Prozesses über **eine** eigene Verbindung; die Arbeit selbst hält keine fest. Reißt diese Verbindung ab, warnt das Protokoll („Verbindung für Sperren abgebrochen“), laufende Arbeit läuft weiter, und Ablago baut sie neu auf. Die Zeitpläne beginnen außerdem gestreut (fester Versatz je Zeitplan), nicht alle zur selben Sekunde.
- **Warten mit Zeitgrenze:** Wartet eine Anfrage länger als **10 Sekunden** auf eine freie Verbindung, steht im Protokoll „Anfragen warten lange auf eine freie Verbindung zur Datenbank“ mit der Zahl belegter, reservierter und wartender Verbindungen und den laufenden Sperren. Nach **30 Sekunden** bricht sie ab und bekommt 503 („Ablago ist gerade beschäftigt“) statt endlos zu warten. **Werkbank → Systemzustand** zeigt bei den Verbindungen, wie viele gerade belegt und reserviert sind und welche Sperren laufen.
- **Gesundheitsprüfung mit Datenbank:** `/api/gesundheit` (und damit der Docker-Healthcheck) prüft die Datenbank mit einer kurzen Abfrage (höchstens 5 Sekunden, Ergebnis 5 Sekunden zwischengespeichert). Ist keine Verbindung frei oder antwortet die Datenbank nicht, meldet sie 503 mit `"zustand": "datenbank"` – der Container gilt dann als *unhealthy*. Dabei steht, wo es hakt: `"datenbank": "antwortet-nicht"` (keine Verbindung frei oder keine Antwort in der Zeitgrenze – Ablago hängt) oder `"abgewiesen"` (die Datenbank lehnt die Verbindung ab – sie ist aus oder nicht erreichbar), dazu `seit` (Zeitpunkt) und `dauerS` (Sekunden). Mehr nicht: kein Fehlertext, keine Adresse, keine Version – die Antwort sieht jeder, der die Adresse kennt. Was zu tun ist: [Ablago lädt nicht oder bleibt schwarz](was-ist-passiert.md#laedt-nicht).
- **Schwere Arbeit** wie PDF-Bearbeitung und große Exporte läuft in eigenen [Arbeitern](speicherplatz.md#arbeiter-fur-pdf-und-exporte), damit andere Benutzer nicht warten.
- **Menschen haben Vorrang**: Arbeit im Hintergrund – die Arbeiter, der Paket-Läufer (z. B. Texterkennung) und die Programme, die Ablago startet (`pdftoppm`, `qpdf` …) – läuft mit niedrigerer Priorität (nice 10, einstellbar mit `ABLAGO_HINTERGRUND_NICE`, `0` = aus); Anfragen von Menschen und PostgreSQL bekommen die Kerne zuerst. Erlaubt der Container das nicht, läuft alles mit normaler Priorität weiter und das [Protokoll](fehlersuche.md#protokoll) sagt es einmal.
- **Mehrere Prozesse** ([unten](#mehrere-prozesse)): Mehrere Prozesse beantworten die Anfragen gemeinsam und nutzen so mehrere Kerne. Ohne `ABLAGO_PROZESSE` nimmt Ablago von selbst 2, wenn der Container mindestens 4 Kerne und 8 GB Arbeitsspeicher darf – bei beiden Images.
- Die aktuellen Werte von `ABLAGO_PROZESSE`, `ABLAGO_ARBEITER`, `ABLAGO_DB_VERBINDUNGEN` und `ABLAGO_MAX_ANFRAGEN` und woher sie stammen, zeigt **Werkbank → Systemzustand**; wird etwas knapp, nennt der Hinweis dort die Variable, die helfen kann ([Einstellungen und Engpässe](speicherplatz.md#einstellungen-und-engpasse)).
- Der **Anmeldeschutz** zählt auch unter Last jeden Fehlversuch; eine abgewiesene Anmeldung (503) prüft kein Passwort und zählt darum nicht.
- **Passwortprüfungen:** Jede Prüfung eines Passworts (Anmelden, erneute Bestätigung, Passwort ändern) kostet mit scrypt bewusst Rechenzeit – auf einem kleinen NAS etwa **265 ms** und 16 MB Arbeitsspeicher. Je Prozess laufen höchstens **2** gleichzeitig; weitere warten kurz in einer Schlange. Warten schon **50**, bekommt jede weitere Anmeldung sofort „Gerade melden sich sehr viele an …“ (HTTP 503 mit `Retry-After: 5`) – für bekannte und unbekannte Adressen gleich, und ohne als Fehlversuch zu zählen. So bindet eine Welle von Anmeldeversuchen nicht mehr Rechenzeit als nötig, und Dateien und andere Anfragen laufen weiter.

### Mehrere Prozesse { #mehrere-prozesse }

Ablago beantwortet Anfragen mit Node.js in **einem** Faden je Prozess. Mit einem Prozess arbeitet für die Anfragen also ein Kern, auch wenn der Server mehr hat. Mit `ABLAGO_PROZESSE` beantworten mehrere Prozesse die Anfragen gemeinsam:

| Wert | Bedeutung |
| --- | --- |
| nicht gesetzt | wie `auto`, bei beiden Images |
| `1` | ein Prozess |
| `2` bis `16` | so viele Prozesse |
| `auto` | **2 Prozesse**, wenn der Container mindestens **4 Kerne** und **8 GB** Arbeitsspeicher darf, sonst 1 (vorher Kerne − 1, höchstens 2). Gezählt wird die Grenze des Containers (`cpus`, `mem_limit`), sonst der Rechner |

**Vorgabe:** Ablago wählt ohne `ABLAGO_PROZESSE` selbst – mit mindestens 4 Kernen und 8 GB zwei Prozesse, sonst einen (Raspberry Pi, kleine NAS). Beide Images folgen derselben Regel. Wie viel Ablago nutzen darf, bestimmst du über die Grenzen des Containers: Wer ihn auf 2 Kerne (`cpus: 2`) oder 4 GB (`mem_limit: 4g`) begrenzt, bekommt einen Prozess. Ohne Arbeit liegen beide Prozesse bei 0 % Rechenzeit. Auf dem NAS des Maintainers (6 Threads, 16 GB) brachte der zweite Prozess in der Stufe klein 697 statt 497 Anfragen je Sekunde und verschob die Belastungsgrenze von 250 auf 450 gleichzeitige Anfragen; der Arbeitsspeicher stieg von höchstens 1,8 auf knapp 3 GB zusammen. **Zurück zu einem Prozess:** `ABLAGO_PROZESSE=1` in der Compose-Datei. Was gewählt ist und warum, zeigt **Werkbank → Systemzustand** („automatisch: 6 Kerne, 16 GB → 2 Prozesse“ bzw. „Grenze des Containers: 2 Kerne, 16 GB → 1 Prozess“) und das Protokoll beim Start.

**Image `dms` mit eigener Datenbank:** Zwei Prozesse öffnen zusammen 14 statt 10 Verbindungen zur Datenbank (siehe unten). Hast du `ABLAGO_DB_VERBINDUNGEN` gesetzt, wählt `auto` nur so viele Prozesse, wie diese Zahl trägt – Prozess 1 braucht 6, jeder weitere 2: Unter 8 bleibt es bei einem Prozess, und **Werkbank → Systemzustand** sagt es („(begrenzt durch ABLAGO_DB_VERBINDUNGEN)“). Die Pools aller Prozesse zusammen bleiben so unter dieser Zahl. Teilt sich deine Datenbank die Verbindungen mit anderen Programmen, setze `ABLAGO_DB_VERBINDUNGEN` auf das, was Ablago davon haben darf. **Beim Aktualisieren:** Auf einem Rechner mit mindestens 4 Kernen und 8 GB, dessen Container nicht begrenzt ist, läuft Ablago danach mit zwei Prozessen – rund 1 GB mehr Arbeitsspeicher unter Last. Wer das nicht will: `ABLAGO_PROZESSE=1`.

**Mehr als 2** nimmt `auto` vorerst nicht: Auf einem NAS mit 6 Threads wurde mit 4 Prozessen nur der Median schneller, die langsamen Anfragen (p95) beim Speichern nicht – mit PostgreSQL im selben Container wie in einem eigenen; die Belastungsgrenze sank sogar, und der Arbeitsspeicher stieg auf 3,5 GB (mit Speichern 5,8 GB). Bis eine Messung zeigt, dass mehr hilft, bleibt es bei 2 (mit `dms-komplett` auch später höchstens 2, weil sich dort Ablago und PostgreSQL die Kerne teilen). Eine feste Zahl (z. B. `ABLAGO_PROZESSE=4`) gilt weiter, wie sie ist. Für einen Haushalt, einen Raspberry Pi oder ein kleines NAS bleibt es bei einem Prozess – dort bringt ein zweiter nichts, kostet aber Arbeitsspeicher. Messwerte unter [Was Ablago verkraftet](verkraftet.md).

So arbeiten die Prozesse zusammen:

- Ein schlanker **Hauptprozess** startet die Prozesse, verteilt die Verbindungen reihum auf sie und startet einen abgestürzten Prozess nach 1 Sekunde neu (bei wiederholtem Absturz mit wachsender Pause bis 1 Minute). Anmeldungen bleiben dabei erhalten; sie stehen in der Datenbank.
- **Prozess 1 leitet:** Er zeigt beim Start die Seite „Ablago startet …“, bringt die Datenbank auf den neuen Stand und erledigt die gesamte **Arbeit im Hintergrund** – Texterkennung, Vorschaubilder, Zeitpläne, Automatisierungen, den Paket-Läufer (genau einmal), Eingangsordner, Postfächer, Sicherung und Wiederherstellung. Daneben beantwortet er Anfragen wie alle anderen. Die übrigen Prozesse starten erst, wenn er bereit ist.
- **Wartungsmodus, Anmeldeschutz, Werkbank-Aufträge** und Einstellungen gelten in allen Prozessen (spätestens nach wenigen Sekunden). Die Sperre gegen ein Downgrade hält Ablago an wie mit einem Prozess. Die Gesundheitsprüfung des Containers bleibt unverändert, der Befehl `dms` im Container funktioniert wie bisher.
- **Arbeitsspeicher:** Jeder Prozess braucht eigenen Arbeitsspeicher. Im Leerlauf sind es rund 250–300 MB je Prozess, unter Last deutlich mehr: Node.js räumt Speicher erst nach und nach auf. Plane je Prozess rund **1 GB** ein und passe `mem_limit` an (`auto` nimmt zwei Prozesse erst ab 8 GB); der Hauptprozess selbst braucht nur rund 40 MB. Damit nicht jeder Prozess so tut, als hätte er den Container allein, begrenzt Ablago die Halde von Node.js in jedem Prozess: in den weiteren Prozessen (Prozess 2 und folgende) auf 60 % ihres Anteils, 1–1,5 GB, in Prozess 1 auf 512 MB mehr, weil er zusätzlich die Arbeit im Hintergrund erledigt (1,5–2 GB). Im Lasttest brauchte ein weiterer Prozess so rund 720 statt 1.050 MB; auf einem NAS wuchs Prozess 1 ohne Grenze bei `groß` mit Speichern auf 2,6 GB (Halde 2,3 GB), Prozess 2 mit Grenze nur auf 1,3 GB. Der Hauptprozess bleibt ohne Grenze, beide Werte stehen beim Start im Protokoll (`haldeLeiterMb`, `haldeMb`). Wer selbst `--max-old-space-size` in `NODE_OPTIONS` setzt, behält seinen Wert. Zwischenspeicher für die PDF-Anzeige, Seitenbilder und gestempelte WebDAV-Fassungen teilen sich die Prozesse: Zusammen belegen sie höchstens so viel wie mit einem Prozess.
- **Abstürze** eines Prozesses zählt der Hauptprozess (mit Nummer und Code bzw. Signal); der [Lasttest](lasttest.md) zeigt sie je Durchgang, zusammen mit den Fehlerarten (z. B. abgebrochene Verbindungen).
- **Wann es sich lohnt:** Erst mit freien Kernen. Auf einem Rechner mit 2 Kernen (Ablago, PostgreSQL und die Last teilen sie) war ein zweiter Prozess in der Stufe mittel langsamer als einer; in der Stufe groß verschob er die Grenze von 100 auf 150 gleichzeitige Anfragen. Darum nimmt `auto` unter 4 Kernen einen Prozess. Einzelheiten: Entwicklerhandbuch → Leistung.

**Verbindungen zur Datenbank – für alle zusammen:** `ABLAGO_DB_VERBINDUNGEN` gilt für **alle Prozesse zusammen** (vorher je Prozess). Prozess 1 bekommt zuerst 4 Verbindungen vorab – eine davon für seine Sperren, die übrigen für seine Arbeit im Hintergrund (vorher hielt er 3 davon dauerhaft für Sperren); den Rest teilen sich alle Prozesse gleich (jeder weitere mindestens 2, Prozess 1 insgesamt mindestens 6). Ohne die Variable sind es 10 wie bisher mit einem Prozess und je weiteren Prozess 4 mehr (2 Prozesse 14: Prozess 1 hat 9, Prozess 2 hat 5; 4 Prozesse 22 statt bisher 40). Ist die Zahl zu klein für die Prozesse, hebt Ablago sie auf das Mindestmaß an; wäre sie mehr, als die Datenbank erlaubt (`max_connections`, abzüglich 10 für andere), kürzt Ablago sie – beides steht im Protokoll.

**Warum zusammen:** Mehr Verbindungen machen eine Datenbank, die sich die Kerne mit Ablago teilt, nicht schneller. Laufen mehr Abfragen gleichzeitig, als PostgreSQL Kerne hat, wartet jede länger auf Rechenzeit und auf Sperren anderer – das trifft gerade das Speichern. Mit 4 Prozessen öffnete Ablago bisher 40 Verbindungen, auf einem NAS mit 6 Threads.

**Beim Aktualisieren:** Mit einem Prozess ändert sich nichts. Wer mehrere Prozesse **und** `ABLAGO_DB_VERBINDUNGEN` gesetzt hat, bekommt jetzt diese Zahl für alle zusammen statt je Prozess. Für das bisherige Verhalten den Wert mit der Zahl der Prozesse malnehmen (z. B. 3 Prozesse mit 20 je Prozess: `ABLAGO_DB_VERBINDUNGEN=60`).

**Was je Prozess gilt:** `ABLAGO_MAX_ANFRAGEN` und `ABLAGO_ARBEITER` gelten **je Prozess**. Die Vorgabe der Arbeiter teilt sich auf die Prozesse auf (mindestens 1 je Prozess), damit zusammen nicht mehr Fäden rechnen als mit einem Prozess. **Werkbank → Systemzustand** zeigt die Werte mit „je Prozess, zusammen …“ bzw. bei den Verbindungen die Aufteilung („zusammen für 2 Prozesse: Leiter 9, jeder weitere 5“) und darunter eine Zeile je Prozess mit Arbeitsspeicher, Rechenzeit, Wartezeit und laufenden Anfragen. Wo es unter Last hakt – Warten auf Verbindungen, Sperren, Rechenzeit von PostgreSQL und Ablago, Neustarts und Arbeitsspeicher je Prozess –, zeigt der [Lasttest](lasttest.md) je Durchgang.

### Beenden und Neustart { #beenden }

Mit **SIGTERM** oder **SIGINT** (z. B. `docker stop`, Strg+C) beendet sich Ablago geordnet: offene Anfragen zu Ende, Hintergrundarbeit anhalten, Datenbank-Verbindungen schließen. Dafür nimmt sich jeder Prozess **höchstens 7 Sekunden** – auch mit nur einem Prozess unter den 10 Sekunden von `docker stop`. Hängt ein Schritt länger (etwa eine Anfrage, die nicht fertig wird), beendet sich der Prozess selbst und schreibt ins Protokoll, wo es hing („Beenden: nach 7 s noch nicht fertig – hängt bei …“). Dabei enden **alle** seine Prozesse:

- Der **Paket-Läufer** und bei `ABLAGO_PROZESSE` die **weiteren Prozesse** enden selbst, sobald die Verbindung zu ihrem Elternprozess abreißt – auch wenn der abstürzt oder hart beendet wird.
- **Programme**, die Ablago startet (`pdftoppm`, `qpdf`, Ghostscript, Texterkennung …), beendet Ablago mit sich, nach dem geordneten Beenden ebenso wie nach einem Absturz.
- Nur ein **SIGKILL** (`kill -9`) lässt Ablago keine Zeit dafür; im Container endet dann ohnehin alles mit dem Container.

**`docker stop`:** Docker schickt SIGTERM und nach 10 Sekunden (Vorgabe) SIGKILL. Im Image `dms` empfängt Node.js das Signal selbst (Prozess 1); in `dms-komplett` reicht `tini` es an das Start-Skript, das erst Ablago und dann PostgreSQL beendet. Mit mehreren Prozessen (`ABLAGO_PROZESSE`) wartet der Hauptprozess **bis zu 8 Sekunden** auf sie – unter den 10 Sekunden von `docker stop`. Ist ein Prozess bis dahin nicht fertig, beendet ihn der Hauptprozess selbst hart und schreibt das ins Protokoll („Beenden: Prozess … nach 8 s noch nicht beendet“); Docker muss dafür nicht eingreifen. Eine längere Wartezeit des Containers (`stop_grace_period`) ist deshalb für Ablago selbst nicht nötig; nur `dms-komplett` braucht sie für PostgreSQL (siehe [Installation](https://help.ablago.app/installieren/aktuell/komplett/)).

## Schnittstelle

`/api/v1` für andere Programme (API-Schlüssel), Beschreibung unter `/api/openapi.json`. Die Oberfläche selbst nutzt interne Adressen unter `/api/…`, die sich ändern dürfen.

## Hilfe ohne Internet

Das Image bringt die Handbücher seiner Version mit, auf Deutsch und Englisch: Startseite, Wie komme ich an ein DMS?, Benutzer-, Administrator- und Entwicklerhandbuch, erreichbar unter `/hilfe/` der eigenen Installation (z. B. `http://<NAS>:8080/hilfe/`, auf Englisch unter `/hilfe/en/`), ohne Anmeldung und schon im Einrichtungsassistenten. Das Fragezeichen neben einer Überschrift und die Links auf das Handbuch öffnen diese Version, in der Sprache der angemeldeten Person. Sie kommt ohne Internet aus; nur die Bildschirmfotos fehlen – an ihrer Stelle steht ein Link auf dieselbe Seite online. Im Fuß jeder Seite geht es zur Online-Hilfe und zur neuesten Version.

**Lieber mit Bildern?** Unter **Werkbank → E-Mail und Adresse** schaltet [Hilfe online öffnen](installation.md#hilfe-online-offnen) für die ganze Installation um: Fragezeichen, Assistent, Tipps und Rundgänge öffnen dann die Online-Hilfe auf help.ablago.app, mit Bildschirmfotos. Vorgabe ist aus. Das eingebaute Handbuch bleibt trotzdem erreichbar, über den Link **Eingebautes Handbuch öffnen** neben dem Schalter (`/hilfe/?eingebaut`); im Einrichtungsassistenten gilt die Einstellung noch nicht.

**Bilder ohne Internet?** Darunter lädt der Abschnitt [Handbuch mit Bildern](installation.md#handbuch-mit-bildern) die Bildschirmfotos einmal nach – heruntergeladen von GitHub oder als Datei hochgeladen. Danach zeigt das eingebaute Handbuch sie an jedem Arbeitsplatz, solange die Version passt. Jedes Release hängt dafür `hilfe-mit-bildern.tar.gz` mit Prüfsumme an.

## Module

Jede Zeile im [Protokoll](fehlersuche.md#protokoll) gehört zu einem Modul. Für jede Anfrage an den Server schreibt Ablago eine Zeile mit Methode, Pfad, Status, Dauer und Datenbankzugriffen – im Modul des Bereichs, zu dem die Anfrage gehört (z. B. `ablage` für Mappen). Anfragen, die nur lesen – auch Vorschauen, Zählungen und Testläufe, die die Oberfläche per POST schickt –, stehen nur auf Stufe `debug`, also nur im Debug-Modus.

Im Filter von **Werkbank → Protokoll** stehen alle Module mit ihrem Namen: oben die mit Einträgen, darunter kursiv in der Gruppe **Ohne Einträge** die, zu denen gerade nichts im Protokoll steht. Tippe in das Feld, um ein Modul zu suchen.

| Name im Filter | Modul | Was |
| --- | --- | --- |
| System | `system` | Start, Einstellungen, Debug-Modus |
| Anfragen (HTTP) | `http` | Anfragen, die zu keinem anderen Modul gehören (z. B. Seiten der Oberfläche) |
| Benutzerkonten und Anmeldung | `konto` | Anmeldung, **Anmeldeschutz** (gesperrte Konten und IP-Adressen), Sitzungen, Benutzer, Rollen, Vertretung |
| Ablage | `ablage` | Mappen anlegen, ändern, löschen; Ansichten, Papierkorb, Notizen, Aufgaben |
| Dokumente | `dokumente` | Hochladen, Anzeigen, Löschen |
| Werkbank | `werkbank` | Mappentypen, Pakete, Lasttest-Daten, Einstellungen, Versionsabgleich |
| Datenschutz | `datenschutz` | Auskünfte, Abruf-Links, Löschkonzept |
| Texterkennung | `texterkennung` | abgeschlossen, ausgelassen, fehlgeschlagen, neu gestartet, abgebrochen; Einstellungen |
| Dateien umwandeln | `umwandlung` | Fassungen aus Paketen (z. B. TIFF → PDF) |
| Archivfassung | `archivfassung` | PDF/A aus Paketen |
| Vorschaubilder | `vorschau` | Vorschaubilder erzeugen |
| Datenbank | `datenbank` | Migrationen, Verbindung, lange Zugriffe |
| E-Mail | `mail` | Versand und Fehler beim Versand |
| Sicherung | `sicherung` | Sicherung, Notfallblatt, Wiederherstellung und Probe |
| Ereignisse | `ereignisse` | Verteilen von Ereignissen an Pakete und Automatisierungen |
| Automatisierungen | `automatisierung` | Läufe der Automatisierungen |
| Pakete | `pakete` | Paket-Läufer und Code der Pakete: Ausgaben, Fehler, Abstürze, aufgegebene Ereignisse |

Anmeldung und Anmeldeschutz bleiben bewusst in einem Modul: Eine Sperre ergibt sich aus Fehlversuchen bei der Anmeldung – wer nach einer Sperre sucht, sieht beides zusammen.

## Wo was steht

| Was | Wo |
| --- | --- |
| Protokoll dauerhaft | Container-Logs: `docker logs <app-container>` |
| Protokoll der letzten 24 Stunden | Werkbank → Protokoll |
| Lange Datenbankzugriffe | Werkbank → Datenbank-Anbindung (Tabelle `langlaeufer`) |
| Datenbank sichern | am besten über **Werkbank → Sicherung**; zusätzlich mit zwei Containern `docker exec <db-container> pg_dump -U dms dms > dms.sql`, bei dms-komplett `docker exec <container> pg_dump -h 127.0.0.1 -U dms dms > dms.sql` |
| Dateien sichern | Ordner `files` aus der Compose-Vorlage |

## Versionen und Aktualisierung

Das Image enthält Node.js, Alpine Linux und alle Bibliotheken; aktualisiert wird durch Neuziehen von `ghcr.io/motom001/dms:stabil` und Neustart (siehe [Welches Image-Tag?](aktualisieren.md#image-tag)). `:stabil` wandert einmal pro Woche (dienstags früh) auf die neueste geprüfte Version, dringende Fehlerbehebungen (Label `sofort-stabil`) gleich nach dem Release; `:main` bekommt jeden Stand sofort.

- **Zwei Container (empfohlen):** PostgreSQL ist ein eigenes Image (`postgres:18`): kleinere Versionen (18.x) durch Neuziehen, unabhängig von Ablago.
- **dms-komplett:** PostgreSQL (Alpine-Paket) steckt im Image `ghcr.io/motom001/dms-komplett` und kommt mit dessen Updates. Beide Images werden bei jeder Änderung und mindestens jede Woche neu gebaut, mit den Alpine-Paketen vom selben Tag (Tag `main`); feste Versionsnummern bekommen neue Alpine-Pakete mit dem nächsten Release, `:stabil` mit der nächsten stabilen Version (einmal pro Woche).
- Ein Wechsel der Hauptversion (z. B. 17 → 18) braucht in beiden Fällen eine Sicherung und Wiederherstellung, siehe [Wachsen und umziehen](wachsen.md#neue-hauptversion-von-postgresql).

Der Versionsabgleich in der Werkbank fragt nur auf Knopfdruck (von selbst einmal am Tag nur mit einer eingeschalteten [Automatisierung „Neue Version verfügbar“](automatisierungen.md#neue-version), und dann nur GitHub nach der stabilen Version): GitHub für den Stand von Ablago, [endoflife.date](https://endoflife.date) für Node.js, PostgreSQL und Alpine, die npm-Registry für die Bibliotheken. Er trennt, was du **selbst aktualisierst** (Ablago-Image, bei zwei Containern PostgreSQL), von dem, was **mit Ablago kommt** (Node.js, Alpine, Bibliotheken – bei dms-komplett auch PostgreSQL). Für Ablago selbst ist die Vergleichsgröße die stabile Version – das Release, das auf GitHub „Latest“ heißt und mit `:stabil` im Wochentakt wandert; die Releases dazwischen sind nicht „Latest“.

Die Entscheidungen hinter dem Aufbau stehen in [entscheidungen.md](entscheidungen.md).
