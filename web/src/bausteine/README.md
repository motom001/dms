# Bausteine der Oberfläche

Kleine Teile, aus denen jede Seite besteht – überall gleich im Aussehen, im Verhalten und in der Barrierefreiheit (#967).
Ausführlich im Entwicklerhandbuch unter **Gestaltung und Bausteine**
(`docs/handbuch/entwickler/docs/bausteine.md`).

- **Importieren nur über `index.ts`:** `import { Feld } from '../bausteine'` – nie aus den Unterordnern.
- **Je Baustein ein Ordner:** Komponente (`Feld.tsx`), Aussehen als CSS Module (`Feld.module.css`, Werte nur aus
  `web/src/tokens.css`) und `muster.tsx` mit jedem Zustand für die Musterseite.
- **Benannte Varianten statt Schalter** (`Feld`, `HakenFeld`, `FeldGruppe`), keine Gottkomponente.
- **Neues streng, Bestand beim Anfassen** – kein Großumbau.
- **Leitsätze für Knöpfe (#1210):** Blau ist die Hauptaktion, Grün nur „+ …“, Verwerfen ist ein Knopf mit Rand, auf der
  Seite ist nichts rot (Gefahr wie Neben mit Symbol), rot gefüllt nur in der Rückfrage, gesperrt in zwei Formen (blass ·
  gestrichelt mit Schloss und ⓘ). Keine Farbklassen über `className` am Knopf (ESLint `ablago/knopf-farben`).
- **Leitsatz 8 (#1289): Ein Rand heißt „Knopf“.** Reine Kennzeichen sind `Etikett`e ohne Rand und ohne Klick; was
  klickbar ist, ist ein `Knopf` oder `KnopfLink`. Globale Knopf-Klassen (`.knopf`, `.textknopf` …) und `.chip` gibt es nicht
  mehr (#1270): Eine Umgebung passt einen Knopf über `[data-knopf="…"]` an, ein Etikett über `[data-etikett]`.
- **Schalter oder Haken (#1188):** `Schalter` = etwas ist an oder aus (Funktion, Dienst, Automatisierung), Beschriftung
  ohne Verb. `HakenFeld` = Auswahl oder Option. Wo ein Schalter steht, wiederholt „Stand“ den Zustand nicht.
- **Herkunft immer per `PaketChip` (#1192):** Paket-Symbol und Name hinter dem Namen, nie „aus Paket“ ohne Namen, nie eine
  eigene Zeile; eigene Einträge ohne Chip, Mitgeliefertes „Ablago“.
- **Am Handy 44 × 44 px:** Jedes Bedienelement hat bei `(pointer: coarse)` eine Tippfläche von mindestens 44 × 44 px,
  ohne Überlappen; mit der Maus bleibt alles gleich (#1027). Die Rauchtests messen das auf der Musterseite.

## Musterseite

`/muster` zeigt jeden Baustein in jedem Zustand, hell und dunkel umschaltbar. Nur im Entwicklungsmodus (`npm run dev`)
und im Testbau (`VITE_MUSTER=1 npm run build`); der Produktivbau enthält sie nicht. Die Rauchtests fotografieren sie
und prüfen sie mit axe-core (`web/rauchtest/muster.mjs`).

Neuer Baustein: Ordner anlegen, in `index.ts` ausgeben, in `BAUSTEINE` in `muster.tsx` eintragen.

| Baustein | Wofür |
| --- | --- |
| `Feld`, `HakenFeld`, `FeldGruppe` | Rahmen für Eingaben: Beschriftung, Eingabe, Fehler, Hinweis, Hilfesymbol, `aria`; `beschriftungVerbergen`, `kopfZusatz`, `anker`; Kind als Funktion `(v) => …` |
| `Knopf`, `KnopfLink`, `knopfAussehen` | Knöpfe, aus `@basis-app/ui` (`ActionButton`, `buttonLook`): Arten Haupt (blau), Anlegen (grün, „+ …“), Neben, Gefahr (mit Symbol und Rückfrage), Sonderform (`eigen`); Wege (`KnopfLink`, auch als Verweis); gesperrt in zwei Formen mit Erklärung am Knopf, „läuft“, Ergebnis am Knopf, Fehler aus asynchronen Handlern |
| `Rueckfragen` | Das Fenster zu `rueckfrage()`/`hinweis()` (#355, #1210): „Abbrechen“ als Neben, Bestätigung blau – bei Gefahr rot gefüllt, nur hier |
| `Fenster`, `FensterSchritte`, `FensterSchritt` | Großes Fenster über der Seite für Abläufe mit Schritten (#2213), aus `@basis-app/ui` (`Dialog`): ✕, Esc und Zurück schließen, Fuß mit Hinweis und Knöpfen bleibt unten, Schritte mit Zustand |
| `Auswahl` | Einen Eintrag aus einer langen Liste wählen (#2192, #2193, #2206), aus `@basis-app/ui` (`Picker`): Suche, Gruppen mit Überschrift, Einrückung und Symbole wie die Navigation, „Vorschläge“ oben, „+ … anlegen“; `inline` oder als Klappliste, Suche auf dem Server mit `filter={false}` |
| `Speicherleiste`, `useEntwurf` | Leiste unten in Formularen (#370, #1210): „… löschen“ links (`loeschen`, Gefahr mit Rückfrage, auf Wunsch `mitGrund`), „Verwerfen“ mit Rand, Hauptknopf blau; `nurLesen` ohne Verwerfen und Speichern |
| `Schalter` | Schiebeschalter für an/aus (#1188), `role="switch"`, Zustand auch als Wort, sofort wirksam mit Promise |
| `Etikett`, `etikettArt` | Reines Kennzeichen ohne Rand (#1289), aus `@basis-app/ui` (`Tag`): Arten leise, info, gut, warn, schlecht; Punkt, klein; gewählter Eintrag mit Knopf zum Entfernen |
| `Zahl` | Zahl hinter einem Eintrag der Navigation (#1287, Leitsatz 9), aus `@basis-app/ui` (`Count`): Arten menge (leise), wartet (fett, mit Text für Screenreader), warnung (gelb); die 0 steht immer da |
| `Kachel`, `Kacheln` | Ein Weg mit einer Zahl (#1271, #1284): Startseite der Ablage und Übersicht der Werkbank gleich; leer grün nur mit `leerGut`; Raster, schmal als Zeilen |
| `PaketChip` | Herkunft aus einem Paket (#1192): Symbol und Name, Tooltip mit Version, Link zur Paketseite; sieht aus wie ein Etikett; „Ablago“ für Mitgeliefertes |
| `Aufklapper` | Kopf eines Abschnitts oder Zeile einer Liste zum Auf- und Zuklappen (#1270), aus `@basis-app/ui` (`Disclosure`): Pfeil, `aria-expanded`, `aria-controls` |
| `Reiter`, `ReiterFlaeche` | Register über einem Inhalt (#1210), aus `@basis-app/ui` (`Tabs`, `TabPanel`): ein aktives Aussehen, Tastatur und `aria` nach WAI-ARIA |
| `Tabelle` | Zeilen mit Spalten, jede führt zu einer Seite (#1030): breit eine Tabelle, schmal eine Liste mit den ersten zwei Spalten; leer ein ruhiger Satz |
| `ZeitraumEingabe`, `ProzentEingabe` | Eingaben mit Einheit (#1035): Zahl und Einheit („3 Monate“, Einzahl/Mehrzahl), Zahl mit „%“ – im Feldrahmen oder mit eigener Beschriftung |
| `Suchfeld`, `ListenSuche`, `FilterHaken`, `PaketFilter`, `KeineTreffer`, `Fundstellen`, `useListenSuche`, `KopfSuche` | Suche (#978, #994, #1218): das Suchfeld aller Listen (aus `@basis-app/ui`, `SearchField`), das Muster „Liste in der Mitte: Suchfeld oben, Filter darunter“ mit Trefferzahl, Fundstellen und Paketfilter, und das Suchfeld der Kopfzeile mit „/“, Bereich als Chip und „Suchen in ▾“ |
| `Umschalter` | Segmentknopf (#1002): zwei bis vier gleichrangige Wahlen, genau eine an – z. B. „Fragen · Tipps · Handbuch“; Optionsfelder für Screenreader, Pfeiltasten |
| `Fassungen`, `GeloeschteEintraege` | Wer hat wann was geändert (#1006): Bereich „Fassungen“ eines Editors der Werkbank – Liste mit lesbaren Änderungen, vergleichen, wiederherstellen mit Vorschau; gelöschte Einträge unter einer Liste |
| `Bereich`, `useBereiche`, `fehlerBereiche` | Editor rechts (#1000), aus `@basis-app/ui` (`useSections`, `SectionJumps`, `Section`): Sprungleiste mit „Alle aufklappen / Alle zuklappen“, Bereiche zum Auf- und Zuklappen (neu offen, sonst wie zuletzt auf diesem Gerät, Anker öffnet), Fehler öffnen ihren Bereich; unter drei Bereichen ohne Leiste |
| `Menue` | Knopf, der Handlungen öffnet (#1211, #1212): „Mappe ▾“, „⋯“; Gruppen, Symbole, gesperrte Punkte mit Grund darunter, Gefahr abgesetzt am Ende mit Rückfrage (auf Wunsch `mitGrund`); am Handy als Blatt |
| `Wahlhaken` | Haken zum Auswählen von Zeilen (#1211): ohne sichtbare Beschriftung, `setze(an, bereich)` mit Umschalttaste, `teilweise` im Kopf; 44 px am Handy |
| `Kartenfluss`, `Kartenkatalog` | Ablauf aus Karten, die sich wie Sätze lesen (#2310), aus `@basis-app/ui` (`CardFlow`, `CardCatalog`): Werte im Satz öffnen eine kleine Auswahl, „…“ und Ziehen verschieben, auch in Gruppen und nach „Sonst“; Katalog im Fenster mit Suche – Automatisierungen und ihre Vorlagen |
| `Mehrfachauswahl` | Mehrere Einträge wählen (#1211, aus `ablage/` hierher): Suchfeld mit Vorschlägen, Gewähltes darunter mit leisem „Entfernen“ |
| `Schrittleiste`, `Knopfleiste`, `useSchrittAnfang` | Ablauf in Schritten (#1515, #2644): oben die Leiste mit den Schritten, unten fest die Knöpfe – Hauptknopf ganz rechts, links davon „Zurück“ bzw. „Abbrechen“ –, jeder Schritt beginnt oben. Jedes Fenster und jeder Schritt nutzt diese Leiste |
| `Platzhalter`, `usePlatzhalterEinsetzen` | Platzhalter zum Anklicken (#1177): verständlicher Name, technischer Platzhalter im Tooltip, gruppiert nach „Allgemein“ und Mappentyp; Einsetzen an der Schreibmarke – Titel-Vorlage, Zusammengesetzt, Automatisierungen, Ablaufvorlagen |
