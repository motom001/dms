# E-Rechnung über den Zusatzdienst (#2140)

**Zweck:** E-Rechnungen prüfen und lesbar anzeigen über einen optionalen Zusatzdienst im Heimnetz (Validator und
Visualisierung der KoSIT, Beispiel in `deploy/beispiele/e-rechnung`). Ablago selbst bleibt ohne Java. Schicht 3 der
Zielaufteilung. Erkennen und Vorbelegen aus dem XML (#1043) liegen weiter in `erkennung/` und `pdf/`.

- `erechnung.dienst.ts` – `ERechnungDienst`: Einstellung (Adresse, Schlüssel `erechnung_dienst`), „Verbindung testen“,
  Stand eines Dokuments (E-Rechnung ja/nein, Prüfergebnis) und die lesbare Ansicht als HTML.
- `zusatzdienst.ts` – `Zusatzdienst`: HTTP-Aufrufe `GET /status`, `POST /pruefen`, `POST /anzeigen` mit Zeit- und
  Größengrenzen; `ZusatzdienstFehler` nennt die Art (nicht erreichbar, Zeit, Antwort, abgelehnt, ausgelastet).
- `erechnung.routen.ts` – `GET /api/dokumente/:id/erechnung` und `…/ansicht` (Recht zum Lesen des Dokuments),
  `GET`/`PUT /api/werkbank/erechnung` und `POST /api/werkbank/erechnung/test` (Werkbank, Bereich Pakete).
- `index.ts` – die einzige Tür.

**Abhängigkeiten**

- Kern (Einstellungen, Repo, Dateien), über den Anschluss das Auspacken einer E-Rechnung aus einem PDF
  (`pdf/erechnung.ts`, im Arbeiter); Tests ersetzen dort auch den Zusatzdienst.
- `shared/src/erechnung.ts` (Wurzel erkennen) und `shared/src/erechnung-pruefung.ts` (Antworten lesen, Ansicht ohne
  Skripte), Grenzen aus `grundlagen/grenzen.ts`.

**Regeln**

- Ohne eingetragene Adresse liest der Dienst keine Datei und ruft nichts auf – alles bleibt wie vor #2140.
- Jede Antwort des Zusatzdienstes gilt als nicht vertrauenswürdig: Größe begrenzt, nur bekannte Felder, Texte gekürzt.
  Die Ansicht wird wie jede Datei mit der Sandbox-CSP ausgeliefert und im iframe mit `sandbox=""` gezeigt.
- Das Original bleibt unverändert archiviert; die lesbare Ansicht entsteht bei jedem Öffnen neu.
- Gemerkt wird nur im Arbeitsspeicher und begrenzt: ob eine Datei eine E-Rechnung ist (je SHA-256) und das
  Prüfergebnis je Datei und Adresse für einen Tag.
