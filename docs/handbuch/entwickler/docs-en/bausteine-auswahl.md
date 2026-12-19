# Picker

`Auswahl` is the shared picker: one entry from a long list, the same everywhere (#2192, #2193, #2206). Behaviour and look come from `@basis-app/ui` (`Picker`, basis-app #414); Ablago only adds its texts and colours, as with the [window](bausteine-fenster.md).

## What for { #wofuer }

| Fits | Places |
| --- | --- |
| very well | a view for the home page, the person of a data protection request, a link to an organisation |
| **not** | a few fixed values (use a [toggle](bausteine-umschalter.md) or a `select`), several chosen entries with chips (use the [multi-select](bausteine-mehrfachauswahl.md)) |

## How to use it { #bedienung }

| With | How |
| --- | --- |
| **Mouse** | Typing filters at once, a click picks. Drop-down: it opens on a click into the field and closes after the choice. |
| **Keyboard** | ↓/↑ move (over headings and disabled entries), Enter picks, Esc closes and then clears the search. |
| **Finger** | Rows of 44 px, the field does not zoom (16 px). |

## What it means { #bedeutung }

- **Search on top:** case and accents do not matter, every word must appear in the name, hint or a keyword.
- **Groups** with headings in small capitals as in the navigation; `depth` indents sub-views, a match keeps its parents (quiet) for orientation. `icon` puts the navigation's symbol in front.
- **Suggestions** (`vorschlaege`) stand on top while nothing is typed and disappear while searching, so nothing stands twice.
- **"+ Create …"** (`onCreate`) is the last line when nothing fits (`create="always"`: always).
- **Own last lines** (`actions`): stand last whatever is typed and come through `waehle`, e.g. the reference field's "+ Contract partner create …" per folder type (#2192). They do not count as found, so `nichts` ("Contract partner “xyz” not found") stands above them.
- **Drop-down above or below:** below the field, above it when there is no room below (end of a page or dialog).
- **Disabled**: visible but not selectable, for example "already on the home page".

## Use { #einsatz }

```tsx
import { Auswahl } from '../bausteine';

<Auswahl
  inline
  beschriftung={t('ablage.startseite.anpassen.ansicht-wahl')}
  gruppen={[{ title: 'Library', items: [{ id: 'v', label: 'Contracts', icon: <AnsichtSymbol name="vertrag" /> }] }]}
  vorschlaege={recent}
  waehle={(e) => add(e.id)}
/>;
```

In a [field](bausteine-feld.md) the picker is named after the field's visible label: pass `labelledBy={beschriftungVon(id)}` (the label's id); `beschriftung` then only stands in where there is no label. Without `labelledBy`, `beschriftung` names the field. When the server searches (`filter={false}`), `query`/`onQueryChange`, `busy` and `foot` ("… in all – type to narrow down") show the state.
