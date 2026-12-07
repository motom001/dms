# Tabelle

`Tabelle` (#1030) zeigt Zeilen mit Spalten, jede Zeile führt zu einer Seite – meist einer Mappe. Breit ist sie eine Tabelle, schmal (am Handy oder in einer schmalen Spalte) eine Liste mit den ersten zwei Spalten, wie die Trefferlisten der Ablage. Ohne Zeilen steht ein ruhiger Satz statt einer leeren Tabelle. Genutzt von der Feldart **Tabelle** in der Mappe (`web/src/ablage/Tabellenfeld.tsx`).

## Wofür { #wofuer }

Für eine kurze Liste von Einträgen mit mehreren Angaben je Eintrag, bei der jede Zeile zu einer Seite führt (Positionen einer Rechnung, verknüpfte Mappen). Kein Sortieren, keine Summen und kein Bearbeiten in der Zeile: Das bleibt der Seite dahinter. Zeilen zum Auswählen bekommen einen [Wahlhaken](bausteine-wahlhaken.md); eine durchsuchbare Liste nimmt die [Suche](bausteine-suche.md).

**Passende Muster im Musterkatalog:** [C8 Ein Link führt woanders hin](https://help.ablago.app/grundsaetze/musterkatalog/#c8), [C11 Verknüpfungen als Abschnitte mit Anzahl](https://help.ablago.app/grundsaetze/musterkatalog/#c11), [D6 Am Handy](https://help.ablago.app/grundsaetze/musterkatalog/#d6).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Klick irgendwo in der Zeile öffnet ihr Ziel; die Zeile unter der Maus bekommt eine Fläche, der Verweis in der ersten Spalte wird unterstrichen. |
| **Tastatur** | Tab erreicht je Zeile den Verweis in der **ersten Spalte**; Enter öffnet ihn. Knöpfe im Fuß („+ Position“) folgen danach. |
| **Finger** | Schmal ist jede Zeile ein Listeneintrag; die Verweise sind mindestens 44 px hoch ([Am Handy](bausteine.md#handy)). |

## Was es bedeutet { #bedeutung }

Jede Zeile ist ein Weg zu einer Seite. Zahlen und Beträge stehen rechtsbündig. Ist die Tabelle leer, sagt ein ruhiger Satz, was fehlt („Noch keine Positionen“) – keine leere Tabelle mit Spaltenköpfen. Schmal zeigt die Liste nur die ersten zwei Spalten; alles Weitere steht auf der Seite dahinter.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| breit | eigener Rahmen ab `breitAb` (Vorgabe 480 px bzw. 110 px je Spalte) | Tabelle mit Spaltenköpfen |
| schmal | eigener Rahmen schmaler | Liste mit den ersten zwei Spalten |
| leer | keine `zeilen` | der Satz aus `leer` |
| Zeile unter der Maus | – | Fläche `--senke`, Verweis unterstrichen |
| Tastaturfokus | – | Ring 2 px in `--akzent` am Verweis |

![Bereich „Tabelle“ der Musterseite: breit, schmal und leer](bilder/muster-tabelle.png){ loading=lazy }

![Bereich „Tabelle“ dunkel](bilder/muster-tabelle-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

- Tabelle bzw. Liste tragen `beschriftung` als `aria-label` („Positionen“).
- Die **erste Spalte** ist der Verweis (Tastatur, Bildschirmleser); der Klick auf die ganze Zeile ist nur eine Abkürzung für die Maus – niemand ist darauf angewiesen.
- Breit ist es eine echte `<table>` mit Spaltenköpfen, schmal eine `<ul>`.

## Code { #code }

```tsx
import { Knopf, Tabelle } from '../bausteine';

<Tabelle beschriftung={t('…positionen')} spalten={spalten} zeilen={zeilen} leer={t('…noch-keine')}
  fuss={<Knopf art="anlegen" groesse="klein" onClick={neu}>{t('…neu')}</Knopf>} />
```

| Angabe | Wofür |
| --- | --- |
| `beschriftung` | Name für Bildschirmleser, z. B. „Positionen“ (`aria-label` an Tabelle bzw. Liste) |
| `spalten` | `{ key, titel, rechts? }` – `rechts` für Zahlen und Beträge |
| `zeilen` | `{ key, ziel, zellen, ersatz }` – `ziel` ist ein Weg in Ablago; `ersatz` steht in der ersten Spalte, wenn sie leer ist |
| `leer` | Satz ohne Zeilen, z. B. „Noch keine Positionen“ |
| `fuss` | unter den Zeilen, z. B. „+ Position“ und „weitere anzeigen“ |
| `breitAb` | ab dieser Breite eine Tabelle; Vorgabe 480 px bzw. 110 px je Spalte |

- **Schmal oder breit** misst der Baustein selbst (`ResizeObserver` am eigenen Rahmen) – nicht die Breite des Fensters.
- Kein Sortieren, keine Summen und kein Bearbeiten in der Zeile: Das bleibt der Seite dahinter.

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/tabelle/Tabelle.tsx`, Aussehen: `Tabelle.module.css`
- Musterseite: `web/src/bausteine/tabelle/muster.tsx` – Bereich **Tabelle**: breit, schmal und leer
- Erster Nutzer: `web/src/ablage/Tabellenfeld.tsx` (Feldart Tabelle)
