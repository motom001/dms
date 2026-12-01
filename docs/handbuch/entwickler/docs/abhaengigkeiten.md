# Abhängigkeiten { #abhaengigkeiten }

Ablago kommt mit **wenig fremdem Code** aus: 9 npm-Pakete im Server, 3 in der Oberfläche, dazu eine Handvoll Alpine-Pakete im Image. Das ist der beste Schutz gegen Angriffe über die Lieferkette und hält Sicherheitsupdates selten und überschaubar – und einer der Hauptgründe, warum Node.js hier gut passt. So soll es bleiben.

**Regel (#543):** Eine neue **Laufzeit-Abhängigkeit** – npm unter `dependencies` oder ein Alpine-Paket per `apk add` im `Dockerfile` – kommt nur mit Begründung im Pull Request (Abschnitt „Neue Abhängigkeiten“ der Vorlage):

- **Wozu** wird sie gebraucht?
- **Warum nicht** mit Node.js-Bordmitteln oder den vorhandenen Abhängigkeiten und Werkzeugen? Oft reicht eine kleine eigene Umsetzung, wie bei den [Sprachdateien](texte.md#texte-und-sprachdateien) statt i18next.
- **Lizenz:** verträglich mit Apache-2.0? Bewusst nicht im Image sind z. B. Ghostscript und MuPDF (AGPL).
- **Pflegezustand:** letzte Version, Zahl der Betreuer.
- **Eigene Abhängigkeiten:** was sie mit ins Image bringt.

Die Prüfung **Abhängigkeiten** (`.github/workflows/abhaengigkeiten.yml`) meldet im PR neue Laufzeit-Abhängigkeiten als Warnung, entfernte und neue Werkzeuge für Bau und Tests als Notiz und geänderte Versionen in der Zusammenfassung des Laufs – gesperrt wird nichts. Das erledigt das Skript `.github/werkzeuge/abhaengigkeiten-hinweis.py` (nur Python und git); lokal: `python3 .github/werkzeuge/abhaengigkeiten-hinweis.py main HEAD`. Bekannte Sicherheitslücken und unverträgliche Lizenzen prüft im selben Lauf die Dependency Review von GitHub.

**Was heute drinsteckt** – jedes direkt eingebundene Paket mit Zweck, Lizenz und dem, was es mitbringt, dazu die Werkzeuge für Entwicklung und Test – steht auf der erzeugten Seite [Aufbau aus Bestandteilen](bestandteile-aufbau.md) (#1412). Den Zweck eines neuen Pakets trägst du in `.github/werkzeuge/bestandteile-wozu.json` ein (Abschnitt `npm` bzw. `pakete` für `apk add`) und erzeugst die Seite neu; ohne Zweck schlägt die CI fehl. Besonderheiten, die dort nicht stehen:

- `@pdf-lib/fontkit` (einzige Abhängigkeit `pako`, die pdf-lib schon mitbringt) und `@simplewebauthn/server` stehen auf fester Version.
- `poppler-utils` und `setpriv` (beide GPL-2.0-or-later) ruft Ablago als eigene Programme auf; eingebunden werden sie nicht. `tini`, `su-exec` und `setpriv` sorgen dafür, dass Ablago, Vorstart und Werkzeugdienst [ohne root](server.md#ohne-root) laufen.
- Die Ersatzschriften `font-liberation` und `font-dejavu` (mit `fontconfig`, etwa 14 MB) prüft `.github/werkzeuge/schriften-pruefen.mjs` im Image-Workflow ([#1329](https://github.com/motom001/dms/issues/1329)); ohne sie rendert `pdftoppm` PDFs mit nicht eingebetteten Schriften ohne Text.
- **Wo wir selbst bauen und wo nicht:** Die Oberfläche liefert seit [#1468](https://github.com/motom001/dms/issues/1468) ein kleiner eigener Auslieferer aus (`server/src/oberflaeche/auslieferer.ts`, rund 200 Zeilen) statt `@fastify/static`, das 25 Pakete mitbrachte, häufig Hauptversionen wechselte und mehrere Sicherheitsmeldungen hatte. Das lohnt sich dort, weil die Eingabe unsere eigene, beim Bau erzeugte Dateiliste ist: kein Pfad aus der URL erreicht das Dateisystem. **Nicht** selbst gebaut werden Kryptografie, Protokolle und Parser für fremde Eingaben (E-Mails, PDFs, Anmeldung) – dort bleiben gepflegte Bibliotheken.
- Auch bei Werkzeugen gilt: lieber Bordmittel – die Tests laufen mit dem Testläufer von Node.js (`node --test`), ohne eigenes Test-Framework.

**Updates:** Dependabot (`.github/dependabot.yml`) öffnet wöchentlich Pull Requests, Sicherheitsupdates sofort. Die Mail-Pakete `nodemailer`, `imapflow` und `mailparser` verarbeiten fremde E-Mails und kommen deshalb als eigener PR (Gruppe `mail`, auch Hauptversionen), der zügig gemergt wird ([#1413](https://github.com/motom001/dms/issues/1413)); die übrigen kleinen Updates sammelt die Gruppe `klein`.

**Risikosteckbrief einmal im Quartal** ([#1469](https://github.com/motom001/dms/issues/1469), Vorlage [#1413](https://github.com/motom001/dms/issues/1413)): Der Workflow *Risikosteckbrief* (`.github/workflows/risikosteckbrief.yml`, am 2. Januar, April, Juli und Oktober, auch von Hand) nimmt die Bestandteile des letzten Releases (`ablago-bestandteile.csv`) und vergleicht sie mit dem Release von vor etwa drei Monaten. Je Paket der Ebene 1 fragt `.github/werkzeuge/risikosteckbrief.mjs` die npm-Registry, OSV und die OpenSSF-Scorecard ab, für die Systemprogramme den Alpine-Index, release-monitoring.org und (Programme für fremde Dateien) Debian, für Node.js und Alpine endoflife.date. Das Ergebnis ist ein Entwurf im Issue „Risikosteckbrief Qn/JJJJ“.

- **Markiert** werden automatisch: als veraltet markiert, länger als 24 Monate ohne Version, neue Major-Version, neu im Baum, Wechsel der Pflegenden. Dazu kommen die **festen Auslöser**: `postgres` und `pdf-lib` ein Jahr ohne Version; poppler, qpdf, `mailparser`, `pdf-lib` und `yaml` jede neue Meldung.
- **Bewertung und Vorschlag** übernimmt der Entwurf aus `.github/risikosteckbrief.json`. Markierte Zeilen und Pakete ohne Eintrag stehen als „neu bewerten“: Sicherheit bewertet sie, Thomas entscheidet, die neue Bewertung kommt per Pull Request in die JSON-Datei.
- **Nicht öffentlich:** Ob eine Meldung unsere Version betrifft, steht nicht im Issue. Das zeigen der Sicherheits-Reiter ([#1417](https://github.com/motom001/dms/issues/1417)) und die Dependabot-Hinweise. Außer der Reihe meldet sich der wöchentliche Sicherheitsabgleich.
