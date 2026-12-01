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
- `nachsehen.routen.ts` – `/api/nachsehen` (Liste, Anzahl, Bewertung, Rückgängig); `http/routen.ts` holt sie direkt.
- `index.ts` – die einzige Tür.

**Abhängigkeiten**

- Über den Anschluss am Dienst (`dienst/dienst.ts`): Repo, Rechteprüfung, `mappen.aendereMappe`,
  `post.zuordnungZurueck`, `loeschen.loescheMappe`, lesbare Werte aus der Historie, Aufgaben erledigen.
- Importiert nur sich selbst, die Basis und `shared/` – geprüft mit `npm run lint:abh` (Regel `fachordner`).

**Regeln**

- Ablago überschreibt nie: Rückgängig setzt nur Felder zurück, die noch den Wert von Ablago haben; was bleibt, steht
  in Worten im Hinweis.
- Das Nachweis-Journal zählt je Tag (`betrieb.automatisch`), nicht je Eintrag. Der Vollexport enthält die Einträge
  nicht (Grund in `export/vollexport-quelle.ts`).
