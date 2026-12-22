# Kartenfluss

`Kartenfluss` zeigt einen Ablauf als eine Seite aus Karten, die sich **wie Sätze lesen** (#2310): Wenn, Und, Dann, Sonst. `Kartenkatalog` ist das Fenster hinter „Karte hinzufügen“. Verhalten und Aussehen kommen aus `@basis-app/ui` (`CardFlow`, `CardCatalog`), die Regeln zum Einfügen, Verschieben und Duplizieren aus `@basis-app/rules`. Ablago gibt nur Texte und Farben dazu – wie bei [Fenster](bausteine-fenster.md) und [Auswahl](bausteine-auswahl.md).

![Kartenfluss auf der Musterseite: Sätze mit Werten, Ergebnis an der Karte](bilder/muster-kartenfluss.png)

## Wofür { #wofuer }

| Passt | Stellen |
| --- | --- |
| sehr gut | [Automatisierungen](ereignisse.md) und Automatisierungsvorlagen |
| **nicht** | feste Formulare (dafür [Bereiche](bausteine-bereiche.md) und [Felder](bausteine-feld.md)), Listen ohne Ablauf |

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Klick auf einen Wert öffnet seine Auswahl direkt daran. Ziehen am Griff, der beim Überfahren das Symbol ersetzt. |
| **Tastatur** | Tab geht von Wert zu Wert, Enter öffnet, Esc schließt und gibt den Fokus zurück. „…“ enthält alles, was die Maus kann; der Fokus geht mit der Karte mit. |
| **Finger** | Werte und Knöpfe mit 44 px; die Auswahl kommt als Blatt von unten. |

## Was es bedeutet { #bedeutung }

- **Ein Satz ist ein Text:** Jeder Satz steht als Ganzes mit Platzhaltern in der Sprachdatei (`automatisierung.satz.*`). `sentenceParts` zerlegt ihn, `satz()` setzt die Werte ein. So bleibt die Wortstellung je Sprache frei.
- **`empty`** an einem Wert: Es fehlt noch etwas, der Wert steht als gelbe Frage da („wem?“).
- **`problem`**, **`result`**, **`extra`** an der Karte: was nicht stimmt, was ein Test ergab, was sonst dazugehört.
- **`outputs`:** die Werte, die spätere Karten verwenden können („Gibt weiter“).
- **`moves`:** Karten wechseln nur zwischen Bereichen mit demselben Wert. **`lane`** an einer Karte ist ein Bereich in der Karte (Gruppe).
- **Screenreader:** Jeder Bereich ist eine benannte Gruppe; Verschieben, Duplizieren und Löschen werden angesagt.

## Einsatz { #einsatz }

```tsx
import { moveCard, sentenceParts } from '@basis-app/rules';
import { Kartenfluss, Kartenkatalog } from '../bausteine';

<Kartenfluss
  beschriftung={t('automatisierung.ui.ablauf')}
  bereiche={[{ id: 'dann', title: 'Dann', cards, add: 'Karte hinzufügen', moves: 'dann' }]}
  onAdd={oeffneKatalog}
  onMove={(von, nach) => setze(moveCard(bereiche, von, nach))}
/>;
```

Eine neue Karte braucht drei Dinge: ihren Satz in `saetze/`, die Schlüssel in **beiden** Sprachen und einen Eintrag im Katalog. `web/test/automatisierung-karten.test.ts` prüft, dass jede Karte in jeder Sprache ein ganzer Satz ist.
