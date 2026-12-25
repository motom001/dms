# Reiter

`Reiter` ist der Baustein für Register über einem Inhalt (#1210): genau ein Reiter ist aktiv, darunter steht sein Inhalt (`ReiterFlaeche`). Es gibt **ein aktives Aussehen** für alle Stellen – Fläche wie der Inhalt, Rand, oben eine Linie in der Akzentfarbe (Blau ist auch Auswahl, [Leitsatz 1](bausteine.md#leitsaetze)). Vorher sah der aktive Reiter in der Mappe (farbige Linie je Art) anders aus als bei der Texterkennung (grau).

## Wofür { #wofuer }

Für verschiedene Inhalte an derselben Stelle, zwischen denen man wechselt – etwa Felder und Dokumente einer Mappe.

**Abgrenzung:** Der [Umschalter](bausteine-umschalter.md) ändert, *wie* etwas Gleiches arbeitet (z. B. „Liste · Monat · Jahr“); Reiter zeigen verschiedene Inhalte. Für Bereiche untereinander, die man auf- und zuklappt, gibt es [Bereiche](bausteine-bereiche.md).

**Passende Muster im Musterkatalog:** [C10 Gleiches gleich](https://help.ablago.app/grundsaetze/musterkatalog/#c10), [C11 Verknüpfungen als Abschnitte mit Anzahl](https://help.ablago.app/grundsaetze/musterkatalog/#c11), [C17 Umschalter für gleichrangige Wahlen](https://help.ablago.app/grundsaetze/musterkatalog/#c17) (Abgrenzung).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Klick auf einen Reiter zeigt seinen Inhalt. Passen nicht alle Reiter in die Breite, rollt die Reihe waagerecht – die Seite nicht. |
| **Tastatur** | Nach WAI-ARIA: Tab erreicht nur den aktiven Reiter, Pfeiltasten (auch Pos1/Ende) wählen den nächsten; Tab führt weiter zum ersten Bedienelement der Fläche. |
| **Finger** | Jeder Reiter ist mindestens 44 px hoch; die Reihe lässt sich waagerecht wischen ([Am Handy](bausteine.md#handy)). |

## Was es bedeutet { #bedeutung }

Der **aktive Reiter** hat die Fläche des Inhalts, einen Rand und oben eine blaue Linie – er gehört sichtbar zum Inhalt darunter. Die anderen stehen leise ohne Fläche. Eine **ruhige Zahl** (`anzahl`) sagt, wie viel darin steht; eine **rote Zahl** (`fehler`) sagt, dass darin etwas falsch ist.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| aktiv | `wert` | Fläche `--flaeche`, Rand `--linie`, oben 3 px `--akzent`, Schrift `--tinte` |
| nicht aktiv | – | ohne Fläche, Schrift `--leise` |
| Maus darüber | – | Schrift `--tinte`, Fläche `--senke` (nicht beim aktiven) |
| Tastaturfokus | – | Ring 2 px in `--akzent` innen |
| mit Anzahl | `anzahl` | ruhige Zahl auf `--senke`, beim aktiven auf `--akzent-zart` |
| mit Fehlern | `fehler` | rote Zahl auf `--schlecht-zart` |

![Bereich „Reiter“ der Musterseite: Register einer Mappe mit Fehlern und Anzahl](bilder/muster-reiter.png){ loading=lazy }

![Bereich „Reiter“ dunkel](bilder/muster-reiter-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

- **Screenreader:** `role="tablist"` mit Namen, je Reiter `role="tab"` mit `aria-selected` und `aria-controls`; die Fläche ist `role="tabpanel"` und nach dem aktiven Reiter benannt (ohne eigenes `tabindex`: Ihr Inhalt hat Bedienelemente).
- Die rote Fehlerzahl hat einen Text für Screenreader, nicht nur die Farbe.
- **Breiter als der Platz:** Die Reihe rollt waagerecht, die Seite nicht. Am Handy ist jeder Reiter mindestens 44 px hoch.

## Code { #code }

```tsx
import { Reiter, ReiterFlaeche } from '../bausteine';

const [reiter, setReiter] = useState<'felder' | 'dokumente'>('felder');
<Reiter id="mappe" wert={reiter} setze={setReiter} beschriftung={t('…register-der-mappe')}
  wahlen={[{ wert: 'felder', text: t('…felder'), fehler: 2 }, { wert: 'dokumente', text: t('…dokumente'), anzahl: 3 }]} />
<ReiterFlaeche id="mappe" wert={reiter}>{inhalt}</ReiterFlaeche>
```

| Eigenschaft | Bedeutung |
| --- | --- |
| `id` | Kennung der Reihe; daraus entstehen die `id` der Reiter (`reiterId`) und der Fläche (`flaecheId`) |
| `wert`, `setze` | der aktive Reiter und das Umschalten |
| `wahlen` | je Reiter `{ wert, text, anzahl?, fehler?, anker? }` – `fehler` zeigt eine rote Zahl (mit Text für Screenreader), `anzahl` eine ruhige |
| `beschriftung` | Name der Reihe für Screenreader |

### Bestand { #bestand }

Die Register der Mappe (`.registertab`) und der Texterkennung ziehen in #1211 bzw. #1213 auf diesen Baustein um.

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/reiter/Reiter.tsx`, Verhalten und Aussehen: `Tabs` und `TabPanel` aus `@basis-app/ui` (#2454)
- Musterseite: `web/src/bausteine/reiter/muster.tsx`
- Test: `web/test/baustein-reiter.test.ts`
