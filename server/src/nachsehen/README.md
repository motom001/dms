# Zum Nachsehen (#1568)

**Zweck:** Was Ablago bei „Was Ablago darf“ → „Alles erledigen, ich prüfe danach“ von sich aus übernommen hat – Post
zugeordnet, leere Felder ausgefüllt, Mappe angelegt –, je Eintrag mit Grund. Dazu Bewerten („Passt“, „Falsch“) und
Rückgängig über den normalen Änderungsweg. Schicht 3 der Zielaufteilung – über Mappen, Post, Löschen und Kern.

- `nachsehen.ts` – `Nachsehen`: `notiere` (aus `erkennung/erledigen.ts`), `liste` und `offene` (nur lesbare Mappen),
  `rueckgaengig` je Art (Felder nur, wenn sie noch den Wert von Ablago haben; Zuordnung samt der daraus gefüllten
  Felder; angelegte Mappe in den Papierkorb, wenn sie seitdem niemand geändert hat), `bewerte` (nur mit Bearbeiten),
  `passtAusAufgabe` und `rueckgaengigAusAufgabe` (Aufgabe „Automatisch zugeordnet – bitte prüfen“, #337).
- `speicher.ts` – `Nachsehspeicher` und die Fassung im Arbeitsspeicher (Tests); `pg.ts` – Tabelle `nachsehen`
  (Migration 128), angebunden in `start/dokumente.ts`.
- `allesPasst` und `wiederOffen` (#2392): genau die mitgeschickten Einträge bestätigen bzw. die eigene Bestätigung zurücknehmen.
- `nachsehen.routen.ts` – `/api/nachsehen` (Liste, Anzahl, Bewertung, Alles passt, Rückgängig); `http/routen.ts` holt sie direkt.
- `index.ts` – die einzige Tür.

**Abhängigkeiten**

- Über den Anschluss am Dienst (`dienst/dienst.ts`): Repo, Rechteprüfung, `mappen.aendereMappe`,
  `post.zuordnungZurueck`, `loeschen.loescheMappe`, lesbare Werte aus der Historie, Aufgaben erledigen.
- Importiert nur sich selbst, die Basis und `shared/` – geprüft mit `npm run lint:abh` (Regel `fachordner`).

**Regeln**

- Von sich aus zeigt und zählt die Liste nur, was zählt (#2392, `aktuell`): offen, höchstens `NACHSEHEN_TAGE` alt und nicht nur
  Von, Datum oder Betreff am Brief (`nurAmBrief`). `?alles=1` zeigt den Rest. Der Grund nennt die Quelle, nie die Einstellung.
- Ablago überschreibt nie: Rückgängig setzt nur Felder zurück, die noch den Wert von Ablago haben; was bleibt, steht
  in Worten im Hinweis.
- Das Nachweis-Journal zählt je Tag (`betrieb.automatisch`), nicht je Eintrag. Der Vollexport enthält die Einträge
  nicht (Grund in `export/vollexport-quelle.ts`).
- Die Liste zeigt höchstens 200 Einträge (`NACHSEHEN_SEITE`) – gezählt **nach** dem Rechtefilter; dafür liest sie
  seitenweise, höchstens `NACHSEHEN_SEITEN` Seiten (#1784). Aufgabe und Eintrag finden sich direkt über `aufgabe`.
- Endgültig gelöscht (Ereignis `mappe.endgueltig_geloescht`, Abnehmer `nachsehen`): Einträge mit dieser Mappe oder
  Post gehen mit, denn sie enthalten übernommene Werte (#1784). Im Papierkorb bleiben sie für das Wiederherstellen.
- Verwaist (#1854): Nachts (Stunde 3, Ortszeit, `start/hintergrund.ts`) entfernt `raeumeVerwaisteAuf` Einträge, deren
  Mappe oder Post es weder in der Ablage noch im Papierkorb gibt – gelöscht vor #1784 oder ein aufgegebenes
  Löschereignis. Ob es sie gibt, sagt der Anschluss (`vorhanden`); Einträge zu Dingen im Papierkorb bleiben.
