# Aufklapper

`Aufklapper` ist der **Kopf eines Abschnitts** oder die **Zeile einer Liste**, die einen Inhalt auf- und zuklappt (#1270): Pfeil nach rechts (zu) bzw. nach unten (auf), Beschriftung links bündig und umbrechend, beim Darüberfahren eine zarte Fläche. Pfeil, `aria-expanded` und `aria-controls` bringt der Baustein mit; den Inhalt darunter zeigt der Aufrufer. Früher waren das die Sonderformen `aufklappkopf` und `aufklappzeile` am Knopf.

## Wofür { #wofuer }

**Regel:** Ein Abschnitt, der sich auf- und zuklappen lässt, nimmt diesen Baustein – etwa der Expertenmodus der Pakete oder eine Messung der Datenbank. Für mehrere Bereiche einer Seite mit Sprungleiste gibt es [Bereiche](bausteine-bereiche.md); für verschiedene Inhalte an derselben Stelle [Reiter](bausteine-reiter.md).

**Passende Muster im Musterkatalog:** [C13 Sonderfälle als eingeklappte Gruppe oben](https://help.ablago.app/grundsaetze/musterkatalog/#c13), [C15 Editor rechts: Sprungleiste + Bereiche](https://help.ablago.app/grundsaetze/musterkatalog/#c15), [C8 Link oder Knopf](https://help.ablago.app/grundsaetze/musterkatalog/#c8).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Klick auf Kopf oder Zeile klappt den Inhalt auf oder zu; beim Darüberfahren bekommt er eine zarte Fläche. |
| **Tastatur** | Tab erreicht den Aufklapper, Enter oder Leertaste klappen. |
| **Finger** | Der Aufklapper ist ein [Knopf](bausteine-knopf.md) (Sonderform) mit der Tippfläche eines Knopfs (44 px hoch). |

## Was es bedeutet { #bedeutung }

**Pfeil nach rechts** – hier ist mehr, zugeklappt. **Pfeil nach unten** – aufgeklappt, der Inhalt steht darunter. Der Kopf eines Abschnitts (`kopf`) ist fett mit Pfeil in der Akzentfarbe; die Zeile einer Liste (`zeile`) hat die Schrift der Liste und einen leisen Pfeil.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| zu | `offen={false}` | Pfeil nach rechts |
| auf | `offen` | Pfeil nach unten, Inhalt beim Aufrufer sichtbar |
| Kopf | `form="kopf"` (Vorgabe) | fett, ganze Breite, Pfeil in `--akzent` |
| Zeile | `form="zeile"` | Schrift der Liste, Pfeil leise |
| Maus darüber | – | zarte Fläche |
| Tastaturfokus | – | Ring wie beim [Knopf](bausteine-knopf.md#zustaende) |

![Bereich „Aufklapper“ der Musterseite: Kopf eines Abschnitts (aufgeklappt) und Zeile einer Liste](bilder/muster-aufklapper.png){ loading=lazy }

![Bereich „Aufklapper“ dunkel](bilder/muster-aufklapper-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

Der Aufklapper ist ein `<button>` (`Knopf art="eigen"`) mit `aria-expanded` und `aria-controls` auf die Id des Inhalts (`steuert`) – Screenreader sagen „reduziert“ bzw. „erweitert“. Der Pfeil ist nur Schmuck. Der Inhalt braucht die `id`, die in `steuert` steht.

## Code { #code }

```tsx
import { Aufklapper } from '../bausteine';

<section className="aufklappbereich">
  <Aufklapper offen={experte} steuert="pakete-experte" umschalten={() => setExperte(!experte)}>
    <span>{t('werkbank.pakete.expertenmodus')}</span>
    <span className="leise klein">{t('werkbank.pakete.weitere-quellen-paket-oder')}</span>
  </Aufklapper>
  {experte && <div id="pakete-experte" className="aufklappinhalt">…</div>}
</section>

// Zeile einer Liste, z. B. eine Messung der Datenbank:
<Aufklapper form="zeile" offen={offenHier} umschalten={() => umschalten(id)}>…</Aufklapper>
```

| Eigenschaft | Bedeutung |
| --- | --- |
| `form` | `kopf` (Vorgabe: fett, ganze Breite, Pfeil in Akzentfarbe) oder `zeile` (Schrift der Liste, Pfeil leise) |
| `offen`, `umschalten` | Zustand und Wechsel – der Zustand bleibt beim Aufrufer |
| `steuert` | Id des Inhalts (`aria-controls`) |
| `title` | Tooltip |

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/aufklapper/Aufklapper.tsx`, Aussehen: `Aufklapper.module.css`
- Musterseite: `web/src/bausteine/aufklapper/muster.tsx`
- Test: `web/test/baustein-etikett.test.ts` (mit dem Etikett)
