# Tile

`Kachel` is a way with a number – the same on the **start page of the filing area** and on the **workbench overview** (#1271, #1284). Background like the content, border, the title at the top, the number large in the accent colour, a quiet line below. The whole tile is a link. Several tiles stand in `Kacheln`, a grid; below about 420 px width each tile becomes a row (title left, number right).

## What it is for { #wofuer }

For an overview that is a way at the same time: “To do 3” leads to To do. A number after a navigation entry is a [Number](bausteine-zahl.md); an action is a [button](bausteine-knopf.md). Notes and warnings do not go into a tile but below it as a note ([Note in the overview](bausteine.md#hinweis-uebersicht)).

**Matching patterns in the pattern catalogue:** [C8 · A link goes somewhere else, a button does something](https://help.ablago.app/en/grundsaetze/musterkatalog/#c8), [B8 · Note in the overview](https://help.ablago.app/en/grundsaetze/musterkatalog/#b8), [D3 · Sentences that are true](https://help.ablago.app/en/grundsaetze/musterkatalog/#d3).

## How to use it { #bedienung }

| With | How it works |
| --- | --- |
| **Mouse** | A click anywhere on the tile opens its target; on hover the border turns blue. |
| **Keyboard** | Tab reaches every tile as one link; Enter opens it. |
| **Touch** | The whole tile is the touch target; on a narrow screen every tile is a row across the full width. |

## What it means { #bedeutung }

**Rules:** tiles are neutral; only the number carries colour. Green means “good” – an empty area without a task (no favourites) stays quiet. Notes and warnings do not go into a tile but below it as a note (workbench overview).

For the person this means: **blue number** – that's how many, a click leads there. **Green with a tick** – empty, and that is good (“Nothing to do”); this only exists where empty means “done” (To do, New post). **Quiet sentence** instead of 0 – empty, but no success. **“…”** – still loading.

## States { #zustaende }

| State | How it comes about | How it looks |
| --- | --- | --- |
| with a number | `wert` | large number in `--akzent`, `unter` quietly below |
| empty and done | `wert={0}`, `leer`, `leerGut` | green with a tick and the sentence from `leer` |
| empty without success | `wert={0}`, `leer` | sentence from `leer`, quiet |
| loading or being counted | `wert={null}` | “…” quiet, the same dots as the [number component](bausteine-zahl.md#zustaende), screen reader “being counted” |
| text | `wert` as text (date, version) | like a number |
| mouse over | – | border `--akzent` |
| keyboard focus | – | 2 px ring in `--akzent` with offset |
| narrow | below about 420 px | one row: title left, number right |

![“Tile” section of the pattern page: with number, empty and done, empty without success, loading, text](bilder/muster-kachel.png){ loading=lazy }

![“Tile” section, dark](bilder/muster-kachel-dunkel.png){ loading=lazy }

## Accessibility { #barrierefreiheit }

The tile is a single link; title, number and the lines below are read in this order. “Done” doesn't rely on the green colour alone: the tick and the sentence say it, too. The focus is visible in light and dark.

## Code { #code }

```tsx
import { Kachel, Kacheln } from '../bausteine';

<Kacheln>
  <Kachel name="eingang" to="/ablage/eingang" titel={t('ablage.startseite.zu-erledigen')} wert={zahl}
    leer={t('ablage.startseite.nichts-zu-erledigen')} leerGut />          // 0: green with tick – done
  <Kachel name="wahl" to="/ablage/favoriten" titel={t('ablage.startseite.favoriten')} wert={favoriten}
    leer={t('ablage.startseite.noch-keine-der-stern')} />                // 0: quiet – empty is no success
  <Kachel to="/werkbank/systemzustand#version" titel={t('werkbank.uebersicht.version')} wert={version} unter={…} />
</Kacheln>
```

| Property | Meaning |
| --- | --- |
| `to` | target of the tile |
| `titel` | title at the top (also with a symbol) |
| `wert` | number (written in the locale) or short text (date, version); `null` = loading or being counted after your own change, “…” |
| `leer`, `leerGut` | text instead of 0; with `leerGut` green with a tick – only when empty means “done” (To do, New post) |
| `unter`, `zusatz` | quiet lines below; `unter` is left out at 0 with `leer` |
| `name`, `anker` | `data-kachel` (fixed key, #421) and `data-anker` (tours) |
| `vorher` | runs before the way (date tile: choose the “Month” view) |

### Files and tests { #dateien }

- Component: `web/src/bausteine/kachel/Kachel.tsx`, appearance: `Kachel.module.css`
- Pattern page: `web/src/bausteine/kachel/muster.tsx`
- Test: `web/test/baustein-etikett.test.ts`

### Customising the home page { #startseite-anpassen }

Since #2142 everyone puts together their own home page. The tiles are stored as a list in the account setting `startseite_kacheln` (kind, size `klein`/`mittel`/`gross`, the id for views and folders, the display `zahl`/`liste` for views); without it, `START_VORGABE` applies. Reading, ordering, adding and removing are pure functions in `shared/src/startkacheln.ts` (tests: `shared/test/startkacheln.test.ts`); reading is lenient, anything unknown is dropped. The list only holds ids – what a tile shows it fetches on every call with the person's rights (counters, `GET /api/mappen?sicht=…`, the tree of a folder).

- Grid and customise mode: `web/src/ablage/StartRaster.tsx` (four columns on a computer, two in the narrow middle, one on a phone), bar and "Add tile": `StartAnpassen.tsx`, view and pinned folder: `StartKacheln.tsx`.
- Dragging via `useZiehen({ raster: true })`: in the grid the left or right half decides "before" or "after".
- **Shared base:** the customisable grid would be a candidate for `basis-app`. Ablago does not use `@basis-app/ui` yet; until then it stays here, with the model in `shared/` free of UI dependencies, so that moving it only moves files.
