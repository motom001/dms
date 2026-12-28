# Mappentypen (#1073)

**Zweck:** Alles, was einen Mappentyp ausmacht, an einer Stelle: Typen anlegen und ändern, Systemtypen, Nummernkreise,
Passung der Mappen und Pakete am Typ. Schicht 2 der Zielaufteilung – über Kern und Rechteprüfung, neben `mappen/` und
`dokumente/`.

- `mappentypen.dienst.ts` – `MappentypenDienst`: `listeTypen`, `typenFuer`, `rechteUebersicht`, `legeTypAn`,
  `aendereTyp` (mit Stempel- und Erkennungseinstellung, #394, #391, #337; in einer Transaktion, #962; Stand #917),
  `loescheTyp`, `belegteTypen`, `ausDokumentVon`, `typErkennungen`.
- `nur-name.ts` – Typen ohne Zugriff (#2605): `kenntAufbau` (die eine Bedingung) und `gekuerzt` (sonst nur der Name).
- `eingabe.ts` – Eingaben bereinigen (reine Funktionen): `bereinigeTyp`, `bereinigeFeld`, `bereinigeRegister`,
  `bereinigeTrefferlisten`, `behalte…` beim Ändern, `liesStand` (#609), Beschriftungen (#728, #729).
- `passung.ts` – `Passung`: Passt eine Mappe zu ihrem Typ? `pruefePassung`, `passungFuer`, `pruefeUnpassende`,
  `passungNachziehen` (beim Start).
- `nummernkreise.ts` – `Nummernkreise` (#171): Kreise pflegen, Zählerstand, Nummern nachträglich vergeben (Auftrag);
  `ARCHIV_KREIS` (#345).
- `systemtypen.ts` – `Systemtypen`: `sichereSystemtypen` (Schritt der Mappentypen in der Systemausstattung, #963),
  Benutzer-Mappen für die Benutzerverwaltung (`benutzerspiegel`, `entferneBenutzerMappe`, `weitereRollen`),
  `ablageortTyp` (#883), Spur im Verwaltungsmodus (#820).
- `zusammengesetzt.ts` – Zusammengesetzte Felder (#1050) nach einer Änderung des Typs: `doppelteNachher` (Rückfrage mit
  Anzahl, 409) und `neuBerechnen` (Werte aller Mappen in derselben Transaktion wie der Typ).
- `pakete-am-typ.ts` – `TypPakete` (#686): `paketeAmTyp`, `setzePaketVerwehrt`, `paketSiehtNicht` (Zustellung).
- `index.ts` – die einzige Tür. `mappentypen.routen.ts` (Routen, #960) holt `routen.ts` direkt.

**Abhängigkeiten**

- Jede Klasse bekommt den **Kern** (`repo`, `einstellungen`, `inEinemZug`, `historie`, `anlaesse`, `system()`,
  `paketVerwehrt()`, `ablageortId()`), `TypPakete` und `Systemtypen` dazu die Rechteprüfung (`ZugriffDienst`).
- Was noch im Dienst liegt, kommt über einen Anschluss je Klasse herein: Stempel, Erkennung und Berechtigungen am Typ
  (`MappentypenAnschluss`), „passt nicht“-Aufgaben, Archivkreis, Titel, Aufträge, Systemmappen schreiben und löschen,
  Benutzer spiegeln, Kurzzustand.
- Importiert nur sich selbst, Kern und Rechteprüfung (je über `index.ts`), `shared/` und die Basis – geprüft mit
  `npm run lint:abh` (Regel `fachordner`, Schicht 2 in `SCHICHTEN`).
- Wer Mappentypen braucht, ruft die Klasse am Dienst (`dienst.mappentypen.…`, `dienst.passung.…` usw.; seit #1079 ohne
  Weiterleitungen im Dienst); die Systemausstattung
  bekommt `sichereSystemtypen` beim Zusammenbau.

**Regeln**

- Keine Fachlogik anderer Bereiche hier: Braucht ein Mappentyp etwas von dort, kommt es über den Anschluss.
- `kern.repo` bei jedem Aufruf neu holen (Getter `repo`) – in einer Transaktion sieht es deren Änderungen.
- Über den Anschluss: Stempel am Typ (`mitStempel` seit #1077 in `ausgang/`, `pruefeStempelTyp`/`setzeStempelTyp` in
  `pdf-bearbeiten/`), Berechtigungen am Typ (`berechtigungenAusEingabe`, seit #1076 in `berechtigungen/`), Titel und
  Archivkreis (seit #1074 in `mappen/`). Seit #1078 hier: `ausPostZiele` (#937) und die KI-Freigabe
  (`ki-typen.ts`, `KiTypen`, #796). Seit #1639 die Ausnahmen „Hier nie automatisch zuordnen“ (`zuordnen-typen.ts`,
  Einstellung `zuordnen_typen`; `zuordnenFolgt`, `zuordnenAusnahmen`, `zuordnenAngleichen` am `MappentypenDienst`).
- Neuer Code ohne neue Einträge in `eslint-suppressions.json` (umgetragen: drei `complexity` und ein
  `no-unused-vars` in `eingabe.ts`, ein `no-unused-vars` in `mappentypen.dienst.ts`, ein `max-lines-per-function` in
  `systemtypen.ts`).

Mehr im Entwicklerhandbuch unter *Fachbereiche des Servers → Mappentypen*.
