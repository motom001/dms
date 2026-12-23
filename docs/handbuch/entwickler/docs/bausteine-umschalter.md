# Umschalter

`Umschalter` (#1002) ist ein Segmentknopf: zwei bis vier gleichrangige Wahlen nebeneinander, genau eine ist an. Er ändert, **wie** etwas arbeitet – etwa „Fragen · Tipps · Handbuch“ im Assistenten unten rechts (`web/src/begleiter/Begleiter.tsx`, #1219) oder „Liste · Monat · Jahr“ in Zu erledigen.

## Wofür { #wofuer }

Für zwei bis vier gleichrangige Wahlen, von denen genau eine gilt, und die ändern, **wie** etwas Gleiches arbeitet oder aussieht. Für Reiter mit eigenem Inhalt darunter (Register einer Mappe) gibt es die Registerkarten ([Reiter](bausteine-reiter.md)). Etwas, das an oder aus ist, ist ein [Schalter](bausteine-schalter.md).

**Passende Muster im Musterkatalog:** [C17 Umschalter für zwei bis vier gleichrangige Wahlen](https://help.ablago.app/grundsaetze/musterkatalog/#c17), [D6 Am Handy](https://help.ablago.app/grundsaetze/musterkatalog/#d6).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Klick auf eine Wahl wählt sie; die gewählte bleibt ruhig, die anderen bekommen beim Darüberfahren eine Fläche. |
| **Tastatur** | Wie bei Optionsfeldern: Tab erreicht nur die gewählte Wahl; Pfeiltasten (links/rechts und hoch/runter, am Ende wieder vorn) sowie Pos1 und Ende wählen und bleiben in der Gruppe; Tab führt weiter. |
| **Finger** | Jede Wahl ist mindestens 44 × 44 px groß ([Am Handy](bausteine.md#handy)). Lange Wahlen stehen mit `schmalUntereinander` am Handy untereinander, so breit wie die Spalte. |

## Was es bedeutet { #bedeutung }

- **Gewählt** ist nicht nur an der Farbe zu erkennen: gefüllt, fett und mit Rahmen in der Akzentfarbe. Die fette Schrift ändert die Breite nicht (#1175): Unsichtbar hält jede Wahl den Platz für ihren fetten Text – beim Wechsel springt nichts.
- **Unauffällig:** kleine Schrift, leise Farbe – er steht neben einem Feld, ohne wie eine Haupthandlung zu wirken.
- **Merken** ist Sache der Seite (z. B. als Einstellung der Person mit `d.setzeEinstellung`).

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| gewählt | `wert` | Fläche `--akzent-zart`, Rahmen `--akzent`, fett |
| nicht gewählt | – | ohne Fläche, Schrift `--leise` |
| Maus darüber | – | Schrift `--tinte`, Fläche `--senke` (nicht bei der gewählten) |
| Tastaturfokus | – | Ring 2 px in `--akzent` |
| zwei, drei Wahlen | `wahlen` | nebeneinander |
| Hauptfrage einer Seite | `gross` | Schrift und Höhe wie ein Feld, etwa in „Was Ablago darf“ (#2385) |
| gesperrt | `gesperrt` an der Wahl | ausgegraut, nicht wählbar; die Pfeiltasten überspringen sie, der Grund steht daneben |
| lange Wahlen am Handy | `gross` | für die Hauptfrage einer Seite: größere Schrift und Knöpfe, optional |
| `schmalUntereinander` | untereinander, so breit wie die Spalte |

![Bereich „Umschalter“ der Musterseite: zwei und drei Wahlen, lange Wahlen](bilder/muster-umschalter.png){ loading=lazy }

![Bereich „Umschalter“ dunkel](bilder/muster-umschalter-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

- **Für Bildschirmleser** eine Gruppe von Optionsfeldern (`role="radiogroup"` mit der Beschriftung, je Wahl `role="radio"` mit `aria-checked`) – angesagt wird, was gerade gewählt ist.
- **Tastatur** wie bei Optionsfeldern (siehe oben); nur die gewählte Wahl ist ein Halt für Tab.
- Die gewählte Wahl ist nicht nur an der Farbe zu erkennen (Rahmen und fette Schrift).

## Code { #code }

```tsx
import { Umschalter } from '../bausteine';

<Umschalter wert={art} setze={waehle} beschriftung={t('ablage.startfeld.art')}
  wahlen={[{ wert: 'fragen', text: t('ablage.startfeld.fragen') }, { wert: 'suchen', text: t('ablage.startfeld.suchen') }]} />
```

| Angabe | Wofür |
| --- | --- |
| `wert` | die gewählte Wahl |
| `setze(wert)` | wird mit der neuen Wahl aufgerufen – per Klick, Tipp oder Pfeiltaste |
| `wahlen` | `{ wert, text }` – zwei bis vier, kurz (ein Wort); optional `zusatz` (Etikett hinter dem Text) und `gesperrt` |
| `beschriftung` | Name der Gruppe für Bildschirmleser, z. B. „Fragen oder suchen“ |
| `anker` | Sprungziel für Rundgänge und Tipps (`data-anker`), optional |
| `gross` | für die Hauptfrage einer Seite: größere Schrift und Knöpfe, optional |
| `schmalUntereinander` | lange Wahlen (#1217, „Neue Mappe · Vorhandene Mappe · Nur erledigen“): am Handy (bis 600 px) untereinander statt abgeschnitten, optional |

**Lange Wahlen** passen am Handy nicht nebeneinander; mit `schmalUntereinander` stehen sie dort untereinander, so breit wie die Spalte (Beispiel: „Wohin gehört das?“ auf *Dokument übernehmen*, `web/src/ablage/WohinGehoert.tsx`).

### Bestand { #bestand }

Ältere Stellen mit der Klasse `segmente` in `web/src/stile/` (Liste · Monat · Jahr in *Zu erledigen*, Schriftgröße in Mein Konto) stellt um, wer sie ohnehin ändert.

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/umschalter/Umschalter.tsx`, Aussehen: `Umschalter.module.css`
- Musterseite: `web/src/bausteine/umschalter/muster.tsx` – Bereich **Umschalter**: zwei und drei Wahlen, dazu lange Wahlen, die am Handy untereinander stehen
- Test: `web/test/baustein-umschalter.test.ts`
