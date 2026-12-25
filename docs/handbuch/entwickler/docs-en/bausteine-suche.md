# Search

The building block **Search** (#978, #994) is the one search field of all lists – in the Library's result lists as in the middle of the Workbench. It comes with the pattern **“list in the middle: search field on top, filters below”**: search field, below it the list's filters, below them the number of results; every result shows where it was found. At the top of the header there is the search box `KopfSuche`.

## What it is for { #wofuer }

For every list in which you search, and for the search box of the header. Choosing from suggestions while typing is a [Multiple selection](bausteine-mehrfachauswahl.md); an input with a label in a form is a [Field](bausteine-feld.md).

| Part | What for |
| --- | --- |
| `Suchfeld` | The field itself, from `@basis-app/ui` (`SearchField`): magnifier, placeholder, “×” to clear (only with content), **Esc** clears too (also on the “×”), `onEnter` for your own ways (archive number in the Library). `beschriftung` is the name for screen readers; the `platzhalter` is what you see. No browser suggestions and no spell check, the on-screen keyboard shows “Search”; `feldRef` gives access to the input (e.g. focus after switching on the start page, #1002). |
| `ListenSuche` | The pattern: search region (`role="search"`) with `Suchfeld`, the `filter` below (group “Filters”) and the number of results (`aria-live`): “12 results” while the search or a filter is active (`aktiv`), otherwise `anzahl` (“30 folder types”). On a phone the region stays at the top while scrolling. |
| `FilterHaken` | A tick box below the search field, e.g. “Only show open ones”, “Show completed”. |
| `PaketFilter` | Choice “Package”: *All*, *Own (no package)*, the packages in the list. Built-in entries get `EINGEBAUT` as origin (`shared/src/listensuche.ts`); `paketWahl` names them “Ablago (built in)”. Without packages in the list it isn't shown; `beschriftung` e.g. “Origin”. |
| `KeineTreffer` | Empty state when search or filters hide everything: a sentence and the button “Reset search and filters” (both adjustable, e.g. “No open access requests. Show all”). |
| `Hervorgehoben`, `Fundstellen` | Name with the search word highlighted; below it the first two places found (“Field “Cancel by” · help text: … **cancel** …”), then “+ 3 more”. |
| `useListenSuche(eintraege, { quellen, herkunft?, varianten? })` | State of input and package filter, the matching entries with places found, `paketeDa`/`eigeneDa` for the filter, `zuruecksetzen()`. |
| `KopfSuche` | The search box at the top of the header, see [below](#kopfsuche). |

**Matching patterns in the pattern catalogue:** [C16 · List in the middle: search field at the top, filters below](https://help.ablago.app/en/grundsaetze/musterkatalog/#c16), [C1 · Three columns left · middle · right](https://help.ablago.app/en/grundsaetze/musterkatalog/#c1), [D1 · Singular and plural](https://help.ablago.app/en/grundsaetze/musterkatalog/#d1).

## How to use it { #bedienung }

| With | How it works |
| --- | --- |
| **Mouse** | Click into the field and type – the search runs as you type, without a “Search” button. The “×” clears the field. Filters below (tick boxes, “Package” choice) narrow it down further. Without results, “Reset search and filters” resets everything. |
| **Keyboard** | Tab reaches the field, then the filters. **Esc** clears the field; Enter runs an own way where there is one (`onEnter`, e.g. archive number). In the header the **“/”** key jumps into the search box. |
| **Touch** | The field is as high as a [field](bausteine-feld.md), the “×” is an icon-only button, the “Package” choice and tick boxes are at least 44 px high ([On a phone](bausteine.md#handy)). The on-screen keyboard shows “Search”. The search stays at the top while scrolling. |

## What it means { #bedeutung }

Below the field it always says **how many there are**: without a search the amount (“30 folder types”), with a search or filter the results (“12 results”). What matches the search word is **highlighted**, and below it says **where** it was found. Without results a sentence says that nothing matches and offers the way back.

The search runs as you type, in the browser, over what the page has loaded anyway – without a request to the server. The logic lives without any interface in `shared/src/listensuche.ts` (`durchsuche`, `ausschnitt`, `herkunftPasst`): ignoring upper and lower case and accents, with umlaut variants (ü = u = ue, ß = ss); several words must all occur, each in any source of the entry.

## States { #zustaende }

| State | How it comes about | How it looks |
| --- | --- | --- |
| empty | no search word | magnifier, placeholder, the amount below |
| filled | search word | “×” to clear, number of results, results with places found |
| keyboard focus | – | 2 px ring in `--akzent` |
| with filters | `filter` | tick boxes and “Package” choice below the field |
| no results | search or filters hide everything | `KeineTreffer`: sentence and “Reset search and filters” |
| header without scope | `KopfSuche` | box with the hint `/` |
| header with scope | `bereich`, `suchenIn` | chip “in: Contracts ×” and “Search in ▾” in the box |

![Section “Search” of the pattern page: header without and with scope, empty, filled, list with filters, no results](bilder/muster-suche.png){ loading=lazy }

![Section “Search” dark](bilder/muster-suche-dunkel.png){ loading=lazy }

## Accessibility { #barrierefreiheit }

- The search field has a name for screen readers (`beschriftung`); the placeholder alone is not a name.
- `ListenSuche` and `KopfSuche` are a search region (`role="search"`); the filters are a group “Filters”.
- The number of results is announced (`aria-live`) without leaving the focus.
- The “×” is an icon-only `Knopf` with a name.
- “Search in ▾” is an expanding group with tick boxes and links, not an ARIA menu; Esc or a click elsewhere closes it.

## Code { #code }

```tsx
import { Fundstellen, Hervorgehoben, KeineTreffer, ListenSuche, PaketFilter, useListenSuche } from '../bausteine';

const z = useListenSuche(liste, {
  // Where to search: the name (titel) and the sources with an already translated area.
  quellen: (k) => [{ wo: '', text: k.name, titel: true }, { wo: t('…muster'), text: k.muster }],
  herkunft: (k) => paketVon(k), // package id or null; without it there is no package filter
});

<ListenSuche wert={z.eingabe} setze={z.setEingabe} beschriftung={t('…durchsuchen')} platzhalter={t('…suchen-in')}
  treffer={z.treffer.length} aktiv={z.aktiv} anzahl={t('…anzahl', { anzahl: liste.length })}
  filter={<PaketFilter wert={z.paket} setze={z.setPaket} pakete={paketWahl(z.paketeDa, pakete)} eigene={z.eigeneDa} />} />
{!z.treffer.length ? <KeineTreffer zuruecksetzen={z.zuruecksetzen} /> : z.treffer.map(({ eintrag, titel, funde }) => (
  <Link …><span className="titel"><Hervorgehoben teile={titel} text={eintrag.name} /></span><Fundstellen funde={funde} /></Link>
))}
```

- **A list's own filters** (e.g. “Only show open ones”) are applied by the page before `useListenSuche` and counted into `aktiv`.
- **Where the Workbench lists search** (folder types, views, number sequences) is in `web/src/werkbank/listensuche.ts`, as is which package an entry comes from.
- **Variants** (`varianten: (wort) => string[]`) add further words per search word – meant for the words with the same meaning (#992); every form found is highlighted.
- **On a phone** the “Package” choice and every tick box are at least 44 px high ([On a phone](bausteine.md#handy)); the “×” is a `Knopf` with only a symbol.

### Search box in the header (`KopfSuche`) { #kopfsuche }

`KopfSuche` (#1218, [pattern catalogue C16](https://help.ablago.app/en/grundsaetze/musterkatalog/#c16)) is the search box at the top of the header, the same on every page. The Library uses it in `web/src/ablage/SucheOben.tsx`; the Workbench fills the same place with its detailed search (#2409, `web/src/werkbank/suche/Detailsuche.tsx`).

| Property | What for |
| --- | --- |
| `wert`, `setze`, `beschriftung`, `platzhalter` | as for `Suchfeld`; the label is also the name of the search region (`role="search"`). |
| `onEnter` | Enter in the box – in the Library: archive number, otherwise the advanced search with the term in the full text. |
| `bereich` | Chip in the box, e.g. “in: Contracts ×”. “×” or **Backspace** in the empty box calls `weg()`. |
| `suchenIn` | “Search in ▾” on the right of the box: opens tick boxes and links below it (a group, not an ARIA menu); Esc or a click elsewhere closes it. |
| `tastenkuerzel` | The **“/”** key jumps into the box (on by default) – not from input fields and not while a dialog is open. The empty box shows the hint `/`. |
| `darunter` | Window below the header, e.g. with its own results (#2409); `null` = closed. Full width up to 767 px. |
| `kombi` | If a list of results belongs to the box: its id, whether it is visible, and the selected result. The box is then a `combobox`, and the focus stays in it. |
| `onTaste`, `onFokus`, `onDaneben` | Arrows, Enter and Esc before anything else (`true` = handled); focus in the box; click or Tab out of it. |

- **Esc** clears the box; if it is empty and opened on a phone, it closes.
- **On a phone** (up to 600 px) there is only the magnifier (44 px). It opens the box across the whole header, with chip and “Search in”; “Close search” clears and closes. With text it stays open.
- **Scope and list** share a state in the Library (`web/src/ablage/kopfsuche.ts`): a list registers with `useSucheImBereich({ schluessel, name, typ })` and gets the search text back – empty once the scope has been removed.
- The pattern page shows the box without a scope and in a view with chip and “Search in ▾”.

```tsx
<KopfSuche wert={text} setze={setText} beschriftung={t('…')} platzhalter={t('…')} onEnter={zurSuche}
  bereich={{ text: t('ablage.kopfsuche.chip', { name }), weg: bereichWeg }}
  suchenIn={{ text: t('ablage.kopfsuche.suchen-in'), inhalt: <>{/* HakenFeld …, Link “More filters …” */}</> }} />
```

### Files and tests { #dateien }

- Building block: `web/src/bausteine/suche/Suche.tsx`, `KopfSuche.tsx`, look: `Suche.module.css`, `KopfSuche.module.css`; logic without an interface: `shared/src/listensuche.ts`
- Pattern page: `web/src/bausteine/suche/muster.tsx` – section **Search**: empty, filled, as a list with filters to try out, without results, plus the header without and with scope
- Tests: `web/test/listensuche.test.ts`, `web/test/baustein-kopfsuche.test.ts`
