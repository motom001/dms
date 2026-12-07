# PaketChip

`PaketChip` zeigt, **woher ein Eintrag stammt** – überall gleich (#1192): Paket-Symbol und Paketname als kleiner Chip direkt hinter dem Namen, Tooltip „aus dem Paket Basis, Version 1.4.0“, Klick führt zur Paketseite. Er sieht aus wie ein [Etikett](bausteine-etikett.md) – ohne Rand, eckig (#1289, Leitsatz 8: Rand heißt Knopf); als Link wird er beim Darüberfahren blau und unterstrichen. Selbst angelegte Einträge haben **keinen** Chip; was Ablago selbst mitbringt, trägt **„Ablago“**. Für die Herkunft gibt es **keine eigene Zeile**.

## Wofür { #wofuer }

Für die Herkunft eines Eintrags aus einem Paket oder aus Ablago selbst – an Mappentypen, Ansichten, Nummernkreisen, Wortlisten, Automatisierungen und Ablaufvorlagen. Andere Merkmale zeigt das [Etikett](bausteine-etikett.md).

**Regel:** Herkunft immer per `PaketChip` – nie „aus Paket“ ohne Namen, nie eine eigene Zeile.

**Passende Muster im Musterkatalog:** [E2 Updates ändern nichts heimlich](https://help.ablago.app/grundsaetze/musterkatalog/#e2), [E3 Sichtbarkeit schafft Vertrauen](https://help.ablago.app/grundsaetze/musterkatalog/#e3), [C14 Rand heißt Knopf](https://help.ablago.app/grundsaetze/musterkatalog/#c14).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Beim Darüberfahren erscheint der Tooltip mit Paket und Version. Ein Klick auf den Chip öffnet die Paketseite in der Werkbank. Steht der Chip in einer Listenzeile, ist die ganze Zeile der Link und der Chip hat keinen eigenen. „Ablago“ führt nirgends hin. |
| **Tastatur** | Als eigener Link erreicht Tab den Chip, Enter öffnet die Paketseite. In einer Listenzeile ist er kein eigener Halt. |
| **Finger** | Als Link bleibt er optisch klein und hat eine unsichtbare Tippfläche von 44 px Höhe ([Am Handy](bausteine.md#handy)). |

## Was es bedeutet { #bedeutung }

**Chip mit Paketname** – der Eintrag kommt aus diesem Paket; ein Update des Pakets kann ihn ändern. **„Ablago“** – Ablago bringt ihn selbst mit. **Kein Chip** – selbst angelegt. Der Chip ist ein Kennzeichen wie ein Etikett, ohne Rand; als Link zeigt er das erst unter der Maus (blau, unterstrichen).

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| mit Link | `paket={{ id, name, version }}` | Symbol und Name, leise; unter der Maus blau und unterstrichen |
| in einer Listenzeile | `inLink` | wie mit Link, aber ohne eigenen Link |
| von Ablago | `paket="ablago"` | „Ablago“, ohne Link |
| selbst angelegt | `paket` leer | kein Chip |

![Bereich „PaketChip“ der Musterseite: mit Link, in einer Listenzeile, von Ablago, selbst angelegt](bilder/muster-paketchip.png){ loading=lazy }

![Bereich „PaketChip“ dunkel](bilder/muster-paketchip-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

Der Name des Pakets steht als Text im Chip und wird mit dem Eintrag vorgelesen; der Tooltip ergänzt nur die Version. In einer Listenzeile gibt es bewusst **keinen Link im Link** – der wäre für Tastatur und Screenreader kaputt; Name und Tooltip bleiben.

## Code { #code }

```tsx
import { PaketChip } from '../bausteine';
import { paketHerkunft, paketVonTyp } from './listensuche';

// In einer Listenzeile (die ganze Zeile ist ein Link): ohne eigenen Link.
<span className="titel">{typ.name}<PaketChip paket={paketHerkunft(paketVonTyp(typ, pakete), pakete)} inLink /></span>

// Auf einer Seite: als Link zur Paketseite.
<h1>{v.name}<PaketChip paket={{ id: 'basis', name: 'Basis', version: '1.4.0' }} /></h1>

// Mitgeliefert von Ablago:
<PaketChip paket="ablago" inLink />
```

| Eigenschaft | Bedeutung |
| --- | --- |
| `paket` | `{ id, name?, version? }`, `'ablago'` oder nichts (eigen: kein Chip) |
| `inLink` | steht in einem Link (Listenzeile): ohne eigenen Link – ein Link im Link ist für Tastatur und Screenreader kaputt; Name und Tooltip bleiben |
| `titel` | eigener Tooltip (z. B. „ersetzt die Vorlage von Ablago“) |

`paketHerkunft(id, pakete)` in `web/src/werkbank/listensuche.ts` holt Name und Version aus den installierten Paketen.

### Umgestellt (#1192) { #umgestellt }

Mappentypen, Ansichten, Nummernkreise, Gleichbedeutende Wörter (vorher eigene zweite Zeile), Automatisierungen und Ablaufvorlagen (vorher „aus Paket“ ohne Namen), Paket erstellen (Mappentypen, Ansichten, Wortlisten).

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/paketchip/PaketChip.tsx`, Aussehen: `PaketChip.module.css`
- Musterseite: `web/src/bausteine/paketchip/muster.tsx`
- Test: `web/test/baustein-paketchip.test.ts`
