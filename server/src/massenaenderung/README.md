# Massenänderung (#1414)

**Zweck:** Felder für mehrere Mappen auf einmal ändern – Vorschau und Lauf im Hintergrund. Die Regeln (welche Felder
„dasselbe Feld“ sind, wer es darf, der neue Wert je Modus, welche Automatisierungen eine Änderung auslöst) stehen in
`shared/src/mehrere-aendern.ts`, damit Oberfläche und Server gleich rechnen.

- `mehrere-aendern.ts` – `MehrereAendern`: `darf`, `vorschau`, `starte`, `stand`, `abbrechen` (Tests: `warte`).
- `index.ts` – die einzige Tür. Die Routen stehen in `mappen/mappen.routen.ts` (`/api/mehrere-aendern…`).

**Ablauf**

- Jede Mappe über `MappenDienst.aendereMappe` – mit den Rechten der startenden Person, Prüfregeln, Historie (Eintrag
  „geändert“ mit `massenaenderung: { lauf, feld }`) und Automatisierungen wie von Hand.
- Gleichzeitige Änderungen: Der Lauf gibt seinen Startzeitpunkt als `stand` mit (#609). Wurde das Feld einer Mappe
  seitdem anders gesetzt, lehnt `aendereMappe` in derselben Transaktion ab; die Mappe wird ausgelassen.
- Lösen die Änderungen Automatisierungen aus, wartet der Lauf, bis die Ereignisse der Mappe verteilt sind
  (`Repo.offeneKatalogEreignisse`), und prüft danach Läufe und Wert („nicht übernommen“). Vor jeder Mappe richtet er sein
  Tempo nach der Bremse der Automatisierungen, statt sie auszulösen.
- Stand und Abbrechen im Kurzzustand (`mehrere-aendern`, `mehrere-aendern-stopp`), lesbar aus jedem Prozess; nur die
  eigenen Läufe. Ohne Meldung über fünf Minuten gilt ein Lauf als unterbrochen.

**Abhängigkeiten**

- Bekommt den Kern und `MehrereAendernTeile` (Rechteprüfung, Mappen, Kurzzustand, Verteiler wecken) und über den
  Anschluss `Dienst.automatisierungsBlick` die Automatisierungen und ihre Läufe – den setzt der Motor
  (`automatisierung/motor/`), der über dem Dienst liegt.
- Schicht 3: importiert Kern, `mappen/`, `zugriff/` (je über `index.ts`), `shared/` und die Basis.

**Regeln**

- Recht: „Gesamte Verwaltung“ oder eine Rolle mit „Mehrere Mappen auf einmal ändern“ (Systemfeld `mehrere_aendern` der
  Rolle); nie in einer Vertretung und nie für Pakete oder Systemkonten.
- Nie Passwortfelder, berechnete, zusammengesetzte, eindeutige, geschützte Felder oder Nummernkreise.
