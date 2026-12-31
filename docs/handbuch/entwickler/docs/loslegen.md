# Loslegen

## Voraussetzungen

- **Node.js 26** (LTS) und npm
- **Docker** (für PostgreSQL 18; oder eine eigene PostgreSQL-Installation)
- optional **poppler-utils** für die Textebene von PDFs, Vorschaubilder und Schwärzen (die Texterkennung ist ein Paket, siehe [Pakete mit Code](pakete-code.md#texterkennung))
- **qpdf** und **poppler-utils** für alle Tests (Debian/Ubuntu: `sudo apt install qpdf poppler-utils`, macOS: `brew install qpdf poppler`). Fehlt eines, überspringen die Tests, die es brauchen, lokal mit Hinweis (#1779); in der CI fehlt nie etwas.
- optional **Python 3** mit `mkdocs-material` für die Handbücher

## Projekt holen und starten

```sh
git clone https://github.com/motom001/dms.git && cd dms
npm install
docker compose up -d db         # nur die Datenbank
ABLAGO_DATABASE_URL=postgres://dms:dms@localhost:5432/dms npm run dev
```

`npm run dev` im Wurzelordner startet Server (Port 3000) und Oberfläche zusammen; die Oberfläche läuft auf http://localhost:5173 und leitet `/api` und `/hilfe` an den Server weiter. Einzeln geht es mit `npm run dev -w server` und `npm run dev -w web`.

Ohne Docker für Ablago selbst legt der Server seine festen Ordner (`files`, `geheim`, `sicherung`) unter `./data` im Projekt an. `ABLAGO_DATENWURZEL=/anderer/ordner` verlegt sie. Beim ersten Start mit funktionierender Verbindung übernimmt der Server `ABLAGO_DATABASE_URL` in die Datei `./data/geheim/datenbank.json`. Danach gilt die Datei; die Variable ist nicht mehr nötig. Für eine andere Datenbank die Datei löschen oder unter **Werkbank → Datenbank-Anbindung** ändern.

Beim ersten Aufruf führt der Einrichtungsassistent durch die Einrichtung. Den Einrichtungscode gibt der Server im Terminal aus; er steht auch in einer Datei unter `./data/geheim`.

Die [Konsole](https://help.ablago.app/benutzer/aktuell/begriffe/#konsole) (`dms` im Container) gibt es auch lokal: Nach `npm run build -w server` zeigt `node server/dist/dms.js` die Befehle. Sie spricht mit dem laufenden Server.

Alles zusammen als Container: `docker compose up --build`, dann http://localhost:8080.

### Zwei Images aus einem Dockerfile

Das `Dockerfile` hat zwei Ziele (#208):

| Ziel | Image | Inhalt |
| --- | --- | --- |
| `dms` (Standard) | `ghcr.io/motom001/dms` | nur Ablago; PostgreSQL läuft daneben (empfohlen) |
| `komplett` | `ghcr.io/motom001/dms-komplett` | Ablago und PostgreSQL 18 in einem Container, Start über `deploy/komplett/start.sh` (tini) |

```sh
docker build -t dms .                                  # schlank
docker build --target komplett -t dms-komplett .       # mit PostgreSQL
deploy/komplett-probe.sh dms-komplett                  # Probe wie in der CI: Einrichten, Neustart, Stopp, Absturz, Versionsprüfung
deploy/vorlagen-probe.sh dms                           # NAS-Vorlagen mit dem schlanken Image
```

`deploy/` ist bis auf `deploy/komplett/start.sh` vom Docker-Build ausgeschlossen (`.dockerignore`). Die CI baut beide Images für amd64 und arm64, bei jedem Pull Request mit Probe; auf `main` und jede Woche (neue Alpine-Pakete) werden beide veröffentlicht.

## Prüfen

| Befehl | Was |
| --- | --- |
| `npm test` | alle Tests (Node-Testrunner): Server (`server/test/`), Oberfläche (`web/test/`) und Gemeinsames samt Sprachdateien (`shared/test/`) |
| `npm test -w server`, `npm test -w web`, `npm test --prefix shared` | nur die Tests eines Teils (#1282); `shared` ist kein eigener Workspace, daher `--prefix` |
| `npm run test:datei -w server -- test/<datei>.test.ts` | eine einzelne Testdatei, ebenso mit `-w web` oder `--prefix shared`; im Ordner `web` gleichwertig `node --import tsx --import ./test/lader.mjs --test test/<datei>.test.ts`. Der Lader `web/test/lader.mjs` lässt Tests Module der Oberfläche laden, die CSS importieren (`*.css?raw`, `*.module.css`) – ohne ihn scheitern diese Tests mit „Unknown file extension .css“. Die Skripte des Servers laden `server/test/schnell.ts` (#1358): schnelle scrypt-Parameter, damit Tests mit Passwörtern nicht länger laufen; ohne ihn (etwa `node --import tsx --test …` direkt) gelten die Parameter des Betriebs – richtig, nur langsamer |
| `TEST_DATABASE_URL=postgres://… npm test` | zusätzlich die Tests gegen PostgreSQL – jede Testdatei legt daneben ihre eigene Datenbank an (siehe unten); die Rolle braucht das Recht, Datenbanken anzulegen |
| `npm run typecheck` | TypeScript für `shared`, `server` und `web` – mit TypeScript 7 (`tsc`, Paket `@typescript/native`). Das Paket `typescript` ist TypeScript 6 (`tsc6`): dependency-cruiser braucht dessen JS-Schnittstelle, die TypeScript 7 noch nicht hat (#1843) |
| `npm run pruefen` | die schnellen Regeln eines Pull Requests in rund einer Minute (#1777): Release-Schnipsel, Bestandslisten, Formatierung der geänderten Dateien, Reihenfolge der Rauchtest-Bereiche – dasselbe Skript wie der Job „regeln“ in der CI |
| `npm run lint`, `npm run lint:abh` | OXLint (nur Fehler) und Abhängigkeiten prüfen – siehe [Stil und Abhängigkeiten](stil.md); `npm run lint:hinweise` zeigt dazu die Komplexitäts-Hinweise (#1779) |
| `npm run rauchtest -- <bereich>` | einen Bereich der [Rauchtests](#rauchtests-der-oberflache) lokal: Testbau, frisches Ablago, Playwright – alles in einem Befehl (#1779); ohne Bereich alle |
| `npm run abdeckung -w server` | die Server-Tests mit Messung der [Testabdeckung](#testabdeckung) (#1781): Tabelle je Fachordner, schwächste zuerst |
| `npm run build` | Oberfläche und Server bauen wie im Image |

Die CI auf GitHub führt all das aus, dazu die [Rauchtests der Oberfläche](#rauchtests-der-oberflache), baut beide Images (`dms`, `dms-komplett`) für amd64 und arm64, nimmt die Screenshots der Handbücher auf und prüft die Oberfläche in iPhone-Größe.

<span id="main-ist-rot"></span>**main ist rot (#1772):** Ein Pull Request muss vor dem Merge nicht auf dem neuesten Stand von `main` sein. So können zwei grüne Pull Requests zusammen `main` rot machen, und alle offenen erben den Fehler. Schlägt „Prüfen und Image bauen“ auf `main` fehl, legt der Workflow „main ist rot“ deshalb ein Issue an (oder ergänzt das offene) und schließt es, sobald `main` wieder grün ist. Die Regel dazu: Wer den Fehler verursacht hat, behebt ihn sofort – geht das nicht rasch, wird der Pull Request zurückgenommen (Revert), und der Fix kommt danach als neuer Pull Request.

### Tests mit PostgreSQL: eigene Datenbank

`npm test` startet alle Testdateien gleichzeitig. Teilten sie sich die Datenbank aus `TEST_DATABASE_URL`, könnte eine Datei der anderen die Tabellen wegnehmen – rote Läufe ohne echten Fehler. Darum legt jede Testdatei mit PostgreSQL ihre **eigene Datenbank** an, über den Helfer `server/test/hilfe-db.ts`:

```ts
import { eigeneDatenbank } from './hilfe-db';

const db = await eigeneDatenbank('meine_datei');            // dms_test_meine_datei_<pid>_<n>, migriert
const leer = await eigeneDatenbank('alt', { migrieren: false }); // leer, z. B. für den Stand vor einer Migration
// db.sql (höchstens 4 Verbindungen), db.url, db.ende()
```

Die Datenbank entsteht neben der aus `TEST_DATABASE_URL` und wird mit `ende()` gelöscht, spätestens nach dem letzten Test der Datei von selbst. Auf der gemeinsamen Datenbank selbst schreibt kein Test; `test/eigene-datenbank.test.ts` lässt die CI scheitern, sobald eine Testdatei wieder ein Schema leert. Die Pools bleiben klein, damit viele Dateien gleichzeitig unter `max_connections` (Vorgabe 100) bleiben. Legt eine Datei je Test eine frische Datenbank an, gehört `{ jeTest: true }` dazu: Dann schließt `afterEach` sie gleich nach dem Test – sonst hält eine Datei bis zu ihrem Ende je Test vier Verbindungen (QS-Runde 11/2026: bis zu 74 in einer Datei, „too many clients“).

### Ungelesene Datei-Ströme (Node 26)

Liest niemand einen Datei-Strom zu Ende und schließt ihn auch niemand (`destroy()`), bleibt die Datei offen, bis die Speicherbereinigung den FileHandle aufräumt. Unter Node 24 ist das nur eine Warnung (DEP0137) und ein kleines Leck, unter Node 26 ein Fehler („A FileHandle object was closed during garbage collection“, #1456). Damit das schon vor dem Umstieg auffällt, lädt `npm run test:dateien -w server` die Testdateien, die echte Dateien lesen, mit `server/test/offene-dateien.ts` und `--expose-gc`: Das Skript merkt sich zu jedem `open()` den Ort im Code, ruft regelmäßig die Speicherbereinigung auf und macht den Lauf rot, sobald Node einen FileHandle dabei schließen muss – mit Datei und Ort des Öffnens im Protokoll. In der CI läuft das als eigener Schritt in `tests (PG 18, 1/3)`. Bei einem Fund den Strom dort schließen, wo er liegen bleibt, auch in Fehlerpfaden, nicht `oeffneStrom` umbauen. Eine einzelne Datei prüfst du mit `node --expose-gc --import tsx --import ./test/schnell.ts --import ./test/offene-dateien.ts --test test/<datei>.test.ts` im Ordner `server`.

### Quarantäne für wackelnde Tests

Ein Test, der ohne Änderung mal rot, mal grün ist, kommt mit Issue und Fälligkeit in `server/test/quarantaene.json`:

```json
{ "name": "Name wie in it(…)", "datei": "beispiel.test.ts", "issue": 900, "faellig": "2026-12-06", "grund": "warum er wackelt" }
```

Er läuft weiter, bricht die CI aber nicht ab; sein Ergebnis (bestanden, fehlgeschlagen, nicht gefunden) steht in der Zusammenfassung des Laufs. Ein Name kann auch ein ganzer Abschnitt (`describe`) sein. Ist die Fälligkeit überschritten, scheitert die CI – dann den Test beheben und den Eintrag entfernen oder die Fälligkeit bewusst verlängern (höchstens 90 Tage). Ausgewertet wird das TAP-Protokoll mit `node --import tsx server/test/quarantaene.ts test.log <Exit-Code>`. Vor der Quarantäne lohnt der Blick auf die Ursache: Meist ist es eine feste Wartezeit, wo der Test auf ein Ereignis warten sollte.

### Tests mit verstellter Uhr

Kalenderlogik bricht gern an bestimmten Tagen: am Monatsletzten, am 29. Februar, zum Jahreswechsel, wenn die Sommerzeit beginnt oder endet. Der Workflow „Tests mit verstellter Uhr“ (#1778, wöchentlich und von Hand) lässt die Server-Tests deshalb an fünf solchen Zeitpunkten laufen: Die Systemuhr stellt `faketime` vor, die Zeitzone ist `Europe/Berlin`. Er ist kein Pflicht-Check; ein roter Lauf ist ein Fund für ein Issue.

Ein Test, der von „heute“ abhängt, legt den Tag selbst fest, statt mit der echten Uhr zu rechnen:

```ts
import { festeUhr } from './hilfe-uhr.ts';

it('Frist endet am Monatsletzten', (t) => {
  const jetzt = festeUhr(t, '2027-04-30T21:45:00Z'); // Date und Date.now() stehen auf diesem Zeitpunkt, nur in diesem Test
  const erwartet = new Date(jetzt.getFullYear(), jetzt.getMonth() + 1, 0).getDate(); // aus jetzt berechnet
  assert.equal(fristTag(jetzt), erwartet);
});
```

`festeUhr` (`server/test/hilfe-uhr.ts`) stellt nur `Date` fest (`mock.timers` des Node-Testläufers), Zeitgeber laufen normal weiter. Im Workflow bekommt sie über `TEST_JETZT` denselben Zeitpunkt wie die Systemuhr – auch dann, wenn der Test einen anderen nennt. Darum die Erwartung aus dem Rückgabewert von `festeUhr` berechnen, nicht fest hinschreiben: Nur dann prüft der Workflow den Test an allen Stichtagen, statt an vier davon ohne Fehler im Code rot zu werden. PostgreSQL läuft im Workflow mit der echten Uhr; `now()` und Vorgabewerte von Spalten liefern also das echte Datum. Ist ein Stichtag rot, zuerst prüfen, ob der Test einen Zeitstempel der Datenbank mit „heute“ aus JavaScript vergleicht, bevor daraus ein Issue wird.

### Testabdeckung

`npm run abdeckung -w server` lässt die Server-Tests mit Messung laufen (`--experimental-test-coverage`), schreibt `server/lcov.info` und zeigt eine Tabelle je Fachordner unter `server/src/`, die schwächsten zuerst (`server/werkzeuge/abdeckung.mjs`). Der Workflow „Testabdeckung“ (#1781) macht das wöchentlich und von Hand; die Tabelle steht in der Zusammenfassung des Laufs. Eine Schwelle gibt es bewusst nicht: Der Bericht zeigt, wo Tests fehlen, und macht keinen Lauf rot. In jedem Pull Request wird nicht gemessen, weil die Tests damit rund 70 % länger dauern.

### Rauchtests der Oberfläche

Die Rauchtests unter `web/rauchtest/` gehen die wichtigsten Wege einmal im Browser (Chromium mit Playwright): Einrichtung im Assistenten, Anmelden und Startseite, „Dokument übernehmen“ (Neue Post öffnen, Mappentyp wählen, Werte vom Dokument übernehmen; am Ende Folgedokument abtrennen, Post in eine neue bzw. vorhandene Mappe auflösen und nur erledigen), „+ Neu“, Mappe ändern und speichern, Suche, Verwaltungsmodus mit Werkbank → Pakete, Mappentyp bearbeiten, Rundgang und „Ablago entdecken“ für ein neues Konto, Abmelden – und drei Wege in Handy-Größe. Jeder Test prüft das sichtbare Ergebnis und dass es dabei keine Fehler in der Konsole, keine fehlgeschlagene Anfrage und keine Antwort ab 400 gab (außer den erwarteten). Sie laufen im Job `rauchtests` nach dem Bauen, in [drei Gruppen](#gruppen) nebeneinander, und dauern nacheinander knapp eine halbe Stunde (im Dezember 2026 rund 350 Tests). Beim Arbeiten an einer Stelle lohnt darum meist [ein Bereich allein](#ein-bereich-allein).

**Entwurf zuerst (CI-Entlastung 12/2026):** Alle Repositories des Kontos teilen sich 20 Runner. Einen Pull Request darum als **Entwurf** öffnen, solange noch gepusht wird, und erst als *bereit zur Prüfung* markieren, wenn er fertig ist. Im Entwurf laufen `regeln`, `stil`, die Server-Tests, `rauchtests-zwei-prozesse` und CodeQL; die vollen `rauchtests`, `image-probe` und das Handbuch (`bilder`, `bauen`) starten erst mit „bereit zur Prüfung“. Ob ein Pull Request noch Entwurf ist, fragt der Job `entwurf` zu Beginn frisch bei GitHub ab (#2708). Einen Entwurf kann niemand mergen, also kommt nichts ohne sie auf `main`. Ein neuer Push bricht den vorigen Lauf desselben Pull Requests ab. Kleine Punkte zum selben Thema gehören in einen gemeinsamen Pull Request.

**Geheimnisse und persönliche Daten (#2465):** Der Workflow „Geheimnisse und persönliche Daten“ sucht in jedem Pull Request, auch im Entwurf, nach Schlüsseln und Passwörtern sowie nach Telefonnummern, IBANs, Mail- und Postadressen. Am besten nur Beispieldaten nehmen, die von selbst durchgehen: `anna@example.org`, `0351 1234567`, `DE89 3704 0044 0532 0130 00`, „Musterstraße 1, 12345 Musterstadt“. Braucht ein Test etwas anderes, kommt es mit Begründung in `.github/personal-data-exceptions.json`, ein ausgedachter Schlüssel in `.gitleaks.toml`. Einen echten Schlüssel zuerst widerrufen, dann entfernen.

**Aufbau der CI (#1056):** Die Server-Tests laufen in drei Teilen (`npm run test:teil -w server` mit `TEST_TEIL=1/3` usw., `node --test --test-shard`), jeder Teil mit PostgreSQL 18 und mit 19 (#1860): sechs parallele Jobs `tests (PG 18, 1/3)` bis `tests (PG 19, 3/3)`, jeder mit eigener PostgreSQL. `TEST_PG_HAUPT` nennt den Tests die Hauptversion. Parallel dazu prüft `rauchtests` Release-Notiz, Sicherheitslücken der Abhängigkeiten, Typen, Bau und Oberfläche. Er läuft dreimal nebeneinander, je [Gruppe](#gruppen) der Rauchtests einmal; was ohne Browser geht, macht nur `rauchtests (ablauf)`. Der kleine Sammel-Job `pruefen` wird nur grün, wenn alle Teile grün sind – er ist die Pflichtprüfung im Ruleset, auf ihn warten `version` und `image`. Die Tests der Oberfläche (`npm test -w web`) und über Gemeinsames (`npm test --prefix shared`) laufen in `rauchtests` als eigene Schritte (#1282). Lokal läuft `npm test` wie bisher alle Tests. In `image-probe` laufen die Probe-Installationen (Vorlagen, dms-komplett, Update vom bisherigen Stand) gleichzeitig, je mit eigenem Protokoll als Gruppe im Lauf; die Browser für Rauchtests und Handbuchbilder kommen aus dem Zwischenspeicher je Playwright-Version, Systembibliotheken nur, wenn ein Browser sonst nicht startet (#1059).

<span id="windows"></span>**Windows (#1959):** Der Workflow „Windows“ lässt dieselben Server-Tests auf `windows-latest` laufen, in drei Teilen `tests (Windows, 1/3)` bis `3/3`, mit PostgreSQL 18, poppler und qpdf als Windows-Programme (`.github/werkzeuge/windows-werkzeuge.ps1`, im Zwischenspeicher). Teil 1 baut außerdem `deploy/windows/werkzeug-grenzen.c` mit MinGW und prüft es mit `deploy/windows/werkzeug-grenzen-probe.ps1`: Unter Windows begrenzt ein Job-Objekt Speicher, Rechenzeit und Prozesse der Dokumentwerkzeuge, ein AppContainer ohne Rechte nimmt ihnen Netz und fremde Ordner. `rauchtest (Windows)` geht nach „bereit zur Prüfung“ die Bereiche `start-und-suche`, `dokument-uebernehmen` und `sicherung-und-export` durch. Was Windows nicht kennt (Container, `/proc`, Unix-Rechte, Symlinks, Shell-Skripte), überspringt ein Test mit `{ skip: NUR_LINUX }` aus `server/test/plattform.ts`. Für Code, der unter Windows laufen soll: Pfade aus `import.meta.url` mit `fileURLToPath()` statt `.pathname`, Umbenennen und Löschen über `server/src/grundlagen/dateisystem.ts` (Windows sperrt geöffnete Dateien kurz), Beenden über `beimBeenden`/`bitteBeenden` aus `server/src/prozesse/beenden.ts` statt SIGTERM. Der Workflow ist noch keine Pflichtprüfung.

<span id="pc"></span>**Ablago als Programm auf dem PC (#1960):** `server/src/pc/` hat zwei Seiten. Der Starter (`pc/starter.ts`, gebündelt als `server/dist/starter.js`) läuft vor Ablago: Er legt das mitgelieferte PostgreSQL unter `%LOCALAPPDATA%\Ablago\postgres` an und startet es nur auf 127.0.0.1 (`pc/postgres.ts`), setzt die Rechte des Datenordners auf den Windows-Benutzer, startet Ablago mit `ABLAGO_VARIANTE=pc` als Kindprozess und spricht über Standardein- und -ausgabe mit dem Taskleisten-Symbol (`deploy/windows/starter/Ablago.cs`, Zeilen aus `pc/kanal.ts`). „Öffnen“ legt einen Einmal-Link an (`pc/einmal.ts`): nur sein SHA-256 liegt im Ordner `geheim`, der Wert steht hinter `#` in der Adresse. Die Seite von Ablago (`pc/index.ts`, `pc/zugang.ts`, `start/pc.ts`) legt beim ersten Start Ablage und Konto „Ich“ ohne Passwort an, löst den Link über `POST /api/pc/anmelden` genau einmal ein und prüft jede Anfrage: `Host` muss `localhost`, eine Loopback-Adresse oder – in Stufe 3 – eine IP-Adresse oder der Rechnername sein (DNS-Rebinding), in Stufe 1 und 2 muss die Gegenstelle dieser Rechner sein, und in Stufe 1 sind alle anderen Anmeldewege gesperrt. Die Stufe steht in `pc.json` des Starters; Werkbank › Betrieb › Zugriff schreibt sie dorthin und bittet den Starter per IPC um einen Neustart. Zum Ausprobieren ohne Installer: `npm run build`, dann `ABLAGO_PC_PGBIN=<Ordner mit initdb> node server/dist/starter.js` und auf der Standardeingabe `oeffnen` tippen. **Installer und Updates (#1961):** `deploy/windows/bauen.ps1` baut aus dem gebauten Repository eine Fassung (Node.js, `server`, `web`, verschlankte `node_modules`, PostgreSQL, poppler, qpdf, `werkzeug-grenzen.exe`, `Ablago.exe`, `fassung.json`) und daraus mit Inno Setup (`deploy/windows/installer/ablago.iss`) `Ablago-Setup-<Version>.exe`. Es richtet Ablago für den PC oder als Server ein (#2483): Das Setup fragt zuerst danach, der Server ist der Administrator-Modus von Inno Setup (`/ALLUSERS`), und mit `/SUPPRESSMSGBOXES` bleibt es ohne Frage beim PC, weil der Updater das Setup so startet. Jede Fassung liegt in `fassungen\<Version>`, `fassungen.ini` nennt `aktuell`, `vorige`, `naechste`; `Ablago.exe` im Installationsordner schaltet beim Start um, solange Ablago nicht läuft, und das Taskleisten-Programm der Fassung geht auf die vorige zurück, wenn die neue nicht bereit wird. Der Updater (`pc/update.ts`) sucht im Release „Latest“ nach dem Installer, prüft Prüfsumme und Signatur und installiert still; der Starter sichert beim Wechsel die Datenbank (`pg_dump`), stellt sie beim Rückfall wieder her und hebt sie bei einer neuen Hauptversion mit `pg_upgrade` an (`pc/postgres.ts`). Die ganze Kette prüft `deploy/windows/installer-probe.ps1` im Workflow „Windows-Installer“.

Lokal brauchen sie ein frisch gebautes Ablago **ohne** Datenbank-Anbindung, eine eigene Datenwurzel und ein PostgreSQL, in dem die Rolle Datenbanken anlegen darf – der erste Test geht den Assistenten durch und legt die Datenbank selbst an:

```bash
VITE_MUSTER=1 npm run build                       # Testbau mit der Musterseite /muster
ABLAGO_DATENWURZEL=/tmp/rauchtest ABLAGO_PROZESSE=1 PORT=3000 node server/dist/index.js &
cd web/rauchtest && npm ci && npx playwright install chromium && cd ../..
ABLAGO_URL=http://localhost:3000 ABLAGO_DATENWURZEL=/tmp/rauchtest DB_HOST=localhost DB_PASSWORT=dms node web/rauchtest/rauchtest.mjs
```

Playwright steht mit fester Version in `web/rauchtest/package.json` und hat dort ein eigenes Lockfile (#1272) – `npm ci` in diesem Ordner, nicht im Wurzelordner. Es ist kein Workspace: So landet es weder im Abhängigkeitsbaum der App noch im Image. Die Werkzeuge der Handbuchbilder (`docs/handbuch/screenshots/`) nutzen dieselbe Installation über `web/rauchtest/playwright.mjs`. Neue Versionen bringt Dependabot. Startet Chromium unter Linux nicht, weil Systembibliotheken fehlen, holt `npx playwright install-deps chromium` (im Ordner `web/rauchtest`, mit Administratorrechten) sie nach – so macht es auch die CI. Ohne `VITE_MUSTER=1` fehlt die Musterseite, und die Tests, die sie öffnen (in `bausteine-und-knoepfe.mjs`), schlagen fehl. `ABLAGO_PROZESSE=1` hält Ablago wie in der CI bei einem Prozess.

Für einen zweiten Lauf Ablago beenden, die Datenwurzel und die Datenbank `dms_rauchtest` löschen (oder `DB_NAME` ändern). Bei einem Fehler liegt ein Bild der Seite in `rauchtest-fehler/` (in der CI als Artefakt `rauchtest-fehler-<gruppe>`).

<span id="ein-bereich-allein"></span>**Ein Bereich allein (#1234):** `web/rauchtest/rauchtest.mjs` startet nur die Einrichtung und danach die Bereiche unter `web/rauchtest/bereiche/` in fester Reihenfolge. Jeder Bereich bindet die Einrichtung selbst zuerst ein (Assistent und die Daten aus `vorbereiten()`) und läuft so auch allein gegen ein frisch gestartetes Ablago, z. B. `node web/rauchtest/bereiche/werkbank-post.mjs` mit denselben Variablen wie oben – das dauert Sekunden bis wenige Minuten statt einer halben Stunde. Im Gesamtlauf teilen sich alle Bereiche ein Ablago, in der CI alle Bereiche einer Gruppe: Ein Test verlässt sich deshalb nicht darauf, was ein anderer Bereich angelegt oder geändert hat; Daten, die er braucht, legt `vorbereiten()` an oder er selbst. Schlägt ein Bereich nur im Gesamtlauf fehl, hängt er am Zustand eines früheren – dann genau das beheben. Für einen weiteren Bereich danach Ablago neu starten, mit leerer Datenwurzel und ohne die Datenbank `dms_rauchtest`. Nicht `node --test` über den Ordner: Das startet die Dateien parallel gegen dasselbe Ablago.

<span id="neuer-bereich"></span>**Ein neuer Bereich (#1775):** eine neue Datei unter `web/rauchtest/bereiche/`, deren erste Zeile `// Reihenfolge im Gesamtlauf (#1775): <Zahl>` ist. `rauchtest.mjs` findet die Bereiche selbst und startet sie nach dieser Zahl, kleinere zuerst; es gibt keine gemeinsame Liste, an der sich zwei Pull Requests stoßen. Die Zahlen stehen in Zehnerschritten, ein neuer Bereich nimmt eine freie Zahl an der Stelle, an der er im Ablauf stehen soll. Eine fehlende oder doppelte Zahl meldet `npm run pruefen`. Lokal startet `npm run rauchtest -- <bereich>` einen Bereich mit allem, was er braucht (Testbau, frisches Ablago mit eigener Datenbank, Playwright); `--ohne-bau` überspringt den Bau.

<span id="gruppen"></span>**Drei Gruppen in der CI (#1752):** Der Job `rauchtests` läuft als Matrix mit den Gruppen `ablauf`, `bausteine` und `handy`, jede mit eigener PostgreSQL, eigenem Ablago und eigener Einrichtung. So dauert er rund 10 statt über 30 Minuten. Die Gruppe steht in der Kopfzeile des Bereichs hinter der Zahl: `// Reihenfolge im Gesamtlauf (#1775): 140 · Gruppe bausteine`. Ohne Angabe gehört ein Bereich zu `ablauf`, ein neuer Bereich läuft also immer mit; ob die Matrix alle Gruppen nennt, prüft `web/rauchtest/reihenfolge.test.mjs`. Die Gruppen sollen etwa gleich lang bleiben; wird eine deutlich länger, zieht ein Bereich um. Wenige Bereiche hängen an ihrem Platz: `werkbank-uebersicht` (10) läuft direkt nach der Einrichtung, solange kein Paket installiert ist, `sicherung-und-export` (90) nutzt die Sicherung aus `werkbank` (80), beide bleiben in `ablauf`. Eine Gruppe lokal: `RAUCHTEST_GRUPPE=handy npm run rauchtest`.

<span id="erste-ursache"></span>**Erste Ursache und Folgefehler (#1773):** Weil alle Bereiche ein Ablago teilen, zieht ein Fehler oft weitere nach sich. Ab dem zweiten roten Test beginnt die Meldung darum mit „Möglicher Folgefehler (erste Ursache: …)“, und am Ende des Laufs stehen „Erste Ursache“ und die Liste der danach roten Tests. In der CI erscheint die erste Ursache als Fehler-Anmerkung ganz oben im Lauf, die übrigen als Warnung. Zuerst die erste Ursache beheben; die Folgefehler verschwinden dann meist mit.

<span id="zwei-prozesse"></span>**Mit zwei Prozessen (QS-Runde 11/2026):** `web/rauchtest/zwei-prozesse.mjs` ist eine schnelle Teilmenge (Einrichtung, Start und Suche, Werkbank, Post, Erwähnen; etwa eine Minute) für ein Ablago mit `ABLAGO_PROZESSE=2`. Sie prüft zuerst, dass wirklich zwei Prozesse laufen; danach geht jede Anfrage reihum an einen davon, und was einer schreibt, muss der andere sehen. In der CI läuft sie im eigenen Job `rauchtests-zwei-prozesse` parallel zum vollen Lauf, der bei `ABLAGO_PROZESSE=1` bleibt. Lokal: Ablago mit `ABLAGO_PROZESSE=2` frisch starten, dann `node web/rauchtest/zwei-prozesse.mjs` mit denselben Variablen wie oben.

<span id="einrichtung-antworten"></span>**Einrichtung mit jeder Antwort (#2618):** `web/rauchtest/einrichtung-antworten.mjs` richtet Ablago für jede Antwort auf „Wie viel soll Ablago von sich aus tun?“ einmal ganz ein und setzt eine stecken gebliebene Einrichtung fort. Auf Deutsch und Englisch geht er außerdem am Handy (320, 360 und 390 px) durch alle Schritte und prüft, dass keiner breiter ist als der Bildschirm (#2587). Der Test startet Ablago dafür selbst, je Lauf mit eigener Datenbank; er braucht nur `npm run build` und ein PostgreSQL. In der CI läuft er im Job `rauchtests-zwei-prozesse`.

**Wann ein Rauchtest dazukommt:** Ein neuer Ablauf in der Oberfläche – eine neue Seite, ein neuer Weg zu einem Ergebnis – bekommt seinen Rauchtest im selben PR (in der Datei seines Bereichs unter `web/rauchtest/bereiche/`); ebenso ein Weg, der bei einem Umbau leicht unbemerkt kaputtgeht. Ein Ziel für die Abdeckung gibt es nicht, Einzelheiten prüfen die Tests des Servers. So sieht ein Test aus:

```js
rauchtest('Favorit merken', { als: LENA }, async (s) => {
  await s.goto(BASIS + '/ablage/start');
  // … klicken und ausfüllen wie eine Person: getByRole, getByLabel, sichtbare Texte
  await s.getByRole('button', { name: 'Aus den Favoriten entfernen' }).waitFor(); // sichtbares Ergebnis
});
```

Die Tests suchen die deutschen Texte der Oberfläche. `{ handy: true }` öffnet den Test in Handy-Größe, `erwartet: [{ status: 404, pfad: /…/ }]` erlaubt Antworten, die zu diesem Weg gehören. Gewartet wird immer auf ein Element oder Ereignis, nie eine feste Zeit – sonst wackelt der Test. Daten, die mehrere Tests brauchen, legt `vorbereiten()` in `web/rauchtest/einrichtung.mjs` über die Schnittstelle an.

**axe und Tippflächen erst auf einer ruhigen Seite (#1266):** Die Prüfungen messen Farben und Lagen – was gerade noch überblendet oder nachrückt, misst falsch. Früher scheiterten so Läufe ohne echten Fehler (Kontrast 2,4:1 eines Knopfs mitten im Farbübergang nach dem Wechsel auf dunkel, eine Tippfläche „bewegt um 1 px“, weil der Systemzustand nachlud). Darum:

- `axePruefen` und `tippflaechenPruefen` (`web/rauchtest/muster.mjs`) warten selbst mit `seiteRuhig`: Maus weg (Hover ändert Farben), keine junge offene Anfrage (Anfragen, die schon 2 s offen sind, zählen nicht: dauerhafte Verbindungen und Enden, die Playwright nie meldet), Schriften geladen, keine endliche Animation und kein Übergang mehr (`document.getAnimations()`), Layout über zwei Animationsbilder gleich. Rückt die Seite während einer Tippflächen-Messung trotzdem, wird das Element nach erneuter Ruhe noch einmal gemessen.
- Hell/dunkel immer mit `schemaWechseln(s, 'dark')` aus `hilfen.mjs` umschalten, nie `emulateMedia` direkt, keine feste Wartezeit (`waitForTimeout`), kein Neuladen und kein `mouse.move(0, 0)` nur für axe.
- Offene Anfragen kennt `seiteRuhig` nur für Kontexte, die `anfragenZaehlen(kontext)` beobachtet – `rauchtest()` und `musterAufnehmen` tun das selbst; eigene Kontexte (z. B. in Bildskripten) rufen es nach `newContext` auf.
- Ein Ladekreis (Endlos-Animation) hält das Warten nicht auf; wird eine Seite in 3 s nicht ruhig, steht im Testprotokoll eine Zeile `# seiteRuhig: … nicht ruhig …` mit der offenen Bedingung, und es wird trotzdem gemessen.

## Handbücher

```sh
pip install -r docs/handbuch/requirements.txt   # dieselben Versionen wie CI und Image
mkdocs serve -f docs/handbuch/benutzer/mkdocs.yml
```

Die Bilder (`bilder/*.png`) entstehen in der CI mit `docs/handbuch/screenshots/aufnehmen.mjs` und liegen nicht im Repository. Sie entstehen in einem breiten Fenster wie auf einem großen Bildschirm (2048 × 1024, Skalierung 125 %, Bilder 2560 × 1280); `werkzeuge/bild_gross_hook.py` zeigt sie im Handbuch textbreit und öffnet sie auf Klick groß. Die Bilder für den Paketkatalog nimmt `pakete-aufnehmen.mjs` in einem eigenen Teil auf: Es installiert die Pakete mit Mappentypen aus dem veröffentlichten Katalog, lädt nacheinander die Personas des Demo-Satzes aus dem neuesten Release von `dms-grundlagen` und fotografiert je Paket eine Liste und eine Mappe – nur, wenn deren Überschrift zu sehen ist, sonst bekommt das Paket keine Bilder und der Pull Request wird rot –, in einem breiten Fenster (2048 × 1024, Skalierung 125 %, Bilder 2560 × 1280) wie auf einem großen Bildschirm; sie landen unter `benutzer/…/bilder/pakete/` mit einer `index.json`, die die Katalog-Webseite liest. Lokal fehlen sie; die Warnungen dazu kannst du ignorieren.

### Offline-Hilfe im Image

Das Dockerfile baut im Abschnitt `hilfe` alle vier Handbücher und die Startseite mit `docs/handbuch/werkzeuge/offline.py` und legt sie nach `web/dist/hilfe`; der Server liefert sie unter `/hilfe/` aus. Je Handbuch gibt es dafür `mkdocs.offline.yml` (erbt von `mkdocs.yml`) mit dem Hook `werkzeuge/offline_hook.py`:

- Bildschirmfotos (`bilder/…`) werden zu einem Hinweis mit Link auf dieselbe Seite online (`/dms/<handbuch>/vX.Y/…`).
- Verweise `https://help.ablago.app/<handbuch>/aktuell/…` zeigen auf `/hilfe/<handbuch>/…`; Vorlagen bleiben online, `api/openapi.json` zeigt auf die eigene Installation.
- Keine Versionsauswahl, keine Schriften aus dem Internet, keine Quellkarten.
- Englisch (#730): `mkdocs.en.offline.yml` baut die englische Fassung aus `docs-en/` nach `/hilfe/<handbuch>/en/`, mit englischer Suche. Fehlende englische Seiten und Bilder kommen über `werkzeuge/sprache_hook.py` aus dem deutschen Ordner.

Lokal: `python3 docs/handbuch/werkzeuge/offline.py /tmp/hilfe`. Das Skript prüft am Ende, dass jeder Verweis auf `/hilfe/…` eine Seite trifft; die CI prüft zusätzlich alle Ziele der kontextbezogenen Hilfe. Ohne gebaute Handbücher (`npm run dev`) leitet der Server `/hilfe/…` auf die Online-Fassung der Version um.
