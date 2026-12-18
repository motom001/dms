# Window

`Fenster` is the large window over the page for a process with steps and one decision (#2213). It is the first building block that comes from the shared base: behaviour and look live in `@basis-app/ui` (`Dialog`, basis-app #413), Ablago only adds its texts and colours. A bug is fixed once in basis-app and reaches every app of the family.

## What it is for { #wofuer }

| Fits | Processes |
| --- | --- |
| very well | update all packages, install from a notice, update or install one package, confirm a rebuild, demo data |
| well | full export, deliver a data request, maintenance in bulk |
| `groesse="gross"` | My account, document view |
| **not** | restore (runs long, own page), settings pages (they have the [save bar](bausteine-speicherleiste.md)), a single yes/no question (that is a [confirmation](bausteine.md)) |

Rule of thumb: a window is for something that ends.

## How to use it { #bedienung }

| With | How it works |
| --- | --- |
| **Mouse** | ✕ at the top right closes it; the page below is blurred and cannot be used. |
| **Keyboard** | Esc closes it, Tab stays inside the window, afterwards the focus is back on the button that opened it. The focus starts at the first control in the content, never at the main button. |
| **Finger** | On a phone the window fills the screen and the buttons share the width; the back button closes it. |

## What it means { #bedeutung }

At the top the title and one sentence about what happens. In the middle the steps (`FensterSchritte`): done with a tick, running, waiting, failed, and **a card with a number** for what only the person can decide. Ablago only asks what "What Ablago may do" does not already allow. The foot stays at the bottom: a hint on its own line, below it on the right the buttons, the main button last.

## States { #zustaende }

| State | How it comes about | What it looks like |
| --- | --- | --- |
| medium | default | at most 640 px wide, centred |
| large | `groesse="gross"` | almost the whole window |
| cannot be closed | without `schliessen` | no ✕, Esc does nothing – only while something runs |
| own address | `adresse` | the address bar shows it while it is open |
| step | `FensterSchritt zustand=…` | `fertig`, `laeuft`, `wartet`, `fehler`; `frage` as a card with a number |

![The window open over the pattern page](bilder/muster-fenster.png){ loading=lazy }

![The window, dark](bilder/muster-fenster-dunkel.png){ loading=lazy }

## Accessibility { #barrierefreiheit }

A modal `<dialog>`, named after the title and described by the sentence below it. The ✕ is called "Close". Every step also states its state in words (for screen readers). Motion (the spinning step) stops with "reduce motion".

## Code { #code }

```tsx
import { Fenster, FensterSchritt, FensterSchritte, Knopf } from '../bausteine';

{offen && (
  <Fenster
    titel={t('…titel', { anzahl: 14 })}
    einleitung={t('…einleitung')}
    schliessen={() => setOffen(false)}
    hinweis={t('…hinweis')}
    knoepfe={<>
      <Knopf onClick={() => setOffen(false)}>{t('…abbrechen')}</Knopf>
      <Knopf art="haupt" onClick={los}>{t('…los')}</Knopf>
    </>}
  >
    <FensterSchritte>
      <FensterSchritt zustand="fertig" titel={t('…ohne-rueckfrage', { anzahl: 13 })} />
      <FensterSchritt zustand="frage" nr={1} titel={t('…zustimmung')}>…</FensterSchritt>
    </FensterSchritte>
  </Fenster>
)}
```

Mount it only while it is open: it opens when mounted and closes when unmounted.

| Property | Meaning |
| --- | --- |
| `titel`, `einleitung` | head of the window |
| `schliessen` | ✕, Esc and back; leave it out while something runs |
| `groesse` | `mittel` (default) or `gross` |
| `hinweis`, `knoepfe` | foot: one line, then the buttons, main button last |
| `adresse`, `verlauf` | own address; whether the back button closes it (default: yes) |

## Using building blocks from basis-app { #basis-app }

`@basis-app/ui` is a dependency of `web` with a fixed version. The look comes from the package (`@import '@basis-app/ui/dialog.css'` in `web/src/stile/index.css`); before that, `web/src/stile/basis-app.css` maps the colours of basis-app (`--ba-*`) to Ablago's tokens, only with `var(--…)`, so that light, dark and every theme fit. A building block from basis-app gets a folder in `web/src/bausteine` that passes it on with Ablago's names and texts – no copied code. What is missing in basis-app is added there, not here.
