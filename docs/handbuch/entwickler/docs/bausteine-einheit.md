# Eingaben mit Einheit

`ZeitraumEingabe` und `ProzentEingabe` (#1035) sind Eingaben für die Feldarten **Zeitraum** und **Prozent**: eine Zahl und ihre Einheit in einer Zeile. Sie stehen in einem [Feld](bausteine-feld.md) (oder in einem Rahmen, dessen Beschriftung mit `htmlFor` auf ihre `id` zeigt) und nehmen die Verknüpfung des Rahmens an – `id`, `aria-describedby` und `aria-invalid` gehen an die Zahl, denn dort tippt man.

## Wofür { #wofuer }

| Baustein | Zeigt | Wert |
| --- | --- | --- |
| `ZeitraumEingabe` | Zahl (Zifferntastatur) und Auswahl Tage, Wochen, Monate, Jahre – in der Einzahl, solange die Zahl 1 ist („1 Monat“), sonst in der Mehrzahl | `{ anzahl: string, einheit }` wie getippt |
| `ProzentEingabe` | Zahl (Dezimaltastatur), dahinter fest „%“ (nur zum Ansehen) | Text wie getippt; „19“, „19 %“ und „19,0“ liest `leseProzent` gleich |

Für ein Datum gibt es [Datum](bausteine-datum.md), für eine einfache Zahl ein `<input>` im [Feld](bausteine-feld.md).

**Passende Muster im Musterkatalog:** [A4 Was jemand eingibt, bleibt so](https://help.ablago.app/grundsaetze/musterkatalog/#a4), [A5 Zahlen- und Auswahlfelder prüfen sofort](https://help.ablago.app/grundsaetze/musterkatalog/#a5), [C4 Formularzeilen](https://help.ablago.app/grundsaetze/musterkatalog/#c4), [D1 Einzahl und Mehrzahl](https://help.ablago.app/grundsaetze/musterkatalog/#d1).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | In die Zahl klicken und tippen; beim Zeitraum die Einheit aus der Auswahl daneben wählen. Ein Klick auf die Beschriftung des Felds setzt den Fokus in die Zahl. |
| **Tastatur** | Tab führt in die Zahl, beim Zeitraum weiter in die Auswahl der Einheit (Pfeiltasten wählen). Das „%“ ist kein Halt. |
| **Finger** | Die Zahl holt die passende Bildschirmtastatur (Ziffern beim Zeitraum, Dezimal bei Prozent). Zahl und Auswahl sind mindestens 44 px hoch ([Am Handy](bausteine.md#handy)). |

## Was es bedeutet { #bedeutung }

Die Einheit steht immer sichtbar neben der Zahl – niemand muss raten, ob „3“ Tage oder Monate heißt. Die Auswahl spricht die Sprache der Zahl: „1 Monat“, „3 Monate“. Das „%“ zeigt nur, wie der Wert gemeint ist; getippt wird nur die Zahl. Was die Person tippt, bleibt so stehen, bis es gespeichert ist.

- **Lesen und Zeigen** liegt nicht im Baustein, sondern in `shared/src/feldarten.ts`: `leseZeitraum` („3 Monate“, `P3M`, `{ anzahl, einheit }`), `zeitraumText` (Einzahl und Mehrzahl aus den Sprachdateien, `gemeinsam.feldarten.zeitraum.*`), `leseProzent`, `prozentText` („19 %“ mit schmalem geschütztem Leerzeichen U+202F, wenn die Sprache einen Abstand setzt).
- **Gespeichert** wird ein Zeitraum als `{ anzahl, einheit }`, Prozent als Zahl (19, nicht 0,19). Verglichen wird ein Zeitraum in Tagen (`zeitraumTage`: Monat 30,4375, Jahr 365,25).

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| Zeitraum gefüllt | `wert` | Zahl und Einheit in der Mehrzahl („3 Monate“) |
| Einzahl | Zahl ist 1 | Einheit in der Einzahl („1 Monat“) |
| Fehler | `fehler` am Feld | wie beim [Feld](bausteine-feld.md#zustaende): Rahmen und Meldung rot |
| Prozent | `wert` | Zahl, dahinter „%“ |
| optional, leer | `optional` am Feld | „(optional)“ hinter der Beschriftung |
| gesperrt | `disabled` | Zahl und Auswahl blass wie ein gesperrtes Feld |

![Bereich „Eingaben mit Einheit“ der Musterseite: Zeitraum, Einzahl, Fehler, Prozent, optional, gesperrt](bilder/muster-einheit.png){ loading=lazy }

![Bereich „Eingaben mit Einheit“ dunkel](bilder/muster-einheit-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

`id`, `aria-describedby` und `aria-invalid` aus dem Feldrahmen gehen an die Zahl – dort tippt man, dort hört man Name, Fehler und Hinweis. Die Auswahl der Einheit hat einen eigenen Namen für Screenreader. Ohne sichtbare Beschriftung (z. B. als Vergleichswert einer Bedingung) braucht die Eingabe ein `aria-label`.

## Code { #code }

```tsx
import { Feld, ProzentEingabe, ZeitraumEingabe, type ZeitraumRoh } from '../bausteine';

<Feld beschriftung={t('…kuendigungsfrist')}><ZeitraumEingabe wert={frist} setze={setFrist} /></Feld>
<Feld beschriftung={t('…steuersatz')} hinweis={t('…steuersatz-hinweis')}><ProzentEingabe wert={satz} setze={setSatz} /></Feld>

// Ohne sichtbare Beschriftung (z. B. als Vergleichswert einer Bedingung): aria-label nennen.
<ZeitraumEingabe aria-label={t('werkbank.sichten.wert')} wert={roh} setze={…} />
```

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/einheit/Einheit.tsx`, Aussehen: `Einheit.module.css`; Lesen und Zeigen: `shared/src/feldarten.ts`
- Musterseite: `web/src/bausteine/einheit/muster.tsx` – Bereich **Eingaben mit Einheit**: gefüllt, Einzahl, Fehler, optional und gesperrt
