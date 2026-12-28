# Step bar

`Schrittleiste` is the bar above a **flow in steps** (#1515): number and name per step, a tick on finished steps, the current one highlighted. The setup assistant, “Create package” and “Install package” all use exactly this component.

## What it is for { #wofuer }

For a flow in several steps that you go through in order (assistant). With only one step there is no bar. Different content to switch between freely are [Tabs](bausteine-reiter.md).

**Rules:**

- A flow in steps uses this bar, never one of its own. With only one step there is no bar.
- The buttons are in the [button bar](#knopfleiste): at the far right the main button naming the next step (“Next: Permissions”), in the last step the action itself (“Install”), to its left “Back”.
- Every step starts at the top (`useSchrittAnfang`).
- Forward, the bar only jumps to steps that have already been shown and with nothing missing before them.

**Matching patterns in the pattern catalogue:** [C3 · Assistants step by step with Back](https://help.ablago.app/en/grundsaetze/musterkatalog/#c3), [C12 · Main button at the bottom](https://help.ablago.app/en/grundsaetze/musterkatalog/#c12), [C14 · Kinds of buttons: fixed, the same everywhere (principle 6: disabled with a reason)](https://help.ablago.app/en/grundsaetze/musterkatalog/#c14).

## How to use it { #bedienung }

| With | How it works |
| --- | --- |
| **Mouse** | A click on a finished step leads back there (`klick`). A click on a locked step shows the reason below the bar. Forward goes with the main button at the bottom (“Next: Permissions”). |
| **Keyboard** | Tab reaches the clickable and locked steps as buttons; Enter or Space trigger them. Steps that can't be clicked are not a stop. |
| **Touch** | Clickable steps have the touch area of a [button](bausteine-knopf.md). |

## What it means { #bedeutung }

**Tick** – this step is done. **Highlighted** – you are here. **Number without tick** – still to come. A locked step says on click why it can't go on there yet (principle 6). “Done” is not a step of its own.

## States { #zustaende }

| State | How it comes about | How it looks |
| --- | --- | --- |
| current | `aktiv` | highlighted, `aria-current="step"` |
| done | `erledigt` (by default all before the current one) | tick instead of number |
| clickable | `klick(i)` returns an action | as a button, leads to the step |
| locked | `gesperrt(i)` returns a reason | on click the reason below the bar |
| at the start | `aktiv={0}` | first step highlighted, none done |

![“Step bar” section of the pattern page: in the middle of a flow and at the start](bilder/muster-schrittleiste.png){ loading=lazy }

![“Step bar” section, dark](bilder/muster-schrittleiste-dunkel.png){ loading=lazy }

## Button bar { #knopfleiste }

`Knopfleiste` holds the buttons of a step or a window, **always in the same place** (#2644). It stays at the bottom while the content scrolls above it, and nothing shows below it. It applies to every window and every step; nobody builds a bar of their own.

- **Order:** back or cancel, further ways, **the main button last** – so it is at the far right.
- **In a window:** `Fenster` has the same bar (`knoepfe`, `hinweis`). When the buttons sit deeper in the content, for example in a step, a `Knopfleiste` fills the foot of the window from there. On a page it sticks to the bottom of the column.
- **What is missing** (`fehlt`, `bereich`): above the buttons, with **Take me there** to the first place in `bereich` marked `data-fehlt`.
- **Numbers:** when the button names another number than the heading, the hint above says why (“2 packages are added because your selection needs them.”).
- **Start:** `useSchrittAnfang(schritt)` scrolls to the top on a change and puts the focus there.

Small questions have their buttons in the [confirmation window](bausteine-rueckfrage.md), forms that save have the [save bar](bausteine-speicherleiste.md).

```tsx
const anfang = useSchrittAnfang<HTMLDivElement>(schritt);

<div ref={anfang} tabIndex={-1} className="schrittanfang">
  …
  <Knopfleiste fehlt={offen} bereich={anfang}>
    <Knopf onClick={zurueck}>Back</Knopf>
    <Knopf art="haupt" gesperrt={offen.length > 0} onClick={weiter}>
      Next: Permissions
    </Knopf>
  </Knopfleiste>
</div>
```

In a window, a button with `type="submit"` stands outside its form and needs `form={id}`.

## Accessibility { #barrierefreiheit }

Screen readers announce the bar as “Step 2 of 3: Permissions”. The current step carries `aria-current="step"`; the numbers are decoration only (`aria-hidden`). The reason of a locked step appears as `role="status"` below the bar and is announced.

## Code { #code }

```tsx
import { Schrittleiste } from '../bausteine';

<Schrittleiste
  schritte={['Origin', 'Permissions', 'Settings']}
  aktiv={aktiv}
  klick={(i) => (i < aktiv ? () => setAktiv(i) : null)}
  gesperrt={(i) => (i > aktiv ? t('pakete.ablauf.gesperrt', { name: schritte[aktiv] }) : null)}
/>
```

| Property | Meaning |
| --- | --- |
| `schritte` | Names of the steps, one short word each; “done” is not a step of its own |
| `aktiv` | Index of the current step (from 0), with `aria-current="step"` |
| `erledigt` | Which steps get a tick; by default all before the current one |
| `klick` | What a click on step `i` does, or `null` (not clickable). Usually finished steps lead back |
| `gesperrt` | Why step `i` is locked – shown below the bar on click (principle 6) |

### Files and tests { #dateien }

- Component: `web/src/bausteine/schrittleiste/Schrittleiste.tsx`; behaviour and look come from `@basis-app/ui` (`StepBar`). The setup gets the same bar with its frame (`SetupFrame`), its steps are in `web/src/assistent/rahmen.tsx`
- Button bar: `web/src/bausteine/schrittleiste/Knopfleiste.tsx`, from `@basis-app/ui` (`StepActions`, `useStepStart`)
- Pattern page: `web/src/bausteine/schrittleiste/muster.tsx`
- Steps of “Install package”: `web/src/werkbank/paket-ablauf/schritte.ts`, test `web/test/paket-ablauf-schritte.test.ts`
