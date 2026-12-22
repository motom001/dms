# Card flow

`Kartenfluss` shows a flow as one page of cards that **read like sentences** (#2310): When, And, Then, Otherwise. `Kartenkatalog` is the window behind "Add a card". Behaviour and look come from `@basis-app/ui` (`CardFlow`, `CardCatalog`), the rules for adding, moving and duplicating from `@basis-app/rules`. Ablago only adds texts and colours, as with the [window](bausteine-fenster.md) and the [picker](bausteine-auswahl.md).

![Card flow on the pattern page: sentences with values, result on the card](bilder/muster-kartenfluss.png)

## What for { #wofuer }

| Fits | Places |
| --- | --- |
| very well | [automations](ereignisse.md) and automation templates |
| **not** | fixed forms (use [areas](bausteine-bereiche.md) and [fields](bausteine-feld.md)), lists without a flow |

## How to use it { #bedienung }

| With | How |
| --- | --- |
| **Mouse** | A click on a value opens its choice right there. Drag at the handle that replaces the symbol when hovering. |
| **Keyboard** | Tab goes from value to value, Enter opens, Esc closes and gives the focus back. "…" contains everything the mouse can do; the focus follows the card. |
| **Finger** | Values and buttons of 44 px; the choice comes as a sheet from the bottom. |

## What it means { #bedeutung }

- **A sentence is one text:** every sentence stands as a whole with placeholders in the language file (`automatisierung.satz.*`). `sentenceParts` takes it apart, `satz()` puts the values in. So each language keeps its own word order.
- **`empty`** on a value: something is still missing, the value is shown as a yellow question ("whom?").
- **`problem`**, **`result`**, **`extra`** on the card: what is wrong, what a test found, what else belongs to it.
- **`outputs`:** the values later cards can use ("Passes on").
- **`moves`:** cards only change between areas with the same value. **`lane`** on a card is an area inside the card (group).
- **Screen reader:** every area is a named group; moving, duplicating and deleting are announced.

## Use { #einsatz }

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

A new card needs three things: its sentence in `saetze/`, the keys in **both** languages and an entry in the catalogue. `web/test/automatisierung-karten.test.ts` checks that every card is a whole sentence in every language.
