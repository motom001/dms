# Zahl

`Zahl` ist die Zahl hinter einem Eintrag der Navigation – in der Ablage (Zu erledigen, Neue Post, Favoriten, Ansichten) und in der Werkbank (Bereiche). Grundlage ist Leitsatz 9 ([Musterkatalog C14](https://help.ablago.app/grundsaetze/musterkatalog/#c14), #1287): **Gelb nur für Warnungen, die 0 steht immer da.**

## Wofür { #wofuer }

Für die Zahl hinter einem Eintrag der Navigation: was wartet, wie viel darin steht oder dass dort eine Warnung anliegt. Eine Zahl auf einer Seite mit Weg dorthin ist eine [Kachel](bausteine-kachel.md); ein Merkmal an einem Eintrag ein [Etikett](bausteine-etikett.md); die Anzahl in einem Register trägt der [Reiter](bausteine-reiter.md) selbst.

**Passende Muster im Musterkatalog:** [C14 Knopfarten (Leitsatz 9: Zahlen ruhig)](https://help.ablago.app/grundsaetze/musterkatalog/#c14), [B7 Meldungen nach Schwere](https://help.ablago.app/grundsaetze/musterkatalog/#b7), [D1 Einzahl und Mehrzahl](https://help.ablago.app/grundsaetze/musterkatalog/#d1).

## So bedient man es { #bedienung }

Die Zahl selbst lässt sich nicht bedienen – sie gehört zum Eintrag der Navigation, und der ist der Link.

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Klick auf den Eintrag (samt Zahl) öffnet ihn; ein Tooltip (`title`) erscheint beim Darüberfahren. |
| **Tastatur** | Tab erreicht den Eintrag; die Zahl wird mit ihm vorgelesen. |
| **Finger** | Die Tippfläche ist die des Eintrags. |

## Was es bedeutet { #bedeutung }

**Regeln (Leitsatz 9):**

- **Gelb nur für echte Warnungen** – „Übersicht“ und „Automatisierungen“ in der Werkbank, wenn dort Hinweise anliegen.
- **Was auf dich wartet** (Zu erledigen, Neue Post): fett in Textfarbe, solange es mehr als 0 sind; für Screenreader mit Text, nicht nur über die Schriftstärke.
- **Reine Mengen** (Favoriten, Papierkorb, Ansichten, Zahlen in der Werkbank): leise grau.
- **Die 0 steht immer da**, leise grau. Nur während des Ladens oder Neuzählens steht der Platzhalter `ZahlWarte`; ein Eintrag, den es gerade nicht gibt (Papierkorb ausgeschaltet), fehlt ganz.
- **Nach einer eigenen Änderung steht bis zur neuen Zahl der Platzhalter, nie die alte Zahl** (#1878). Nur die betroffenen Zahlen; Änderungen anderer dürfen ohne Zeichen einige Sekunden nachhinken.

Für die Person heißt das: **Fett** – hier wartet etwas auf dich. **Grau** – so viele sind es, nichts zu tun. **Gelb** – hier stimmt etwas nicht, schau nach.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| Menge | `art="menge"` (Vorgabe) | leise grau, auch 0 |
| wartet | `art="wartet"` | fett in Textfarbe, ohne Fläche; bei 0 wie eine Menge |
| Warnung | `art="warnung"` | gelbe Pille |
| lädt oder wird neu gezählt | `ZahlWarte` | „…“ leise grau wie eine Menge, bis die Zahl da ist; nach 1 s wächst langsam ein Punkt nach dem anderen |

![Bereich „Zahl“ der Musterseite: wartet, leere Neue Post, Mengen und eine Warnung](bilder/muster-zahl.png){ loading=lazy }

![Bereich „Zahl“ dunkel](bilder/muster-zahl-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

Gibt es einen Text, ist die sichtbare Zahl `aria-hidden` und vorgelesen wird der Text: `beschriftung` (z. B. „1 – Hinweis in Automatisierungen“), bei `wartet` ohne Angabe „{anzahl} warten auf dich“. Sonst wird die Zahl selbst vorgelesen. So hängt „wartet“ nicht nur an der Schriftstärke und die Warnung nicht nur an der Farbe.

Der Platzhalter `ZahlWarte` liest „wird gezählt“ mit dem Eintrag vor (Tooltip „Wird gerade gezählt“), ohne laufende Ansage (`aria-live`). Die [Kachel](bausteine-kachel.md) zeigt dieselben Punkte (`WartePunkte`). Die Punkte stehen die erste Sekunde still – meist ist die Zahl dann schon da – und bewegen sich danach langsam, damit es nicht wie ein Fehler wirkt. Bei „Bewegung reduzieren“ im System bleiben sie still.

**Geprüft wird das** im Rauchtest „Navigation: Zahlen ruhig“ (`web/rauchtest/bereiche/ruhige-werkbank.mjs`): keine Warnung in der Navigation der Ablage, „0“ bei leerer Neuer Post, axe hell und dunkel. Die frühere globale Klasse `.zaehler` (gelbe Pille für alles) gibt es nicht mehr.

## Code { #code }

```tsx
import { Zahl, ZahlWarte } from '../bausteine';

<Zahl wert={d.zaehler.eingang} art="wartet" />            // Zu erledigen: fett in Textfarbe, „2 warten auf dich“
<Zahl wert={d.zaehler.favoriten} />                       // reine Menge, leise grau – auch 0
<Zahl wert="!" art="warnung" beschriftung="! – Automatisierungen angehalten" />
{d.zahlVeraltet('sicht', id) ? <ZahlWarte /> : <Zahl wert={n} />}   // nach eigener Änderung: „…“ bis zur neuen Zahl
```

| Eigenschaft | Bedeutung |
| --- | --- |
| `wert` | Zahl (wird im Gebietsschema geschrieben) oder kurzer Text einer Warnung („!“, „aus“) |
| `art` | `menge` (Vorgabe, leise grau), `wartet` (fett in Textfarbe, ohne Fläche; bei 0 wie eine Menge), `warnung` (gelbe Pille) |
| `beschriftung` | Text für Screenreader statt der sichtbaren Zahl; bei `wartet` steht ohne Angabe „{anzahl} warten auf dich“ |
| `title` | Tooltip |

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/zahl/Zahl.tsx`, Verhalten und Aussehen: `Count`, `CountPending` und `PendingDots` aus `@basis-app/ui` (#2448)
- Musterseite: `web/src/bausteine/zahl/muster.tsx`
- Test: `web/test/baustein-etikett.test.ts`
