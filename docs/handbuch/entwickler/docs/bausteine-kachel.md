# Kachel

`Kachel` ist ein Weg mit einer Zahl – auf der **Startseite der Ablage** und auf der **Übersicht der Werkbank** gleich (#1271, #1284). Fläche wie der Inhalt, Rand, oben der Titel, groß die Zahl in der Akzentfarbe, darunter leise eine Zeile. Die ganze Kachel ist ein Link. Mehrere Kacheln stehen in `Kacheln`, einem Raster; unter etwa 420 px Breite wird jede Kachel zur Zeile (Titel links, Zahl rechts).

## Wofür { #wofuer }

Für einen Überblick, der zugleich ein Weg ist: „Zu erledigen 3“ führt zu Zu erledigen. Eine Zahl hinter einem Eintrag der Navigation ist eine [Zahl](bausteine-zahl.md); eine Handlung ist ein [Knopf](bausteine-knopf.md). Hinweise und Warnungen gehören nicht in eine Kachel, sondern als Hinweis darunter ([Hinweis in der Übersicht](bausteine.md#hinweis-uebersicht)).

**Passende Muster im Musterkatalog:** [C8 Ein Link führt woanders hin](https://help.ablago.app/grundsaetze/musterkatalog/#c8), [B8 Hinweis in der Übersicht](https://help.ablago.app/grundsaetze/musterkatalog/#b8), [D3 Sätze, die stimmen](https://help.ablago.app/grundsaetze/musterkatalog/#d3).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Klick irgendwo auf die Kachel öffnet ihr Ziel; beim Darüberfahren wird der Rand blau. |
| **Tastatur** | Tab erreicht jede Kachel als einen Link; Enter öffnet sie. |
| **Finger** | Die ganze Kachel ist die Tippfläche; am schmalen Bildschirm ist jede Kachel eine Zeile über die ganze Breite. |

## Was es bedeutet { #bedeutung }

**Regeln:** Kacheln sind neutral; Farbe trägt nur die Zahl. Grün heißt „gut“ – ein leerer Bereich ohne Auftrag (keine Favoriten) steht leise. Hinweise und Warnungen gehören nicht in eine Kachel, sondern als Hinweis darunter (Werkbank-Übersicht).

Für die Person heißt das: **Blaue Zahl** – so viele sind es, ein Klick führt hin. **Grün mit Haken** – leer, und das ist gut („Nichts zu erledigen“); das gibt es nur, wo leer „erledigt“ heißt (Zu erledigen, Neue Post). **Leiser Satz** statt der 0 – leer, aber kein Erfolg. **„…“** – lädt noch.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| mit Zahl | `wert` | Zahl groß in `--akzent`, darunter leise `unter` |
| leer und erledigt | `wert={0}`, `leer`, `leerGut` | grün mit Haken und dem Satz aus `leer` |
| leer ohne Erfolg | `wert={0}`, `leer` | Satz aus `leer` leise |
| lädt oder wird gezählt | `wert={null}` | „…“ leise, dieselben Punkte wie beim [Baustein Zahl](bausteine-zahl.md#zustaende), Screenreader „wird gezählt“ |
| Text | `wert` als Text (Datum, Version) | wie eine Zahl |
| Maus darüber | – | Rand `--akzent` |
| Tastaturfokus | – | Ring 2 px in `--akzent` mit Abstand |
| schmal | unter etwa 420 px | eine Zeile: Titel links, Zahl rechts |

![Bereich „Kachel“ der Musterseite: mit Zahl, leer und erledigt, leer ohne Erfolg, lädt, Text](bilder/muster-kachel.png){ loading=lazy }

![Bereich „Kachel“ dunkel](bilder/muster-kachel-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

Die Kachel ist ein einziger Link; vorgelesen werden Titel, Zahl und die Zeilen darunter in dieser Reihenfolge. „Erledigt“ hängt nicht nur an der grünen Farbe: Haken und Satz sagen es auch. Der Fokus ist hell und dunkel sichtbar.

## Code { #code }

```tsx
import { Kachel, Kacheln } from '../bausteine';

<Kacheln>
  <Kachel name="eingang" to="/ablage/eingang" titel={t('ablage.startseite.zu-erledigen')} wert={zahl}
    leer={t('ablage.startseite.nichts-zu-erledigen')} leerGut />          // 0: grün mit Haken – erledigt
  <Kachel name="wahl" to="/ablage/favoriten" titel={t('ablage.startseite.favoriten')} wert={favoriten}
    leer={t('ablage.startseite.noch-keine-der-stern')} />                // 0: leise – leer ist kein Erfolg
  <Kachel to="/werkbank/systemzustand#version" titel={t('werkbank.uebersicht.version')} wert={version} unter={…} />
</Kacheln>
```

| Eigenschaft | Bedeutung |
| --- | --- |
| `to` | Ziel der Kachel |
| `titel` | Titel oben (auch mit Symbol) |
| `wert` | Zahl (im Gebietsschema geschrieben) oder kurzer Text (Datum, Version); `null` = lädt oder wird nach einer eigenen Änderung gezählt, „…“ |
| `leer`, `leerGut` | Text statt der 0; mit `leerGut` grün mit Haken – nur, wenn leer „erledigt“ heißt (Zu erledigen, Neue Post) |
| `unter`, `zusatz` | leise Zeilen darunter; `unter` fehlt bei 0 mit `leer` |
| `name`, `anker` | `data-kachel` (fester Schlüssel, #421) und `data-anker` (Rundgänge) |
| `vorher` | läuft vor dem Weg (Termin-Kachel: Ansicht „Monat“ wählen) |

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/kachel/Kachel.tsx`, Aussehen: `Kachel.module.css`
- Musterseite: `web/src/bausteine/kachel/muster.tsx`
- Test: `web/test/baustein-etikett.test.ts`

### Startseite selbst zusammenstellen { #startseite-anpassen }

Seit #2142 stellt jede Person ihre Startseite selbst zusammen. Die Kacheln stehen als Liste in der Konto-Einstellung `startseite_kacheln` (Art, Größe `klein`/`mittel`/`gross`, bei Ansichten und Mappen die Id, bei Ansichten die Darstellung `zahl`/`liste`); fehlt sie, gilt `START_VORGABE`. Lesen, Ordnen, Hinzufügen und Entfernen sind reine Funktionen in `shared/src/startkacheln.ts` (Tests: `shared/test/startkacheln.test.ts`); gelesen wird nachsichtig, Unbekanntes fällt weg. Die Liste enthält nur Ids – was eine Kachel zeigt, holt sie bei jedem Abruf mit den Rechten der Person (Zähler, `GET /api/mappen?sicht=…`, Baum einer Mappe).

- Raster und Anpassen-Modus: `web/src/ablage/StartRaster.tsx` (vier Spalten am Rechner, zwei in der schmalen Mitte, eine am Handy), Leiste und „Kachel hinzufügen“: `StartAnpassen.tsx`, Ansicht und angeheftete Mappe: `StartKacheln.tsx`.
- Ziehen über `useZiehen({ raster: true })`: Im Raster entscheidet die linke oder rechte Hälfte über „vor“ oder „nach“.
- **Gemeinsame Basis:** Das anpassbare Raster wäre ein Kandidat für `basis-app`. Ablago bindet `@basis-app/ui` aber noch nicht ein; solange bleibt es hier, mit dem Modell in `shared/` ohne Abhängigkeit zur Oberfläche, damit der Umzug nur Dateien verschiebt.
