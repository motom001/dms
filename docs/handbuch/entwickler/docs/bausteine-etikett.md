# Etikett

`Etikett` ist ein **reines Kennzeichen**: Art, Verweisart, Zustand wie „Warnung“, „Hinweis“, „aus Paket“ (#1289). Kleine Schrift, höchstens eine zarte Fläche, **kein Rand**, eckiger als ein Knopf und **nicht klickbar**. Grundlage ist Leitsatz 8: **Ein Rand heißt „Knopf“.** Was sich anklicken lässt, ist ein [Knopf](bausteine-knopf.md) oder ein `KnopfLink`, nie ein Etikett.

## Wofür { #wofuer }

Für ein kurzes Merkmal an einem Eintrag: Art („Pflicht“), Zustand („gerade aktiv“, „früherer Schlüssel“) oder einen gewählten Eintrag mit ✕ ([Musterkatalog A1](https://help.ablago.app/grundsaetze/musterkatalog/#a1)). Herkunft aus einem Paket zeigt der [PaketChip](bausteine-paketchip.md); er sieht aus wie ein Etikett. Zahlen in der Navigation zeigt die [Zahl](bausteine-zahl.md).

**Passende Muster im Musterkatalog:** [A1 Auswahl wie ein Verweisfeld](https://help.ablago.app/grundsaetze/musterkatalog/#a1) (gewählte Einträge mit ✕), [C14 Knopfarten: Rand heißt Knopf](https://help.ablago.app/grundsaetze/musterkatalog/#c14), [D4 Zustand zeigen, ohne Daten zu ändern](https://help.ablago.app/grundsaetze/musterkatalog/#d4).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Etikett lässt sich nicht anklicken. Ein Tooltip (`title`) erscheint beim Darüberfahren. Bei einem gewählten Eintrag ist nur der ✕ ein Knopf: Ein Klick nimmt den Eintrag heraus. |
| **Tastatur** | Ein Etikett ist kein Halt für Tab. Der ✕ eines gewählten Eintrags ist erreichbar und löst mit Enter oder Leertaste aus. |
| **Finger** | Nur der ✕ ist eine Tippfläche. |

## Was es bedeutet { #bedeutung }

Die Farbe sagt, wie die Person das Merkmal lesen soll – die Fläche ist zart, die Schrift trägt die Farbe:

| Art | Farbe | Bedeutung |
| --- | --- | --- |
| `leise` (Vorgabe) | grau | ein neutrales Merkmal („Pflicht“, eine Verweisart) |
| `info` | Akzent (blau) | ein Hinweis |
| `gut` | grün | etwas ist in Ordnung oder aktiv |
| `warn` | gelb | Achtung, aber kein Fehler |
| `schlecht` | rot | etwas ist kaputt oder abgelaufen |

Ein **farbiger Punkt** (`punkt`) davor zeigt einen Zustand wie bei einer Ampel. **Kein Rand, kein Klick** – so verwechselt niemand ein Etikett mit einem Knopf.

**Regeln:**

- Kein Rand, kein Klick. Ein Kennzeichen, das zu einer Seite führt, ist ein `KnopfLink art="link"` („Du bist abwesend“ im Benutzermenü); eines, das etwas tut, ein `Knopf`.
- Herkunft aus einem Paket zeigt der [PaketChip](bausteine-paketchip.md); er sieht aus wie ein Etikett.
- Eine Umgebung passt ein Etikett über `[data-etikett]` an (`.eintrag [data-etikett] { margin-left: 6px; }`), nie über eine Klasse des Bausteins.
- Die frühere globale Klasse `.chip` (Rand und Pillenform wie ein Neben-Knopf, rund 167 Stellen) gibt es nicht mehr.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| Arten | `art` | Schrift in der Farbe der Art auf zarter Fläche (`--senke`, `--akzent-zart`, `--gruen-zart`, `--warn-zart`, `--schlecht-zart`), in hell und dunkel mindestens 4,5:1 |
| mit Punkt | `punkt` | farbiger Punkt in der Schriftfarbe davor |
| klein | `klein` | etwas kleiner, für dichte Zeilen und Tabellen |
| gewählter Eintrag | `entfernen` | ✕ als Knopf am Ende; unter der Maus mit Fläche, mit Tastaturfokus Ring in `--akzent` |

![Bereich „Etikett“ der Musterseite: alle Arten, mit Punkt und klein, ein gewählter Eintrag mit ✕](bilder/muster-etikett.png){ loading=lazy }

![Bereich „Etikett“ dunkel](bilder/muster-etikett-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

Ein Etikett ist reiner Text und wird mit seinem Eintrag vorgelesen. Die Farbe ist nie die einzige Aussage: Das Wort im Etikett sagt dasselbe. Der ✕ eines gewählten Eintrags ist ein Knopf nur mit Symbol; sein Name für Screenreader ist `entfernenText` (etwa „Halter entfernen“). axe prüft den Kontrast der Etiketten hell und dunkel auf der Musterseite.

**Geprüft wird das** im Rauchtest: Der Knopf-Wächter (`web/rauchtest/hilfen.mjs`) meldet auf jeder besuchten Seite `rand-ohne-knopf` – ein kleines Element mit Rand ringsum und runden Ecken, das weder Knopf noch Link noch Feld ist und keins enthält.

## Code { #code }

```tsx
import { Etikett, etikettArt } from '../bausteine';

<Etikett>{t('mappentypen.editor.chip.pflicht')}</Etikett>                // leise (grau)
<Etikett art="warn">{t('werkbank.sicherung.frueherer-schluessel')}</Etikett>
<Etikett art="gut" punkt>{t('werkbank.benutzer.gerade-aktiv')}</Etikett>  // mit farbigem Punkt
<Etikett art={etikettArt(ZUSTAND_ART[z.zustand])}>{name}</Etikett>       // Art aus einer Tabelle, Unbekanntes leise

// Gewählter Eintrag (Musterkatalog A1): ein Etikett mit einem Knopf ✕ darin.
<Etikett entfernen={() => setze(gewaehlt.filter((y) => y !== x))} entfernenText={t('werkbank.sichten.entfernen-2')}>
  {titel[x]}
</Etikett>
```

| Eigenschaft | Bedeutung |
| --- | --- |
| `art` | `leise` (grau, Vorgabe), `info` (Akzent), `gut` (grün), `warn` (gelb), `schlecht` (rot) – Schrift auf zarter Fläche, in hell und dunkel mindestens 4,5:1 |
| `punkt` | farbiger Punkt vor dem Text (Zustand einer Ampel, „gerade aktiv“) |
| `klein` | etwas kleiner, für dichte Zeilen und Tabellen |
| `title` | Tooltip (z. B. bis wann ein Archiv gilt) |
| `entfernen`, `entfernenText` | gewählter Eintrag: nur der ✕ ist ein Knopf (nur Symbol, `entfernenText` ist sein Name für Screenreader) |
| `className` | nur für Abstände und Umbruch in der Umgebung, nie für Farbe oder Rand |

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/etikett/Etikett.tsx`, Verhalten und Aussehen: `Tag` aus `@basis-app/ui` (#2448)
- Musterseite: `web/src/bausteine/etikett/muster.tsx`
- Test: `web/test/baustein-etikett.test.ts`
