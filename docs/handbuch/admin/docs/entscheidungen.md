# Entscheidungen

Kurz festgehalten, damit spätere Änderungen wissen, warum etwas so ist.

## Fachmodell

- **Mappe als einziges Grundkonzept.** Vertragspartner, Vertrag, Rechnung, Gegenstand sind Mappen unterschiedlicher Mappentypen. Ein Mappentyp definiert Felder; eine Mappe speichert Werte je Feldschlüssel.
- **Verweise statt Ablageort.** Zusammenhänge entstehen über Verweisfelder (Rechnung → Vertrag → Vertragspartner). Rückverweise werden nicht gepflegt, sondern abgeleitet.
- **Zwei Verweisarten.** *Zugehörigkeit* („gehört zu“) zählt später bei „alles zu X“ und bei Auswertungen mit; *Bezug* (z. B. Aussteller) ist nur eine Verknüpfung. So landet bei „alles zum Haus“ nicht jede Rechnung desselben Handwerkers.
- **Hierarchie über Verweis auf den eigenen Mappentyp.** Haus → Heizung → Wärmepumpe braucht keine Sonderlogik.
- **Feste Kennungen der Felder.** Die Bezeichnung eines Feldes ist änderbar, die Kennung nach dem ersten Speichern nicht – gespeicherte Werte und spätere API-Abgleiche bleiben gültig.
- **Entfernte Felder löschen keine Werte.** Die Werte bleiben an der Mappe und werden als „Werte ohne Felddefinition“ angezeigt.
- **Definitionsänderungen machen Mappen nicht stillschweigend ungültig.** Passt eine Mappe nicht mehr (neues Pflichtfeld, entfernter Auswahlwert), wird sie markiert; korrigiert wird beim nächsten Speichern.

## Technik

- **PostgreSQL** statt SQLite: JSON-Felder mit Index, Volltextsuche mit deutscher Wortstammbildung, Row-Level-Security für die Trennung von Haushalten, parallele Schreibzugriffe.
- **`haushalt_id` in jeder Tabelle** von Anfang an. Eine Installation ist ein Haushalt (im Code *Mandant*); seine Id steht seit 0.24 in der Datenbank-Anbindung.
- **Verweise zusätzlich in einer eigenen Tabelle** (`verweise`): schnelle Rückverweise und Löschschutz in der Datenbank selbst.
- **SQL-Migrationen als Dateien, kein ORM.** Die offene Frage „Prisma oder Drizzle“ ist damit vertagt, nicht entschieden: Für das generische Mappenmodell (JSON-Werte, dynamische Felder) bringt ein ORM wenig, und reines SQL bleibt am leichtesten nachvollziehbar und portierbar. Migrationen laufen beim Start in einer Transaktion.
- **Ein Image** für Server und Oberfläche (modularer Monolith): `dms` mit eigenem Datenbank-Container (empfohlen) und `dms-komplett` mit PostgreSQL im selben Container, für Oberflächen und Anbieter mit nur einem Container.

## Anmeldung

