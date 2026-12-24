# Number

`Zahl` is the number after an entry of the navigation – in the filing area (To do, New post, Favourites, views) and in the workbench (areas). It follows principle 9 ([pattern catalogue C14](https://help.ablago.app/en/grundsaetze/musterkatalog/#c14), #1287): **yellow only for warnings, 0 is always shown.**

## What it is for { #wofuer }

For the number after an entry of the navigation: what is waiting, how much is in it, or that there is a warning. A number on a page with a way to it is a [Tile](bausteine-kachel.md); a feature of an entry is a [Tag](bausteine-etikett.md); the count in a tab is carried by the [Tabs](bausteine-reiter.md) themselves.

**Matching patterns in the pattern catalogue:** [C14 · Kinds of buttons: fixed, the same everywhere (principle 9: numbers calm)](https://help.ablago.app/en/grundsaetze/musterkatalog/#c14), [B7 · Messages by severity, accepting is logged](https://help.ablago.app/en/grundsaetze/musterkatalog/#b7), [D1 · Singular and plural](https://help.ablago.app/en/grundsaetze/musterkatalog/#d1).

## How to use it { #bedienung }

The number itself cannot be operated – it belongs to the navigation entry, and that is the link.

| With | How it works |
| --- | --- |
| **Mouse** | A click on the entry (number included) opens it; a tooltip (`title`) appears on hover. |
| **Keyboard** | Tab reaches the entry; the number is read with it. |
| **Touch** | The touch target is that of the entry. |

## What it means { #bedeutung }

**Rules (principle 9):**

- **Yellow only for real warnings** – “Overview” and “Automations” in the workbench when there are notes.
- **What is waiting for you** (To do, New post): bold in text colour while it is more than 0; for screen readers with text, not only through the font weight.
- **Plain amounts** (Favourites, Bin, views, numbers in the workbench): quiet grey.
- **0 is always shown**, quiet grey. Only while loading or recounting does the placeholder `ZahlWarte` stand there; an entry that does not exist right now (bin switched off) is left out.
- **After your own change the placeholder stands until the new number arrives, never the old number** (#1878). Only the affected numbers; changes by others may lag a few seconds without a sign.

For the person this means: **bold** – something is waiting for you here. **Grey** – that's how many there are, nothing to do. **Yellow** – something is not right here, take a look.

## States { #zustaende }

| State | How it comes about | How it looks |
| --- | --- | --- |
| amount | `art="menge"` (default) | quiet grey, also 0 |
| waiting | `art="wartet"` | bold in text colour, no background; at 0 like an amount |
| warning | `art="warnung"` | yellow pill |
| loading or being recounted | `ZahlWarte` | “…” in quiet grey like an amount until the number arrives; after 1 s one dot after another slowly grows |

![“Number” section of the pattern page: waiting, empty new post, amounts and a warning](bilder/muster-zahl.png){ loading=lazy }

![“Number” section, dark](bilder/muster-zahl-dunkel.png){ loading=lazy }

## Accessibility { #barrierefreiheit }

If there is a text, the visible number is `aria-hidden` and the text is read instead: `beschriftung` (e.g. “1 – note in automations”), for `wartet` without one “{anzahl} waiting for you”. Otherwise the number itself is read. So “waiting” doesn't depend on the font weight alone, and the warning not on the colour alone.

The placeholder `ZahlWarte` reads “being counted” with the entry (tooltip “Being counted”), without a live announcement (`aria-live`). The [tile](bausteine-kachel.md) shows the same dots (`WartePunkte`). The dots stay still for the first second – usually the number is there by then – and then move slowly so it does not look like an error. With “reduce motion” in the system they stay still.

**Checked** in the smoke test “Navigation: Zahlen ruhig” (`web/rauchtest/bereiche/ruhige-werkbank.mjs`): no warning in the filing navigation, “0” for empty new post, axe light and dark. The former global class `.zaehler` (yellow pill for everything) no longer exists.

## Code { #code }

```tsx
import { Zahl, ZahlWarte } from '../bausteine';

<Zahl wert={d.zaehler.eingang} art="wartet" />            // To do: bold in text colour, “2 waiting for you”
<Zahl wert={d.zaehler.favoriten} />                       // plain amount, quiet grey – also 0
<Zahl wert="!" art="warnung" beschriftung="! – automations paused" />
{d.zahlVeraltet('sicht', id) ? <ZahlWarte /> : <Zahl wert={n} />}   // after your own change: “…” until the new number
```

| Property | Meaning |
| --- | --- |
| `wert` | number (written in the locale) or a short warning text (“!”, “off”) |
| `art` | `menge` (default, quiet grey), `wartet` (bold in text colour, no background; at 0 like an amount), `warnung` (yellow pill) |
| `beschriftung` | text for screen readers instead of the visible number; for `wartet` it defaults to “{anzahl} waiting for you” |
| `title` | tooltip |

### Files and tests { #dateien }

- Component: `web/src/bausteine/zahl/Zahl.tsx`, behaviour and appearance: `Count`, `CountPending` and `PendingDots` from `@basis-app/ui` (#2448)
- Pattern page: `web/src/bausteine/zahl/muster.tsx`
- Test: `web/test/baustein-etikett.test.ts`