- **Einrichtungsassistent mit Einrichtungscode** (#119, zuvor: erster Aufruf ohne Code). Der Code steht im Protokoll des Containers und in `/data/geheim/EINRICHTUNGSCODE`; er schützt die Einrichtung und den Datenbanktest (der sonst Rechner im Netz abfragen könnte). Versuchsweise – ob der Code den Einstieg zu umständlich macht, zeigt die Rückmeldung aus der Praxis. App-Stores schalten den Code mit `ABLAGO_EINRICHTUNGSCODE=aus` ab (#176): Bis zur Einrichtung gilt dann das Heimnetz als vertrauenswürdig. Durchgesetzt wird das seit #1359 – ohne Code geht die Einrichtung nur aus privaten Netzen (dieselbe Prüfung wie beim Notfallzugang, mit `ABLAGO_TRUST_PROXY`). Seit #1965 gilt das für alle Docker- und NAS-Installationen: aus dem Heimnetz kein Code, von außerhalb weiterhin Pflicht; `ABLAGO_EINRICHTUNGSCODE=immer` verlangt ihn wie früher auch im Heimnetz. Grund: Der Code war für viele die erste Hürde, obwohl die Gefahr vor allem von außen kommt. Seit #1593 braucht die Einrichtung in den ersten 5 Minuten nach jedem Start auch von außen keinen Code (`ABLAGO_EINRICHTUNGSFENSTER`); wer später kommt, startet neu. Seit #2265 gilt das Fenster für den Beginn: Der Browser, der darin anfängt, bekommt einen Ausweis für diese Sitzung (mit dem Code signiert, höchstens zwei Stunden, nach der Einrichtung wertlos) und richtet damit zu Ende ein. Abgewogen: Neue Hostnamen stehen sofort in den Certificate-Transparency-Logs und werden binnen Minuten aufgerufen, aber Scanner suchen bekannte Lücken und klicken keinen Assistenten durch. Käme doch jemand zuvor, sähe man es sofort und würfe den noch leeren Container weg. Das Suchen im Protokoll war dagegen für jede Einrichtung von außen eine echte Hürde. Dazu lässt sich der Code weitergeben: als eigener Wert in `ABLAGO_EINRICHTUNGSCODE` (mindestens 12 Buchstaben und Ziffern), vorab als Datei oder als Link mit dem Code im Fragment (`#einrichtungscode=…`, nie in Server- oder Proxy-Protokollen). Seit #2599 spielt es keine Rolle mehr, woher eine Anfrage kommt: Ein Heimnetz lässt sich hinter Proxys und Docker-Netzen nicht zuverlässig erkennen, also baut keine Funktion mehr darauf auf. Für alle gelten die ersten 5 Minuten ohne Code, danach der Code; `aus` aus älteren Vorlagen gilt wie die Vorgabe.
- **Datenbank-Anbindung als Datei unter `/data/geheim`**, führend vor `ABLAGO_DATABASE_URL` (#119): So lässt sich das Ablago ohne Bearbeiten von Umgebungsvariablen in Betrieb nehmen; ohne erreichbare Datenbank startet es im Einrichtungsmodus und danach im selben Prozess das eigentliche Ablago.
- **Mandant statt Haushalt** in Oberfläche und Handbuch (#119; seit 0.73 hieß es wieder „Haushalt“, #305; seit 04.11.2026 neutral „Ablage“ – „Name deiner Ablage“, „Ablage-Id“ –, #700), damit Ablago zu Hause wie im Betrieb passt. Intern heißt es weiter `haushalt_id`; ein Umbau brächte keinen sichtbaren Nutzen. Frische Installationen nutzen den Mandanten, den die erste Migration anlegt (mit Designs und Einstellungen).
- **Administratoren arbeiten nicht in der Ablage:** Der Assistent legt deshalb gleich einen ersten normalen Benutzer an. *(Bis #818; heute ist Verwalten ein Recht an einer Person, siehe [Wer darf Ablago verwalten?](verwalten.md).)*
- **Systemrollen:** Administrator (Einrichtung, Benutzer) und Mitglied (Ablage) – bis #818; heute gibt es nur noch *Mitglied*. Wer welche Mappen sieht, regeln die [Berechtigungen](berechtigungen.md) (#123).
- **Passwörter** mit scrypt aus Node (keine native Bibliothek), seit #1358 mit N = 2^14, r = 8, p = 5 (gleichwertig zum Mindestwert von OWASP bei 16 MB Speicher). Jeder Hash trägt seine Parameter; schwächere stellt Ablago beim nächsten Anmelden von selbst um, stärkere bleiben. **Sitzungen** als HttpOnly-Cookie, in der Datenbank nur als SHA-256-Hash. Gleiches gilt für Einladungs- und Passwort-Links (Einladung 7 Tage, Zurücksetzen 1 Stunde, jeweils nur einmal nutzbar).
- **Schutz vor fremden Seiten:** Ändernde Anfragen brauchen den Header `X-DMS`, den nur die eigene Oberfläche setzt; dazu `SameSite=Lax`.
- **E-Mail optional:** Ohne SMTP zeigt die Benutzerverwaltung die Links zum Kopieren an.
- **Routen je Fachbereich** in `server/src/<fach>/<fach>.routen.ts`, an einer Stelle zusammengeführt in `server/src/http/routen.ts` (#960), jede mit Zugriffsstufe (offen, angemeldet, admin).

## Ablage

- **Drei Spalten:** Ansichten → Liste → Mappe. Anfangs gab es nur den Eingang und eine Ansicht je Mappentyp; seit 0.10 sind Ansichten frei einzurichten (siehe unten, #38).
- **Eingang** (heute „Zu erledigen“): Mappen, die nicht zur aktuellen Definition passen, beim Ersteller; ohne bekannten Ersteller beim Administrator. Heute ist es die Liste aller offenen Aufgaben, „Passt nicht“ ist eine davon.
- **Indexwerte** (erstellt/geändert am/von) sind feste Spalten, keine Felder eines Mappentyps.

- **Seitenweise statt alles:** Die Oberfläche lädt keine vollständige Mappenliste mehr. Eine Ansicht holt je 100 Mappen, nach Titel sortiert, und beim Scrollen die nächsten; Suche, Zähler und „Zu erledigen“ rechnet der Server. Verweise wählt man über eine Suche statt einer Klappliste.
- **Trefferliste** als Liste von Spaltenkennungen am Mappentyp (`mappentypen.trefferliste`); Systemspalten beginnen mit `_` und kollidieren so nie mit Feldschlüsseln. Kompakt oder Tabelle entscheidet die Breite der Liste selbst (ResizeObserver), nicht die Bildschirmbreite.
- **Sortieren auf dem Server** (wegen des seitenweisen Ladens), leere Werte immer zuletzt; nicht nach Verweisen und langen Texten. Gespeichert je Benutzer und Ansicht in `benutzer_einstellungen`.
- **Passung gespeichert** (`mappen.passt`, `mappen.problem`): Ob eine Mappe zur Definition passt, prüft der Server beim Ändern des Mappentyps für alle Mappen dieses Mappentyps (eindeutige Werte im Arbeitsspeicher statt je Mappe in der Datenbank) und nach dem Speichern für bisher unpassende Mappen desselben Mappentyps.
- **Lange Arbeiten im Hintergrund:** Lasttest-Daten laufen als Auftrag mit Fortschritt, damit ein Reverse-Proxy nicht nach seiner Wartezeit abbricht.

## Register und Dokumente

- **Drei Registerarten** am Mappentyp: Feld-, Dokumenten- und Verknüpfungsregister. Jedes Feld liegt auf genau einem Feldregister; nicht zugeordnete Felder landen automatisch auf dem ersten.
- **Register haben feste Kennungen**, damit Dokumente ihr Register behalten, wenn es umbenannt wird. Ein Dokumentenregister mit Dokumenten lässt sich nicht entfernen.
- **Verknüpfungsregister** zeigen alle Rückverweise oder nur gewählte Quellen (Mappentyp + Verweisfeld).
- **Titel-Vorlage** mit Platzhaltern `{feld}`; Server und Oberfläche nutzen dieselbe Funktion (`titelAus`).
- **Titel gespeichert** (Spalte `mappen.titel`), damit der Server sortieren und seitenweise laden kann. Neu berechnet beim Speichern einer Mappe, beim Ändern des Mappentyps und – weitergereicht über die Verweise – bei Mappen, deren Titel einen geänderten Titel enthält (bei Verweisen im Kreis höchstens sechs Runden). Fehlende Titel berechnet der Server beim Start.
- **Indexwerte im Titel:** `{angelegt}`, `{geaendert}` als Datum in der Zeitzone Europe/Berlin; diese Kennungen sind für Felder gesperrt.
- **Dateien** unveränderlich unter ihrem SHA-256 im Dateiordner, gleicher Inhalt nur einmal; Hinweis beim Hochladen, wenn der Inhalt schon in einer anderen Mappe liegt.
- **Anzeige im Browser nur für PDF und Bilder**, erkannt am Inhalt (nicht an Endung oder angegebenem Typ). Alles andere wird als Download ausgeliefert, mit `nosniff` und einer Sandbox-CSP – eine hochgeladene HTML-Datei kann so keinen Code in der Sitzung ausführen.
- **Löschen einer Mappe** legt sie samt Dokumenten zuerst in den [Papierkorb](papierkorb.md) (#43); erst beim endgültigen Löschen verschwindet eine Datei, sobald kein Dokument mehr auf sie zeigt.

## Designs

- **Farben werden abgeleitet, nicht einzeln gepflegt:** Aus Grundlage, Primär- und Sekundärfarbe entstehen alle CSS-Variablen (`design.ts`). Farben werden bei Bedarf aufgehellt oder abgedunkelt, bis sie auf dem Hintergrund lesbar sind (WCAG 4,5:1, beim Kontrast-Design 7:1).
- **Design je Konto, Schriftgröße je Gerät** (`benutzer_einstellungen` bzw. localStorage). Schriftgrößen skalieren über `--skala`.
- **Eigenes CSS** nur durch Administratoren, ohne `<style>`-Tags; Rettungsweg `?design=standard`.

## Schnittstelle

- **Eigener Namensraum `/api/v1`** mit festen Adressen; intern nutzt er dieselben Funktionen wie die Oberfläche. API-Schlüssel gelten nur dort, nicht an den internen Adressen der Oberfläche.
- **Schlüssel** `dms_…` (240 Bit Zufall), gespeichert nur als SHA-256; sichtbar bleibt der Anfang. Rechte: höchstens die des Benutzers, dazu „nur lesen“ (nur GET). Seit 0.26 (#128) bekommen Administratoren keine Schlüssel mehr: Über die API arbeitet ein normaler Benutzer.
- **OpenAPI aus derselben Tabelle** wie die Routen (`http/api-v1/`), daher immer passend zur installierten Version; die lesbare Seite rendert sie selbst, ohne fremde Bibliothek.

## Betrieb und Fehlersuche

- **Eigenes Protokoll** (`server/src/protokoll/protokoll.ts`) statt Fastify/pino direkt: jede Meldung mit Modul, Benutzer und Anfrage-Kennung (über AsyncLocalStorage), lesbar in den Container-Logs, zusätzlich ein Ringpuffer (24 h, 10.000 Einträge) für die Werkbank. Fastify schreibt über einen pino-kompatiblen Adapter hinein.
- **Live-Anzeige per Abfrage alle zwei Sekunden** statt Server-Sent Events: funktioniert hinter jedem Reverse-Proxy ohne Sonderkonfiguration (nginx puffert SSE sonst).
- **Messung je Datenbankzugriff:** Jede Methode der Repos wird über einen Proxy gezählt und gestoppt (ein Zugriff kann mehrere SQL-Anweisungen umfassen). Die Summe je Anfrage geht im Header `Server-Timing` an die Oberfläche; die übrigen Schritte misst der Browser (Resource Timing). „Netzwerk“ ist dabei eine Näherung.
- **Langläufer** stehen in der Datenbank (Tabelle `langlaeufer`), Schwelle und Aufbewahrung in `einstellungen`. Geschrieben wird gesammelt, höchstens einmal je Sekunde (#615): Unter Last dauern viele Zugriffe länger als die Schwelle, und ein eigenes Schreiben je Langläufer bremste dann zusätzlich. Ein Absturz verliert höchstens die Langläufer der letzten Sekunde; im Protokoll stehen sie trotzdem.
- **Debug-Modus** nur im Arbeitsspeicher und höchstens eine Stunde; nach einem Neustart ist er aus.
- **Als anderer Benutzer anmelden:** eigene Sitzung des Benutzers mit Verweis auf die Vertretung; der Benutzer sieht beim nächsten Mal, wer wann als er agiert hat. Ein manipulationssicheres Protokoll ist bewusst nicht Teil davon (#16).

## Benutzer und Rollen als Mappen (#26, #27)

- **Systemmappentypen** *Benutzer*, *Rolle* und *Post* (bis 0.40 *E-Mail*; Spalte `mappentypen.system`): erweiterbar, nie löschbar. Der Server legt sie beim Start an, falls sie fehlen; heißt schon ein eigener Mappentyp so, bekommt der Systemtyp den Zusatz „(System)“.
- **Systemfelder** (`Feld.system`) sind fest: Kennung, Feldart und Eigenschaften gibt der Server vor, nur Bezeichnung, Hilfetext und Register darf der Administrator ändern.
- **Das Konto ist führend, die Mappe spiegelt es.** Die Mappe eines Benutzers hat dieselbe Id wie sein Konto. Konten melden jede Änderung an Name, E-Mail, Rolle und „aktiv“ an die Mappe; beim Start werden alle Benutzer abgeglichen (auch nach einem Update).
- **Sicherheit:** Die Systemfelder einer Benutzer-Mappe sind in der Ablage nur lesbar – der Server lehnt Änderungen ab. Sonst könnte ein Mitglied die E-Mail-Adresse eines Administrators ändern und dessen Konto über „Passwort vergessen“ übernehmen, oder sich selbst eine Systemrolle geben.
- **Systemrollen** *Administrator* (bis #818) und *Mitglied* sind Rollen-Mappen mit fester Kennung (`mappen.system_kennung`, z. B. `rolle:admin`). Wer sie hat, folgt der Systemrolle des Kontos; sie lassen sich nicht löschen und nicht umbenennen. So hängen die [Berechtigungen](berechtigungen.md) Rechte an Rollen-Mappen, ohne die Anmeldung umzubauen.
- **Zuordnung Benutzer ↔ Rolle** ist das Systemfeld `rollen` der Benutzer-Mappe (Mehrfachverweis). Die Rolle zeigt ihre Benutzer als Rückverweise. Gesetzt wird es nur über die Benutzerverwaltung; ungültige Rollen werden geprüft, bevor sich etwas ändert.
- **Rollen sind Mappen** des Systemmappentyps *Rolle*. Wer sie anlegen, umbenennen und löschen darf, regeln die Berechtigungen an diesem Mappentyp (ohne Regeln: alle). Keine verschachtelten Rollen.
- **Rolle löschen:** erlaubt, auch wenn Benutzer sie haben – deren Zuordnung fällt weg. Verweise aus normalen Feldern (z. B. „verantwortliche Rolle“) verhindern das Löschen wie bei jeder Mappe.
- **Deaktivieren statt löschen:** Wer sich schon angemeldet hat, wird deaktiviert; seine Mappe behält den Namen, der überall kursiv und durchgestrichen erscheint, und Verweise bleiben gültig. Löschen geht nur für nie angenommene Einladungen.
- **Neue Mappen / Löschen erlauben** als Eigenschaft jedes Mappentyps (`erstellen_erlaubt`, `loeschen_erlaubt`); die Oberfläche blendet die Knöpfe aus, der Server prüft es. Beim Mappentyp *Benutzer* ist beides fest aus. *Seit 0.32 (#146) abgelöst: Anlegen und Löschen regeln die Berechtigungen (C, D); fest bleiben nur die Systemregeln für Benutzer-Mappen (seit 0.41, #192, gilt für Post die normale Berechtigung C).*
- Lasttest-Daten und Beispiele lassen die Systemtypen aus.

## Handbuch und Releases (#25)

- **Zwei getrennte Handbücher** (MkDocs Material, je eine eigene Seite mit eigener Suche): Benutzer sollen sich auf ihre Möglichkeiten konzentrieren und nicht in Technik suchen müssen. Sie verweisen aufeinander, statt Inhalte doppelt zu pflegen. Technik und Entscheidungen gehören zum Administratorhandbuch.
- **Deutsche Suche** über das Suchplugin von MkDocs (`lang: de`, mit Wortstammbildung); läuft im Browser, ohne Server.
- **Screenshots werden erzeugt, nicht gepflegt:** Der Workflow *Handbuch* startet Ablago mit leerer Datenbank, legt Beispiele und Lasttest-Daten an und nimmt die Seiten mit Playwright auf (`docs/handbuch/screenshots/aufnehmen.mjs`). So passen die Bilder immer zur Version auf `main`. Die Bilder liegen nicht im Repository.
- **GitHub Pages** über GitHub Actions; Pull Requests bauen nur und legen die Screenshots als Artefakt ab.
- **Changelog = GitHub Releases.** Der Text kommt aus `docs/releases/<tag>.md` oder, falls es die Datei nicht gibt, aus den Commit-Überschriften seit dem vorigen Tag.
- **Release bei neuer Versionsnummer (#34).** Steht auf `main` eine Version in `package.json`, zu der es noch keinen Tag gibt, legt „Prüfen und Image bauen“ nach bestandenen Prüfungen das Image mit Versionsnummer und danach Tag und Release an (`release.yml` als wiederverwendbarer Workflow). Nicht bei jedem Commit: So bleibt die Versionsnummer aussagekräftig, und mehrere Wünsche lassen sich bündeln.
- **Image-Tag im selben Lauf**, weil ein mit dem Workflow-Token angelegter Tag keine weiteren Workflows startet; so braucht es kein zusätzliches Token. Von Hand gepushte Tags und von Hand veröffentlichte Releases funktionieren weiter.
- **Hilfe-Link** im Benutzermenü auf das Benutzerhandbuch, für Administratoren zusätzlich auf das Administratorhandbuch. Seit #1331 steht das Handbuch im Assistenten unten rechts (in der Werkbank das Admin-Handbuch); das Benutzermenü ist nur noch für das eigene Konto.

## E-Mail und Adresse in der Werkbank (#37)

- **Keine Umgebungsvariablen mehr** für E-Mail-Versand und Adresse: gepflegt in der Werkbank, gespeichert in `einstellungen` (`mail`, `adresse`), wirksam ohne Neustart – Konten holen sich den Mailer und die Adresse bei jeder Verwendung (`Betrieb` in `server/src/einstellungen/betrieb.ts`).
- **Ohne gepflegte Adresse** gilt die Adresse der aktuellen Anfrage (`req.protocol` und `req.host`, hinter einem Proxy über `X-Forwarded-*`, siehe unten). Sie steckt im Anfragekontext, damit Konten sie ohne zusätzlichen Parameter finden.
- **Passwort verschlüsselt** (seit #39), nie an die Oberfläche zurück; leeres Feld behält es.
- **Testen mit ungespeicherten Werten:** Prüfen und Testmail nehmen die Werte aus dem Formular, damit man vor dem Speichern sieht, ob es geht.

## Ansichten (#38, #40, #41)

- **Ansicht = gespeicherte Abfrage**: Mappentypen und Bedingungen, die alle zusammen gelten (UND). Bedienbare Filter über der Liste sind bewusst ein späterer Schritt.
- **Baum über `eltern_id`**; eine Ansicht zeigt ihre eigenen Treffer und die aller Nachkommen. Technisch ist jede Ansicht mit eigenen Mappentypen eine **Klausel** (Mappentypen + Filter); eine Ansicht samt Unteransichten ist das ODER ihrer Klauseln – so gibt es keine Doppelten, und Zähler, Suche, Sortierung und seitenweises Laden funktionieren unverändert auf dem Server.
- **Dynamische Werte werden je Abfrage aufgelöst** (heute in Europe/Berlin, aktueller Benutzer, seine Rollen aus der Benutzer-Mappe). Das Repo bekommt nur feste Werte (`Filter`); `shared/src/sichten/aufloesen.ts` übersetzt Bedingungen → Filter, `server/src/repo/pg/sql.ts` Filter → SQL. Dieselben Testfälle laufen im Arbeitsspeicher und gegen PostgreSQL.
- **Ungültige Bedingungen werden ignoriert, nicht ausgewertet**: Ein entferntes Feld leert die Ansicht nicht, die Werkbank markiert es.
- **Umzug ohne Bruch**: Die bisherigen Ansichten je Mappentyp wurden zu verwalteten Ansichten mit der Id des Mappentyps (Migration 013). Lesezeichen `/ablage/<id>` und gemerkte Sortierungen `sortierung:<id>` bleiben gültig. Eine Typ-Id ohne Ansicht zeigt weiter alle Mappen des Mappentyps, damit Links auf Mappen nie ins Leere gehen.
- **`typ:<id>`** liefert alle Mappen eines Mappentyps ohne Bedingungen – für die Auswahl von Verweisen, die Titel-Vorschau und die API. Sonst würde eine Ansicht mit Bedingungen, die zufällig die Id des Mappentyps trägt, die Auswahl einschränken.
- **Benutzer und Rolle** bekommen bei neuen Installationen ihre Ansichten am Ende der ersten Ebene.

## Verschlüsselte Passwörter (#39, #46)

- **Schlüssel als Datei, nie in der Datenbank**: 32 Byte, erzeugt auf Knopfdruck in der Werkbank (`/data/geheim/dms.schluessel`, Rechte 0600, eigenes Volume). In der Datenbank steht nur der Fingerabdruck – so erkennt Ablago einen fehlenden oder fremden Schlüssel und zeigt, welche Werte neu einzugeben sind. Eine Datenbanksicherung allein verrät damit keine Passwörter.
- **AES-256-GCM je Wert** mit eigener Zufallszahl, gespeichert als `dms1$<nonce>:<geheimtext>`; das Präfix erlaubt später ein anderes Verfahren und den Schlüsselwechsel (#47).
- **Kein Geheimtext verlässt den Server**: Jede Antwort läuft durch eine Maske, die verschlüsselte Werte durch `{gesetzt, lesbar}` ersetzt – unabhängig davon, welche Route sie liefert. Klartext gibt es nur einzeln (Auge, protokolliert) oder über die API mit eigenem Recht.
- Ohne Schlüssel lässt sich kein Passwort speichern. Ein Klartext-Passwort aus älteren Ständen (SMTP) funktioniert weiter und wird verschlüsselt, sobald es einen Schlüssel gibt.

## Papierkorb (#43)

- **Eigene Tabelle statt Löschmarke**: Gelöschte Mappen ziehen samt Verweisen und Dokumenten als JSON nach `papierkorb`. Alle Abfragen auf `mappen` bleiben unverändert; eindeutige Werte werden frei; der Papierkorb taucht nirgends sonst auf.
- **Wiederherstellen** legt die Zeilen wieder an. Verweise auf Mappen, die es nicht mehr gibt, entfallen; passt die Mappe danach nicht (z. B. eindeutiger Wert vergeben), zeigt „Zu erledigen“ sie – nur sie, nicht die andere.
- **Dateien bleiben**, bis der Papierkorb geleert wird; erst dann prüft Ablago, ob noch ein Dokument (auch im Papierkorb) an der Datei hängt.
- **Benutzer-Einladungen** im Papierkorb sind deaktiviert; endgültig gelöscht wird das Konto erst beim Leeren. 0 Tage Aufbewahrung schaltet den Papierkorb aus.

## Texterkennung (#45)

- **Im eigenen Prozess, Warteschlange in der Datenbank** (`dokumente.ocr_stand`): kein zusätzlicher Container; nach einem Neustart geht es weiter. Gleichzeitige Aufträge sind einstellbar (Standard 1, für kleine NAS).
- **Textebene zuerst**: `pdftotext` je Seite; nur Seiten mit kaum Text gehen durch die Texterkennung. So bleibt sie schnell, wo sie nicht nötig ist.
- **Texterkennung als Paket (#458, #459, seit 0.134):** Tesseract steckt nicht mehr im Image. Der Kern liest nur die Textebene und meldet jedes Dokument mit dem Ereignis „Volltext fertig“; Scans und Fotos erkennt das Paket **Texterkennung** (Tesseract als WebAssembly im Paket-Läufer). Gründe: ein schlankeres Image für alle, die keine Scans haben, Updates von Tesseract und Sprachdaten unabhängig von Ablago, weitere Sprachen als Zusatzpakete statt eigener Images. Der Preis: Das Paket ist etwa ein Drittel langsamer als Tesseract nativ (ein Thread) (siehe [Texterkennung](texterkennung.md#texterkennung-als-paket)). Schwärzen findet Wörter nur noch in der Textebene; gescannte Seiten schwärzt man mit Bereichen.
- **Gleicher Inhalt, gleicher Text**: Dateien sind über ihren Prüfwert bekannt; ein schon erkannter Text wird übernommen.
- **Deutsche Volltextsuche von PostgreSQL** (`to_tsvector('german', …)`, GIN-Index, `websearch_to_tsquery`): findet Wortformen; die Fundstelle kommt aus `ts_headline` mit Steuerzeichen als Markierung – nie als HTML.
- Office-Dokumente lesen inzwischen Pakete wie „Office und E-Mail“. Die Texterkennung läuft weiter nur auf dem eigenen Gerät – ein externer Dienst ist nicht geplant („Denkt mit, auf deinem Gerät“).

## Sprache automatisch erkennen (#395)

- **Eigene, kleine Spracherkennung statt Bibliothek:** Neue npm-Abhängigkeiten (franc, CLD) sollten nicht ins Image. Für Briefe, Rechnungen und Belege reicht das Zählen typischer Funktionswörter und Sonderzeichen je Sprache (selbst zusammengestellte Listen, `shared/src/textsprache.ts`), offline und ohne messbaren Rechenaufwand. Bei sehr wenig Text bleibt die Sprache bewusst offen.
- **Zweiter Durchlauf nur im Zweifel:** nur bei anderer, eindeutig erkannter Sprache mit installiertem Sprachpaket und unsicherem ersten Durchlauf (mittlere Tesseract-Konfidenz unter 85 %); entschieden wird nach der ersten gelesenen Seite, das bessere Ergebnis gilt für das ganze Dokument. Seit 0.134 macht das das Paket Texterkennung – dort auch bei sicherem ersten Durchlauf, weil es zuerst nur Deutsch liest.
- **Lage über Tesseract OSD:** gescannte Seiten werden als Graustufenbild (PGM) gerendert und bei Bedarf gedreht – ohne zusätzliches Bildwerkzeug im Image. Seit 0.134 im Paket Texterkennung (Leptonica dreht im Paket).
- **Sprache im Hinweis der Texterkennung** (`ocr_info`, „· Sprache: fra (87 %)“) statt einer neuen Spalte: keine Migration nötig; eine spätere Spalte kann den Wert von dort übernehmen. Die Volltextsuche nutzt deshalb noch für alle Dokumente die deutsche Wortstamm-Konfiguration.

## Image je Architektur nativ bauen (#88)

- **Kein QEMU mehr:** Das arm64-Image entstand bisher emuliert auf Intel-Rechnern; die Emulation stürzte beim `npm install` mehrfach mit Fehler 132 ab (0.8.1, 0.13.0), und damit blieben Image, Tag und Release aus. Jetzt baut jede Architektur auf einem passenden Rechner von GitHub (`ubuntu-24.04` bzw. `ubuntu-24.04-arm`, für öffentliche Repos kostenlos).
- **Hochladen nur unter dem Prüfwert, dann zusammenführen:** Jeder Teil wird ohne Tag hochgeladen; `image-zusammen` erzeugt daraus mit `docker buildx imagetools create` das gemeinsame Image mit allen Tags und prüft, dass beide Architekturen enthalten sind. Das Release entsteht erst danach.
- **Pull Requests** bauen beide Architekturen ebenfalls nativ zur Probe (ohne Veröffentlichung).

## Berechtigungen (#123–#127, #137)

- **Regeln nur am Mappentyp**, mit Standard (seit 0.32 je Recht ✓/✗, vorher erteilt/entzogen) und geordneten Regeln „wenn … dann ✓/✗/– je Recht“ mit Stopp – wie eine Firewall. Keine Rechte an einzelnen Mappen: Was eine Mappe besonders macht, steht in ihren Feldern, und darauf zielen die Bedingungen.
- **CRUDP**: Anlegen, Lesen, Bearbeiten (Felder und Dokumente), Löschen, Passwörter sehen. Notizen, Aufgaben und E-Mail brauchen nur Lesen. Ohne Lesen wirkt nichts außer Anlegen.
- **Ein Ausdruck, zwei Auswertungen**: Bedingungen über den Benutzer sind beim Anmelden schon entschieden; was bleibt, sind Filter über die Mappe – im Arbeitsspeicher für eine einzelne Mappe und als SQL für Listen, Suche und Zähler. So stimmen Liste und Mappe immer überein, und Seiten bleiben schnell.
- **Administratoren** unterliegen keinen Regeln, arbeiten aber auch nicht in der Ablage (#128). *(Bis #818; heute gelten die Regeln für alle, alle Mappen nur im Verwaltungsmodus.)* Seit 0.32 (#146) gibt es keine Haken als Obergrenze mehr: Admins sollen nicht in der Ablage arbeiten, aber wenn sie es müssen, ohne unnötige Hürden. Die Haken wurden ohne Mehrrechte für Benutzer in den Standard (✗ C/D) überführt; nur die Systemregel (Benutzer: kein C/D) gilt für alle. Bei *Post* regelt C, wer neue Post anlegen darf; versendete E-Mails legt Ablago immer an. Den Testlauf gibt es direkt am Mappentyp, auch für ungespeicherte Regeln; „Was sieht ein Benutzer?“ steht am Benutzer.
- **Benutzerauswahl nur unter sichtbaren Benutzern** (#137): So lässt sich ein Programm über die API sauber auf seinen Ausschnitt begrenzen.
- **Feldrechte** (einzelne Felder ausblenden) kommen bei Bedarf später.

## Fristen (#129–#133)

- **Fristen sind Aufgaben** – keine eigene Liste: „Zu erledigen“, Zusammenfassung, Abwesenheit, Vertretung und Weitergeben gelten ohne Sonderwege. Eine zusätzliche Stichtags-Mail gibt es bewusst nicht.
- **Angelegt erst ab „Datum − Vorlauf“**, je Mappe, Feld und Datum einmal (eindeutiger Index). So bleibt „Zu erledigen“ die Liste dessen, was jetzt zu tun ist; den Ausblick geben Monat und Jahr.
- **Das Datum ändert sich nie von selbst**: Wiederkehrende Termine schlagen den nächsten nur vor.
- **Freie Erinnerungen** liegen bis zu ihrem Tag in einer eigenen Tabelle und werden dann zu Aufgaben; im Papierkorb ziehen sie mit um.
- **Kalender in „Zu erledigen“** (#528, #725): kein eigener Eintrag „Kalender“, sondern ein Umschalter Liste · Monat · Jahr in *Zu erledigen*; die frühere Ansicht *Anstehend* mit ihrer Vorschau „demnächst“ ist entfallen – Automatisierungen legen die Aufgabe zum richtigen Zeitpunkt an, niemand muss Vorlaufzeiten zurückrechnen. Monat und Jahr zeigen die Daten der Frist-Felder an allen lesbaren Mappen („lesen darf“ statt „für mich“, weil #712 den Empfänger am Feld wegnimmt; Filter „nur Favoriten“), die eigenen Aufgaben mit Datum und Erinnerungen. Nur lesen (kein Ziehen, keine freien Termine ohne Mappe) – wer Routinen planen will, legt einen Mappentyp mit wiederkehrender Frist an. Künftige Termine wiederkehrender Fristen werden berechnet (Datum + k · Abstand) und nie gespeichert; Ein Monat oder Jahr kommt in einer Anfrage und liegt wie die Zahlen der Ansichten (#512) im Zwischenspeicher. Ein Kalender-Abo (ICS, #529) ist ein eigenes Thema.

## Schlüsselwechsel (#47)

- **Eine Transaktion** für alle verschlüsselten Werte (Mappen, Papierkorb, Einstellungen) samt Fingerabdruck und Prüfwort; die neue Schlüsseldatei liegt bis dahin als `dms.schluessel.neu` daneben und ersetzt die alte erst danach. Ein Neustart dazwischen wird beim Start erkannt und abgeschlossen.
- **Kein Aufbewahren des alten Schlüssels**: Ältere Sicherungen nennen ihren Fingerabdruck; zum Wiederherstellen dient das alte Notfallblatt.

## Proxy-Angaben automatisch (#234)

- **Standard „private Netze“** statt `false`: Fastify bekommt `trustProxy: ['loopback', 'linklocal', 'uniquelocal']`. Ohne Einstellung stimmten IP-Adressen und die Sperre nach Fehlversuchen (je E-Mail und IP) hinter einem Proxy nicht – und kaum jemand setzte die Variable, weil sonst alles ging.
- **Restrisiko bewusst in Kauf genommen:** Ein Gerät im Heimnetz, das Ablago direkt erreicht, könnte eine IP vortäuschen. Wer das ausschließen will, setzt `false` oder eine Liste. Aus dem Internet geht es nicht, solange keine Portfreigabe mit verschleierter Absenderadresse (z. B. Docker-Userland-Proxy) dazwischen ist.
- **Gateway-Adresse erkennen (#1355):** Kommt eine Anfrage mit der Gateway-Adresse des eigenen Netzes an (aus der Routing-Tabelle), fragt die Werkbank, ob das der eigene Reverse-Proxy ist ([Hinter einem Reverse-Proxy](anmeldeschutz.md#reverse-proxy)).
- **Gateway gilt nicht automatisch als Proxy (#1355):** `auto` glaubt privaten Gegenstellen außer den Gateways der eigenen Netze. Ein Reverse-Proxy auf demselben Rechner wird ausdrücklich mit der Gateway-Adresse eingetragen. In Aufbauten, die alles über das Gateway leiten, teilen sich ohne diesen Eintrag alle Anfragen eine Adresse für die Sperre je IP; gegen Raten schützt die Sperre je Konto. Schema und öffentlichen Namen (`X-Forwarded-Proto`, `X-Forwarded-Host`) übernimmt Ablago vom Gateway weiter, damit Cookies, Passkeys und die Anmeldung über einen Anbieter gehen und niemand ausgesperrt wird; daran hängen weder Adresse noch Sperre, und mehr als über den Kopf `Host` bestimmt ein Absender damit nicht.
- **Ein Proxy zählt nur, wenn ihn jemand genannt hat (#2599):** in `ABLAGO_TRUST_PROXY` oder in der Werkbank mit „Das ist mein Proxy“. Bis dahin dient die gemeldete Adresse nur dazu, Fehlversuche getrennt zu zählen; Ausnahmen wie „Nie sperren“ gelten nur für Adressen, die Ablago oder ein genannter Proxy selbst gesehen hat. Ein Knopf statt nur einer Variablen, weil viele die Variable nie setzen.
- **Kein Heimnetz als Bedingung (#2599):** Der Notfallzugang und die Einrichtung gehen von überall gleich. Wer den Zugriff auf bestimmte Netze begrenzen will, macht das davor: Router, Firewall, VPN oder Proxy kennen das Netz, Ablago nicht.
- **Falsche Werte** führen nicht zum Startabbruch: Seit #1350 gilt dann die strengere Einstellung – Ablago glaubt keinem Proxy (wie `false`), mit Warnung im Protokoll.

## Werkbank anpassen (#281)

- **Ausblenden heißt nicht abschalten.** Die fünf Stufen *Einsteiger*, *Haushalt*, *Selbständig*, *Betrieb* und *Alles* (#987) bestimmen nur, welche Bereiche links in der Werkbank stehen. Was ausgeblendet ist, läuft weiter (z. B. Postfächer, Protokoll) und bleibt über die Adresse und die Übersicht erreichbar. Neue Installationen starten zu Hause mit *Einsteiger* und beruflich mit *Selbständig*, damit die Werkbank übersichtlich bleibt; größere Betriebe wählen *Betrieb*.
- **Bereiche an einer Stelle:** `shared/src/werkbankansicht.ts` führt alle Bereiche mit Gruppe und Stufen; das Handbuch erzeugt seine Tabellen daraus. Auch die Verwaltungsrechte je Bereich setzen dort an.
- **Verwaltungsrechte je Bereich** (#282, #818): Zuerst waren sie zurückgestellt, weil es zu Hause meist nur eine Person gibt, die Ablago verwaltet, und jede Stufe mehr die Werkbank schwerer macht. Seit Selbständige und kleine Betriebe zum Fokus gehören, lassen sich einzelne Bereiche an verschiedene Personen geben, etwa nur die Benutzer. Zu Hause ändert sich dadurch nichts.

## Bewusst noch nicht drin

Feldrechte (einzelne Felder ausblenden), ein Kalender-Abo für Fristen (als Adresse, die ein Kalender regelmäßig abruft) und ein eigener Zugang für die Betriebsprüfung. Sicherung (#48), Zwei-Faktor-Anmeldung, Verwaltungsrechte je Bereich (#818) und das Lesen von Office-Dokumenten (Paket „Office und E-Mail“) sind inzwischen da.
